import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createVault } from "../vault";
import { createWorkspace } from "../learning";
import { sealCloudWorkspace, type CloudSnapshot } from "./contracts";

const alice = crypto.randomUUID(),
  bob = crypto.randomUUID();
const aSession = crypto.randomUUID(),
  aSecond = crypto.randomUUID(),
  bSession = crypto.randomUUID();
const vaultId = crypto.randomUUID();
let db: PGlite, snapshot: CloudSnapshot, device: string, second: string;
async function login(
  owner = alice,
  session = aSession,
  extra: object = {},
  role = "authenticated",
) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claims',$1,false)", [
    JSON.stringify({ sub: owner, session_id: session, ...extra }),
  ]);
  await db.exec(`set role ${role}`);
}
async function rpc(name: string, params: unknown[] = []) {
  const result = await db.query<{ value: any }>(
    `select public.${name}(${params.map((_, i) => `$${i + 1}`).join(",")}) as value`,
    params,
  );
  return result.rows[0].value;
}
const write = (
  expected: number,
  operation = crypto.randomUUID(),
  body: unknown = snapshot,
  id = vaultId,
  dev = device,
) => rpc("write_vault", [dev, id, expected, operation, JSON.stringify(body)]);

beforeAll(async () => {
  db = new PGlite();
  // Only the test harness substitutes Auth claims. The migration uses the real
  // Supabase auth.users, auth.sessions, auth.uid() and auth.jwt() in deployment.
  await db.exec(`create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id));
    create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
    create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
    grant usage on schema auth,public to anon,authenticated;
    grant execute on function auth.jwt(),auth.uid() to anon,authenticated;`);
  await db.query("insert into auth.users values ($1),($2)", [alice, bob]);
  await db.query("insert into auth.sessions values ($1,$2),($3,$2),($4,$5)", [
    aSession,
    alice,
    aSecond,
    bSession,
    bob,
  ]);
  await db.exec(
    readFileSync(
      new URL(
        "../../../../supabase/migrations/202610020001_encrypted_vault_sync.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const keys = await createVault("database test passphrase");
  snapshot = await sealCloudWorkspace(
    keys.key,
    createWorkspace(),
    keys.header,
    { project: "https://example.supabase.co", ownerId: alice, vaultId },
    1,
  );
}, 90000);
afterAll(async () => {
  await db?.close();
});

describe("encrypted vault migration in PostgreSQL", () => {
  it("denies anonymous execution and requires a live owner-bound auth session", async () => {
    await login(alice, aSession, {}, "anon");
    await expect(rpc("read_vault")).rejects.toThrow(/permission denied/);
    await expect(db.query("select * from public.vault_heads")).rejects.toThrow(
      /permission denied/,
    );
    await login(alice, bSession);
    await expect(rpc("enroll_vault_device")).rejects.toThrow(/SESSION_ENDED/);
    await login(alice, aSession, { is_anonymous: true });
    await expect(rpc("enroll_vault_device")).rejects.toThrow(/AUTH_REQUIRED/);
    await login();
    await expect(rpc("read_vault")).rejects.toThrow(/DEVICE_REQUIRED/);
  });
  it("enrolls the current session idempotently, without client-chosen ownership", async () => {
    device = (await rpc("enroll_vault_device", ["Laptop"])).id;
    expect((await rpc("enroll_vault_device", ["Laptop"])).id).toBe(device);
    expect(await rpc("read_vault")).toBeNull();
    await expect(rpc("enroll_vault_device", ["\n"])).rejects.toThrow(
      /INVALID_DEVICE_LABEL/,
    );
    const row = (await db.query<any>("select * from vault_devices")).rows[0];
    expect(row.owner_id).toBe(alice);
    expect(row.session_id).toBe(aSession);
  });
  it("rejects plaintext, missing fields, malformed envelopes and oversized requests", async () => {
    for (const body of [
      null,
      { notes: "private student text" },
      { ...snapshot, format: undefined },
      { ...snapshot, version: "1" },
      { ...snapshot, notes: "leak" },
      { ...snapshot, header: { ...snapshot.header, iterations: "600000" } },
      { ...snapshot, payload: { ...snapshot.payload, version: "1" } },
      { ...snapshot, payload: { ...snapshot.payload, iv: "bad" } },
      {
        ...snapshot,
        payload: { ...snapshot.payload, ciphertext: "a".repeat(8_388_608) },
      },
    ])
      await expect(write(0, crypto.randomUUID(), body)).rejects.toThrow(
        /INVALID_REQUEST/,
      );
    expect(await rpc("read_vault")).toBeNull();
  });
  it("enforces revision compare-and-swap and exact idempotent receipts", async () => {
    const op = crypto.randomUUID();
    expect((await write(0, op)).revision).toBe(1);
    expect((await write(0, op)).revision).toBe(1);
    await expect(write(0)).rejects.toThrow(/REVISION_CONFLICT/);
    expect((await write(1)).revision).toBe(2);
    expect((await write(0, op)).revision).toBe(1);
    await expect(write(1, op)).rejects.toThrow(/OPERATION_REUSED/);
    await expect(
      write(2, crypto.randomUUID(), snapshot, crypto.randomUUID()),
    ).rejects.toThrow(/ID_MISMATCH/);
    expect((await rpc("read_vault")).revision).toBe(2);
  });
  it("denies direct writes and keeps another account outside RLS boundaries", async () => {
    await expect(
      db.query("update public.vault_heads set revision=99"),
    ).rejects.toThrow(/permission denied/);
    await expect(db.query("delete from public.vault_devices")).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      db.query(
        "insert into public.vault_devices(owner_id,session_id,label) values($1,$2,'bad')",
        [alice, aSession],
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.query("select * from tutango_private.vault_receipts"),
    ).rejects.toThrow(/permission denied/);
    await login(bob, bSession);
    const bDevice = (await rpc("enroll_vault_device")).id;
    expect((await db.query("select * from public.vault_heads")).rows).toEqual(
      [],
    );
    expect(
      (
        await db.query("select * from public.vault_devices where owner_id=$1", [
          alice,
        ])
      ).rows,
    ).toEqual([]);
    expect(await rpc("read_vault")).toBeNull();
    await expect(
      write(0, crypto.randomUUID(), snapshot, crypto.randomUUID()),
    ).rejects.toThrow(/DEVICE_REQUIRED/);
    await expect(rpc("revoke_vault_device", [device])).rejects.toThrow(
      /DEVICE_NOT_FOUND/,
    );
    expect(bDevice).not.toBe(device);
  });
  it("revokes an existing session without blocking the other enrolled device", async () => {
    await login(alice, aSecond);
    second = (await rpc("enroll_vault_device", ["Tablet"])).id;
    expect((await rpc("read_vault")).revision).toBe(2);
    await rpc("revoke_vault_device", [device]);
    await login();
    await expect(rpc("read_vault")).rejects.toThrow(/DEVICE_REQUIRED/);
    await expect(write(2)).rejects.toThrow(/DEVICE_REQUIRED/);
    await expect(rpc("enroll_vault_device")).rejects.toThrow(/DEVICE_REVOKED/);
    expect((await db.query("select * from public.vault_heads")).rows).toEqual(
      [],
    );
    await login(alice, aSecond);
    expect(
      (await write(2, crypto.randomUUID(), snapshot, vaultId, second)).revision,
    ).toBe(3);
  });
  it("rejects a still-present JWT when its auth session has ended", async () => {
    await db.exec("reset role");
    await db.query("delete from auth.sessions where id=$1", [aSecond]);
    await login(alice, aSecond);
    await expect(rpc("read_vault")).rejects.toThrow(/SESSION_ENDED/);
  });
  it("enables RLS on every vault table and fixes security-definer search paths", async () => {
    await db.exec("reset role");
    const tables = await db.query<any>(
      "select relname,relrowsecurity from pg_class where relname in ('vault_heads','vault_devices','vault_receipts')",
    );
    expect(tables.rows).toHaveLength(3);
    expect(tables.rows.every((r) => r.relrowsecurity)).toBe(true);
    const funcs = await db.query<any>(
      "select proconfig from pg_proc where proname in ('enroll_vault_device','read_vault','write_vault','revoke_vault_device','current_device','require_session')",
    );
    expect(funcs.rows).toHaveLength(6);
    expect(
      funcs.rows.every((r) => r.proconfig.includes('search_path=\"\"')),
    ).toBe(true);
  });
});
