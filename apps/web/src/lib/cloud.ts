import { z } from "zod";
import {
  CloudConflictError,
  cloudRecordSchema,
  cloudWriteSchema,
  type CloudDevice,
  type CloudTransport,
} from "@tutango/core";
import { supabase } from "./auth";

export const cloudProject = import.meta.env.VITE_SUPABASE_URL
  ? new URL(import.meta.env.VITE_SUPABASE_URL).origin
  : null;
function client() {
  if (!supabase || !cloudProject)
    throw new Error("Supabase has not been configured for this build.");
  return supabase;
}
const messages: Record<string, string> = {
  VAULT_DEVICE_REQUIRED:
    "This sign-in is not connected to your vault. Connect this device again.",
  VAULT_DEVICE_REVOKED:
    "Cloud access for this sign-in was revoked. It cannot reconnect with the same session.",
  VAULT_SESSION_ENDED: "Your account session has ended. Sign in again to sync.",
  VAULT_AUTH_REQUIRED:
    "Sign in with your Google account to connect your vault.",
  VAULT_DEVICE_LIMIT:
    "This account has 20 connected sessions. Revoke an old device before adding another.",
  VAULT_ID_MISMATCH:
    "This account has a different encrypted vault. Your local work has been kept.",
  VAULT_INVALID_REQUEST:
    "This encrypted workspace exceeds the cloud limit or has an unsupported format. Export a backup.",
};
function throwCloudError(error: { message: string; code?: string }) {
  if (error.message.includes("VAULT_REVISION_CONFLICT"))
    throw new CloudConflictError("Another device saved first.");
  for (const [code, message] of Object.entries(messages))
    if (error.message.includes(code)) throw new Error(message);
  if (error.code === "PGRST202" || error.code === "42P01")
    throw new Error(
      "The Tutango cloud database migration has not been installed in this project.",
    );
  throw new Error(
    "Cloud sync could not complete. Your local work and pending encrypted save are retained. Check your connection and try again.",
  );
}
export async function assertAccount(ownerId: string) {
  const { data, error } = await client().auth.getSession();
  if (error || data.session?.user.id !== ownerId)
    throw new Error(
      "Sign in to the account connected to this vault before syncing.",
    );
  return data.session.access_token;
}
async function request(ownerId: string, path: string, body?: unknown) {
  // Pin the token to the checked account. The SDK's dynamic token callback could
  // otherwise switch accounts between validation and the network request.
  const token = await assertAccount(ownerId);
  const response = await fetch(`${cloudProject}/rest/v1/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
    credentials: "omit",
  });
  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ message: "Cloud request failed" }));
    throwCloudError(error);
  }
  await assertAccount(ownerId);
  const text = await response.text();
  if (text.length > 8_400_000)
    throw new Error("Cloud response exceeds the supported size.");
  return text ? JSON.parse(text) : null;
}
export function cloudTransport(ownerId: string): CloudTransport {
  return {
    async read() {
      const data = await request(ownerId, "rpc/read_vault", {});
      return data === null ? null : cloudRecordSchema.parse(data);
    },
    async write(raw) {
      const request = cloudWriteSchema.parse(raw);
      const data = await rpcWrite(ownerId, request);
      return z
        .object({
          revision: z.number().int().positive(),
          operationId: z.string().uuid(),
        })
        .strict()
        .parse(data);
    },
  };
}
function rpcWrite(ownerId: string, value: import("@tutango/core").CloudWrite) {
  return request(ownerId, "rpc/write_vault", {
    p_device_id: value.deviceId,
    p_vault_id: value.vaultId,
    p_expected_revision: value.expectedRevision,
    p_operation_id: value.operationId,
    p_snapshot: value.snapshot,
  });
}
export async function enrollCloudDevice(ownerId: string, label: string) {
  const data = await request(ownerId, "rpc/enroll_vault_device", {
    p_label: label,
  });
  return z
    .object({ id: z.string().uuid(), label: z.string() })
    .strict()
    .parse(data);
}
export async function listCloudDevices(
  ownerId: string,
): Promise<CloudDevice[]> {
  const data = await request(
    ownerId,
    "vault_devices?select=id,label,created_at,revoked_at&order=created_at.desc",
  );
  return z
    .array(
      z.object({
        id: z.string().uuid(),
        label: z.string(),
        created_at: z.string(),
        revoked_at: z.string().nullable(),
      }),
    )
    .parse(data);
}
export async function revokeCloudDevice(ownerId: string, deviceId: string) {
  await request(ownerId, "rpc/revoke_vault_device", { p_device_id: deviceId });
}
