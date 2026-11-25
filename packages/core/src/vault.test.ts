import { beforeAll, describe, expect, it } from "vitest";
import {
  createVault,
  decryptRecord,
  encryptRecord,
  fromBase64,
  recoverVault,
  toBase64,
  unlockVault,
  validateVaultFile,
} from "./vault";
let vault: Awaited<ReturnType<typeof createVault>>;
beforeAll(async () => {
  vault = await createVault("a private testing phrase 2026");
});
describe("encrypted local learning vault", () => {
  it("round trips with a non-extractable key and unique nonces", async () => {
    const data = { privateNote: "I need help with algebra" };
    const a = await encryptRecord(vault.key, data),
      b = await encryptRecord(vault.key, data);
    expect(a.iv).not.toBe(b.iv);
    expect(a.ciphertext).not.toContain(data.privateNote);
    expect(vault.key.extractable).toBe(false);
    expect(await decryptRecord(vault.key, a)).toEqual(data);
  });
  it("unlocks by passphrase and by an independent recovery key", async () => {
    const record = await encryptRecord(vault.key, { evidence: [1, 2] });
    const key = await unlockVault(
      "a private testing phrase 2026",
      vault.header,
    );
    const recovery = await recoverVault(vault.recoveryKey, vault.header);
    expect(await decryptRecord(key, record)).toEqual({ evidence: [1, 2] });
    expect(await decryptRecord(recovery, record)).toEqual({ evidence: [1, 2] });
  });
  it("rejects a wrong passphrase", async () => {
    await expect(
      unlockVault("an entirely wrong passphrase", vault.header),
    ).rejects.toThrow(/incorrect/);
  });
  it("rejects changed ciphertext and wrong associated context", async () => {
    const record = await encryptRecord(vault.key, { notes: ["secret"] });
    const bytes = fromBase64(record.ciphertext);
    bytes[0] ^= 1;
    await expect(
      decryptRecord(vault.key, { ...record, ciphertext: toBase64(bytes) }),
    ).rejects.toThrow();
    await expect(
      decryptRecord(vault.key, record, "different-purpose"),
    ).rejects.toThrow();
  });
  it("rejects a different vault recovery key", async () => {
    await expect(
      recoverVault(toBase64(new Uint8Array(32)), vault.header),
    ).rejects.toThrow(/does not unlock/);
  });
  it("rejects an unsupported format and pathological KDF cost before decrypting", () => {
    expect(() => validateVaultFile({ format: "other" })).toThrow();
    expect(() =>
      validateVaultFile({
        format: "tutango-vault",
        version: 1,
        header: { ...vault.header, iterations: 10 ** 10 },
        payload: {},
      }),
    ).toThrow(/header/);
  });
  it("requires a sufficiently long passphrase", async () => {
    await expect(createVault("short")).rejects.toThrow(/12/);
  });
});
