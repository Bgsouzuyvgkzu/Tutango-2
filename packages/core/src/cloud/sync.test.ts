import { beforeAll, describe, expect, it } from "vitest";
import { createVault } from "../vault";
import { createWorkspace } from "../learning";
import type { Workspace, Note } from "../types";
import {
  CloudConflictError,
  openCloudWorkspace,
  sealCloudWorkspace,
  type CloudBinding,
  type CloudIdentity,
  type CloudRecord,
  type CloudTransport,
  type CloudWrite,
} from "./contracts";
import { mergeWorkspaces } from "./merge";
import { synchronize, type SyncHost } from "./sync";

let keys: Awaited<ReturnType<typeof createVault>>;
beforeAll(async () => {
  keys = await createVault("cloud sync test passphrase");
});
const identity = (): CloudIdentity => ({
  project: "https://tutango.supabase.co",
  ownerId: crypto.randomUUID(),
  vaultId: crypto.randomUUID(),
});
const note = (id: string, body = id): Note => ({
  id,
  body,
  title: id,
  createdAt: "2026-10-02T00:00:00.000Z",
  updatedAt: "2026-10-02T00:00:00.000Z",
  pinned: false,
  kind: "note",
  sourceIds: [],
});
const ws = (notes: Note[] = []): Workspace => ({ ...createWorkspace(), notes });
async function record(
  data: Workspace,
  id: CloudIdentity,
  rev = 1,
): Promise<CloudRecord> {
  return {
    ownerId: id.ownerId,
    vaultId: id.vaultId,
    revision: rev,
    updatedAt: new Date().toISOString(),
    snapshot: await sealCloudWorkspace(keys.key, data, keys.header, id, rev),
  };
}
function host(
  data: Workspace,
  id: CloudIdentity,
  base: CloudRecord | null = null,
) {
  const instance = {
    value: {
      workspace: data,
      binding: {
        version: 1,
        identity: id,
        deviceId: crypto.randomUUID(),
        base,
        pending: null,
      } as CloudBinding,
    },
    active: true,
    commits: 0,
    read() {
      return this.value;
    },
    assertActive() {
      if (!this.active) throw new Error("Account changed");
    },
    async commit(
      expected: ReturnType<SyncHost["read"]>,
      next: ReturnType<SyncHost["read"]>,
    ) {
      if (expected !== this.value) return false;
      this.value = next;
      this.commits++;
      return true;
    },
  };
  return instance;
}
function server(id: CloudIdentity, initial: CloudRecord | null = null) {
  const receipts = new Map<
    string,
    { revision: number; operationId: string; body: string }
  >();
  return {
    head: initial,
    writes: 0,
    loseAck: false as boolean,
    async read() {
      return this.head;
    },
    async write(request: CloudWrite) {
      const prior = receipts.get(request.operationId);
      if (prior) {
        if (prior.body !== JSON.stringify(request))
          throw new Error("Reused operation");
        return { revision: prior.revision, operationId: prior.operationId };
      }
      if (request.expectedRevision !== (this.head?.revision ?? 0))
        throw new CloudConflictError();
      this.head = {
        ownerId: id.ownerId,
        vaultId: id.vaultId,
        revision: request.expectedRevision + 1,
        snapshot: request.snapshot,
        updatedAt: new Date().toISOString(),
      };
      this.writes++;
      const ack = {
        revision: this.head.revision,
        operationId: request.operationId,
      };
      receipts.set(request.operationId, {
        ...ack,
        body: JSON.stringify(request),
      });
      if (this.loseAck) {
        this.loseAck = false;
        throw new Error("Connection lost after commit");
      }
      return ack;
    },
  } satisfies CloudTransport & {
    head: CloudRecord | null;
    writes: number;
    loseAck: boolean;
  };
}
describe("account-bound encryption", () => {
  it("decrypts only for the correct project, owner, vault and revision", async () => {
    const id = identity(),
      saved = await record(ws([note("private reasoning")]), id);
    expect((await openCloudWorkspace(keys.key, saved, id)).notes[0].body).toBe(
      "private reasoning",
    );
    for (const other of [
      { ...id, project: "https://other.supabase.co" },
      { ...id, ownerId: crypto.randomUUID() },
      { ...id, vaultId: crypto.randomUUID() },
    ])
      await expect(
        openCloudWorkspace(
          keys.key,
          { ...saved, ownerId: other.ownerId, vaultId: other.vaultId },
          other,
        ),
      ).rejects.toThrow();
    await expect(
      openCloudWorkspace(keys.key, { ...saved, revision: 2 }, id),
    ).rejects.toThrow();
    expect(JSON.stringify(saved)).not.toContain("private reasoning");
  });
});
describe("three-way workspace merge", () => {
  it("combines independent edits, preserves deletions and merges separate profile fields", () => {
    const base = ws([note("keep"), note("remove")]);
    const local = {
      ...base,
      notes: [note("keep", "local"), note("remove"), note("new-local")],
      profile: { ...base.profile, name: "Student" },
    };
    const remote = {
      ...base,
      notes: [note("keep"), note("new-remote")],
      profile: { ...base.profile, language: "hi" as const },
    };
    const result = mergeWorkspaces(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.workspace.notes.map((n) => n.id)).toEqual([
      "keep",
      "new-local",
      "new-remote",
    ]);
    expect(result.workspace.notes[0].body).toBe("local");
    expect(result.workspace.profile).toMatchObject({
      name: "Student",
      language: "hi",
    });
  });
  it("requires explicit choices for edit/edit and edit/delete collisions", () => {
    const base = ws([note("a"), note("b")]),
      local = ws([note("a", "mine")]),
      remote = ws([note("a", "theirs"), note("b", "changed")]);
    expect(
      mergeWorkspaces(base, local, remote).conflicts.map((c) => c.path),
    ).toEqual(["notes/a", "notes/b"]);
    const resolved = mergeWorkspaces(base, local, remote, {
      "notes/a": "remote",
      "notes/b": "local",
    });
    expect(resolved.conflicts).toEqual([]);
    expect(resolved.workspace.notes).toEqual([note("a", "theirs")]);
  });
  it("merges pen strokes by ID, including an erasure on one device", () => {
    const stroke = (id: string) => ({
      id,
      points: [{ x: 1, y: 2, pressure: 0.5 }],
      color: "#123456",
      width: 2,
      tool: "pen" as const,
    });
    const base = ws();
    base.boards["linear-equations"] = { beat: 1, strokes: [stroke("old")] };
    const local = structuredClone(base),
      remote = structuredClone(base);
    local.boards["linear-equations"]!.strokes.push(stroke("mine"));
    remote.boards["linear-equations"]!.strokes = [stroke("theirs")];
    const result = mergeWorkspaces(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(
      result.workspace.boards["linear-equations"]!.strokes.map((s) => s.id),
    ).toEqual(["mine", "theirs"]);
  });
  it("rejects duplicate IDs instead of silently dropping records", () => {
    expect(() =>
      mergeWorkspaces(ws(), ws([note("a"), note("a")]), ws()),
    ).toThrow(/Duplicate IDs/);
  });
});
describe("durable encrypted sync protocol", () => {
  it("reconciles a save rejected because another device wrote after the read", async () => {
    const id=identity(), base=await record(ws(),id), local=host(ws([note("mine")]),id,base), remote=server(id,base);
    const write=remote.write.bind(remote);let raced=false;
    remote.write=async request=>{
      if(!raced){raced=true;remote.head=await record(ws([note("theirs")]),id,2);}
      return write(request);
    };
    expect((await synchronize(local,remote,keys.key,keys.header)).status).toBe("synced");
    expect(remote.head!.revision).toBe(3);
    expect((await openCloudWorkspace(keys.key,remote.head!,id)).notes.map(n=>n.id).sort()).toEqual(["mine","theirs"]);
  });
  it("publishes, retries a lost acknowledgement without duplication, and retains edits made while offline", async () => {
    const id = identity(),
      local = host(ws([note("a")]), id),
      remote = server(id);
    remote.loseAck = true;
    await expect(
      synchronize(local, remote, keys.key, keys.header),
    ).rejects.toThrow(/Connection lost/);
    const pending = local.value.binding.pending!;
    expect(pending).not.toBeNull();
    expect(remote.writes).toBe(1);
    expect(JSON.stringify(local.value.binding)).not.toContain('"title":"a"');
    local.value = {
      ...local.value,
      workspace: ws([note("a"), note("offline")]),
    };
    expect(
      (await synchronize(local, remote, keys.key, keys.header)).status,
    ).toBe("synced");
    expect(local.value.binding.pending).toBeNull();
    expect(remote.writes).toBe(2);
    expect(
      (await openCloudWorkspace(keys.key, remote.head!, id)).notes,
    ).toHaveLength(2);
  });
  it("combines two independent devices after a stale revision is rejected", async () => {
    const id = identity(),
      base = await record(ws(), id),
      a = host(ws([note("a")]), id, base),
      b = host(ws([note("b")]), id, base),
      remote = server(id, base);
    await synchronize(a, remote, keys.key, keys.header);
    await synchronize(b, remote, keys.key, keys.header);
    await synchronize(a, remote, keys.key, keys.header);
    expect(a.value.workspace.notes.map((n) => n.id).sort()).toEqual(["a", "b"]);
    expect(b.value.workspace.notes.map((n) => n.id).sort()).toEqual(["a", "b"]);
  });
  it("does not upload until the encrypted outbox is successfully saved", async () => {
    const id = identity(),
      local = host(ws(), id),
      remote = server(id);
    local.commit = async () => {
      throw new Error("Disk full");
    };
    await expect(
      synchronize(local, remote, keys.key, keys.header),
    ).rejects.toThrow(/Disk full/);
    expect(remote.writes).toBe(0);
  });
  it("stops on conflicting edits and binds the student's choice to the versions shown", async () => {
    const id = identity(),
      base = await record(ws([note("a")]), id),
      local = host(ws([note("a", "mine")]), id, base),
      remote = server(id, await record(ws([note("a", "theirs")]), id, 2));
    const result = await synchronize(local, remote, keys.key, keys.header);
    if (result.status !== "conflict") throw new Error("Expected conflict");
    expect(remote.writes).toBe(0);
    remote.head = await record(ws([note("a", "changed again")]), id, 3);
    expect(
      (
        await synchronize(local, remote, keys.key, keys.header, {
          token: result.token,
          choices: { "notes/a": "local" },
        })
      ).status,
    ).toBe("conflict");
    const current = await synchronize(local, remote, keys.key, keys.header);
    if (current.status !== "conflict") throw new Error();
    expect(
      (
        await synchronize(local, remote, keys.key, keys.header, {
          token: current.token,
          choices: { "notes/a": "remote" },
        })
      ).status,
    ).toBe("synced");
    expect(local.value.workspace.notes[0].body).toBe("changed again");
  });
  it("keeps edits made while a cloud request is in flight", async () => {
    const id = identity(),
      local = host(ws([note("before")]), id),
      remote = server(id);
    const write = remote.write.bind(remote);
    let changed = false;
    remote.write = async (request) => {
      const ack = await write(request);
      if (!changed) {
        changed = true;
        local.value = {
          ...local.value,
          workspace: ws([note("before"), note("during")]),
        };
      }
      return ack;
    };
    await synchronize(local, remote, keys.key, keys.header);
    expect(
      (await openCloudWorkspace(keys.key, remote.head!, id)).notes.map(
        (n) => n.id,
      ),
    ).toEqual(["before", "during"]);
  });
  it("stops on account changes, missing heads and cloud rollback", async () => {
    const id = identity(),
      base = await record(ws(), id, 2),
      local = host(ws(), id, base);
    await expect(
      synchronize(local, server(id), keys.key, keys.header),
    ).rejects.toThrow(/missing/);
    await expect(
      synchronize(
        local,
        server(id, await record(ws(), id, 1)),
        keys.key,
        keys.header,
      ),
    ).rejects.toThrow(/backwards/);
    local.active = false;
    await expect(
      synchronize(local, server(id, base), keys.key, keys.header),
    ).rejects.toThrow(/Account changed/);
  });
});
