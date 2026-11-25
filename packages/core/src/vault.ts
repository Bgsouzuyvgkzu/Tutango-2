import type { VaultEnvelope, VaultFile, VaultHeader } from "./types";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const bytes = (size: number) => crypto.getRandomValues(new Uint8Array(size));
function buffer(b: Uint8Array): ArrayBuffer {
  return b.buffer.slice(
    b.byteOffset,
    b.byteOffset + b.byteLength,
  ) as ArrayBuffer;
}
export function toBase64(b: Uint8Array): string {
  let s = "";
  for (const value of b) s += String.fromCharCode(value);
  return btoa(s);
}
export function fromBase64(s: string): Uint8Array {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function importKey(raw: Uint8Array) {
  return crypto.subtle.importKey(
    "raw",
    buffer(raw),
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}
async function passphraseKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
) {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: buffer(salt), iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function encryptRecord(
  key: CryptoKey,
  value: unknown,
  context = "tutango-workspace-v1",
): Promise<VaultEnvelope> {
  const iv = bytes(12);
  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: buffer(iv),
      additionalData: encoder.encode(context),
    },
    key,
    encoder.encode(JSON.stringify(value)),
  );
  return {
    version: 1,
    algorithm: "AES-GCM",
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
  };
}
export async function decryptRecord<T>(
  key: CryptoKey,
  envelope: VaultEnvelope,
  context = "tutango-workspace-v1",
): Promise<T> {
  if (envelope.version !== 1 || envelope.algorithm !== "AES-GCM")
    throw new Error("Unsupported vault format");
  const plain = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: buffer(fromBase64(envelope.iv)),
      additionalData: encoder.encode(context),
    },
    key,
    buffer(fromBase64(envelope.ciphertext)),
  );
  return JSON.parse(decoder.decode(plain)) as T;
}
export async function createVault(
  passphrase: string,
): Promise<{ key: CryptoKey; header: VaultHeader; recoveryKey: string }> {
  if (passphrase.length < 12)
    throw new Error("Use a passphrase with at least 12 characters.");
  const salt = bytes(16),
    raw = bytes(32),
    recoveryRaw = bytes(32),
    iterations = 600000;
  const wrapping = await passphraseKey(passphrase, salt, iterations);
  const recovery = await importKey(recoveryRaw);
  const header: VaultHeader = {
    version: 1,
    salt: toBase64(salt),
    iterations,
    wrappedKey: await encryptRecord(wrapping, toBase64(raw), "vault-key-v1"),
    recoveryWrappedKey: await encryptRecord(
      recovery,
      toBase64(raw),
      "vault-key-v1",
    ),
  };
  const key = await importKey(raw);
  const recoveryKey = toBase64(recoveryRaw);
  raw.fill(0);
  recoveryRaw.fill(0);
  return { key, header, recoveryKey };
}
export async function unlockVault(
  passphrase: string,
  header: VaultHeader,
): Promise<CryptoKey> {
  validateHeader(header);
  const wrapping = await passphraseKey(
    passphrase,
    fromBase64(header.salt),
    header.iterations,
  );
  try {
    const raw = fromBase64(
      await decryptRecord<string>(wrapping, header.wrappedKey, "vault-key-v1"),
    );
    const key = await importKey(raw);
    raw.fill(0);
    return key;
  } catch {
    throw new Error(
      "The passphrase is incorrect, or this vault has been changed.",
    );
  }
}
export async function recoverVault(
  recoveryKey: string,
  header: VaultHeader,
): Promise<CryptoKey> {
  validateHeader(header);
  try {
    const recovery = await importKey(fromBase64(recoveryKey.trim()));
    const raw = fromBase64(
      await decryptRecord<string>(
        recovery,
        header.recoveryWrappedKey,
        "vault-key-v1",
      ),
    );
    const key = await importKey(raw);
    raw.fill(0);
    return key;
  } catch {
    throw new Error("The recovery key does not unlock this vault.");
  }
}
function validateHeader(header: VaultHeader) {
  if (
    !header ||
    typeof header !== "object" ||
    header.version !== 1 ||
    !Number.isInteger(header.iterations) ||
    header.iterations < 100000 ||
    header.iterations > 2000000 ||
    typeof header.salt !== "string" ||
    header.salt.length > 30 ||
    fromBase64(header.salt).length !== 16
  )
    throw new Error("Unsupported or invalid vault header.");
  validateEnvelope(header.wrappedKey, 1024);
  validateEnvelope(header.recoveryWrappedKey, 1024);
}
function validateEnvelope(value: VaultEnvelope, limit = 30_000_000) {
  if (
    !value ||
    value.version !== 1 ||
    value.algorithm !== "AES-GCM" ||
    typeof value.iv !== "string" ||
    value.iv.length !== 16 ||
    fromBase64(value.iv).length !== 12 ||
    typeof value.ciphertext !== "string" ||
    value.ciphertext.length > limit ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(value.ciphertext) ||
    value.ciphertext.length % 4 !== 0 ||
    fromBase64(value.ciphertext).length < 16
  )
    throw new Error("Invalid vault envelope.");
}
export function validateVaultFile(value: unknown): VaultFile {
  if (!value || typeof value !== "object")
    throw new Error("Not a Tutango vault file.");
  const f = value as VaultFile;
  if (
    f.format !== "tutango-vault" ||
    f.version !== 1 ||
    !f.header ||
    !f.payload
  )
    throw new Error("Not a Tutango vault file.");
  validateHeader(f.header);
  validateEnvelope(f.payload);
  if (
    f.payload.algorithm !== "AES-GCM" ||
    typeof f.payload.iv !== "string" ||
    typeof f.payload.ciphertext !== "string" ||
    f.payload.ciphertext.length > 30_000_000
  )
    throw new Error("Invalid vault payload.");
  return f;
}
