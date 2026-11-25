import { z } from "zod";
import { decryptRecord, encryptRecord, validateVaultFile } from "../vault";
import { parseWorkspace } from "../validation";
import type { VaultHeader, Workspace } from "../types";

const uuid = z.string().uuid();
const revision = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const envelope = z
  .object({
    version: z.literal(1),
    algorithm: z.literal("AES-GCM"),
    iv: z.string().regex(/^[A-Za-z0-9+/]{16}$/),
    ciphertext: z
      .string()
      .min(24)
      .max(8_385_000)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  })
  .strict();
const header = z
  .object({
    version: z.literal(1),
    salt: z.string().regex(/^[A-Za-z0-9+/]{22}==$/),
    iterations: z.number().int().min(100000).max(2000000),
    wrappedKey: envelope,
    recoveryWrappedKey: envelope,
  })
  .strict();
export const cloudSnapshotSchema = z
  .object({
    format: z.literal("tutango-cloud-vault"),
    version: z.literal(1),
    header,
    payload: envelope,
  })
  .strict()
  .superRefine((s, ctx) => {
    try {
      validateVaultFile({
        ...s,
        format: "tutango-vault",
        exportedAt: new Date().toISOString(),
      });
      // Reserve headroom for PostgreSQL's jsonb spacing/escaping.
      if (new TextEncoder().encode(JSON.stringify(s)).length > 8_380_000)
        throw new Error();
    } catch {
      ctx.addIssue({
        code: "custom",
        message: "Invalid or oversized encrypted snapshot",
      });
    }
  });
export type CloudSnapshot = z.infer<typeof cloudSnapshotSchema>;
export const cloudRecordSchema = z
  .object({
    ownerId: uuid,
    vaultId: uuid,
    revision,
    snapshot: cloudSnapshotSchema,
    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict();
export type CloudRecord = z.infer<typeof cloudRecordSchema>;
export const cloudIdentitySchema = z
  .object({
    project: z.string().url(),
    ownerId: uuid,
    vaultId: uuid,
  })
  .strict();
export type CloudIdentity = z.infer<typeof cloudIdentitySchema>;
export const cloudWriteSchema = z
  .object({
    deviceId: uuid,
    vaultId: uuid,
    operationId: uuid,
    expectedRevision: z
      .number()
      .int()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER - 1),
    snapshot: cloudSnapshotSchema,
  })
  .strict();
export type CloudWrite = z.infer<typeof cloudWriteSchema>;
export const cloudBindingSchema = z
  .object({
    version: z.literal(1),
    identity: cloudIdentitySchema,
    deviceId: uuid,
    base: cloudRecordSchema.nullable(),
    pending: cloudWriteSchema.nullable(),
  })
  .strict();
export type CloudBinding = z.infer<typeof cloudBindingSchema>;
export interface CloudDevice {
  id: string;
  label: string;
  created_at: string;
  revoked_at: string | null;
}
export interface CloudTransport {
  read(): Promise<CloudRecord | null>;
  write(
    request: CloudWrite,
  ): Promise<{ revision: number; operationId: string }>;
}
export class CloudConflictError extends Error {}
export function assertCloudIdentity(
  record: CloudRecord,
  identity: CloudIdentity,
) {
  if (
    record.ownerId !== identity.ownerId ||
    record.vaultId !== identity.vaultId
  )
    throw new Error(
      "This cloud workspace belongs to a different account or vault.",
    );
}
function context(identity: CloudIdentity, rev: number) {
  cloudIdentitySchema.parse(identity);
  revision.parse(rev);
  return JSON.stringify([
    "tutango-cloud-v1",
    new URL(identity.project).origin,
    identity.ownerId,
    identity.vaultId,
    rev,
  ]);
}
export async function sealCloudWorkspace(
  key: CryptoKey,
  data: Workspace,
  h: VaultHeader,
  identity: CloudIdentity,
  rev: number,
): Promise<CloudSnapshot> {
  return cloudSnapshotSchema.parse({
    format: "tutango-cloud-vault",
    version: 1,
    header: h,
    payload: await encryptRecord(
      key,
      parseWorkspace(data),
      context(identity, rev),
    ),
  });
}
export async function openCloudWorkspace(
  key: CryptoKey,
  raw: CloudRecord,
  identity: CloudIdentity,
): Promise<Workspace> {
  const record = cloudRecordSchema.parse(raw);
  assertCloudIdentity(record, identity);
  return parseWorkspace(
    await decryptRecord(
      key,
      record.snapshot.payload,
      context(identity, record.revision),
    ),
  );
}
