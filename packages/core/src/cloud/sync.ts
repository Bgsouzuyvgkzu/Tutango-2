import type { VaultHeader, Workspace } from "../types";
import {
  assertCloudIdentity,
  CloudConflictError,
  openCloudWorkspace,
  sealCloudWorkspace,
  type CloudBinding,
  type CloudRecord,
  type CloudTransport,
} from "./contracts";
import {
  mergeWorkspaces,
  same,
  type MergeChoices,
  type MergeConflict,
} from "./merge";

export interface SyncHost {
  // Implementations must return a consistent local snapshot and atomically compare
  // both the workspace and binding when committing. No plaintext is persisted.
  read(): { workspace: Workspace; binding: CloudBinding };
  commit(
    expected: ReturnType<SyncHost["read"]>,
    next: ReturnType<SyncHost["read"]>,
  ): Promise<boolean>;
  assertActive(): void;
}
export type SyncResult =
  | { status: "synced" | "pending" }
  | {
      status: "conflict";
      conflicts: MergeConflict[];
      token: string;
    };
export interface SyncResolution {
  token: string;
  choices: MergeChoices;
}
// Resolution choices are bound to the exact three versions shown to the student.
async function mergeToken(
  base: Workspace,
  local: Workspace,
  remote: Workspace,
) {
  const bytes = new TextEncoder().encode(JSON.stringify([base, local, remote]));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function synchronize(
  host: SyncHost,
  transport: CloudTransport,
  key: CryptoKey,
  header: VaultHeader,
  resolution?: SyncResolution,
): Promise<SyncResult> {
  // Bounded work under sustained edits. A later sync continues from the durable outbox.
  for (let round = 0; round < 6; round++) {
    host.assertActive();
    let current = host.read();
    const { identity } = current.binding;
    const pending = current.binding.pending;
    if (pending) {
      try {
        const ack = await transport.write(pending);
        host.assertActive();
        if (
          ack.operationId !== pending.operationId ||
          ack.revision !== pending.expectedRevision + 1
        )
          throw new Error(
            "Invalid cloud acknowledgement. The saved request is retained.",
          );
        const base: CloudRecord = {
          ownerId: identity.ownerId,
          vaultId: identity.vaultId,
          revision: ack.revision,
          snapshot: pending.snapshot,
          updatedAt: new Date().toISOString(),
        };
        current = host.read();
        if (!same(current.binding.pending, pending))
          throw new Error("Cloud outbox changed during sync.");
        if (
          !(await host.commit(current, {
            ...current,
            binding: { ...current.binding, base, pending: null },
          }))
        )
          continue;
      } catch (error) {
        if (!(error instanceof CloudConflictError)) throw error;
        // The rejected request never changes the local workspace. Reconcile from
        // its original baseline; this also handles receipts older than seven days.
        host.assertActive();
        current = host.read();
        if (!same(current.binding.pending, pending))
          throw new Error("Cloud outbox changed during sync.");
        if (
          !(await host.commit(current, {
            ...current,
            binding: { ...current.binding, pending: null },
          }))
        )
          continue;
      }
    }
    const remote = await transport.read();
    host.assertActive();
    current = host.read();
    const baseline = current.binding.base;
    if (remote) {
      assertCloudIdentity(remote, identity);
      if (!baseline)
        throw new Error(
          "This account already has a workspace. Restore it before connecting this vault.",
        );
      if (
        remote.revision < baseline.revision ||
        (remote.revision === baseline.revision &&
          !same(remote.snapshot, baseline.snapshot))
      )
        throw new Error(
          "Cloud history moved backwards or changed unexpectedly. Sync stopped.",
        );
      if (remote.revision !== baseline.revision) {
        const [b, r] = await Promise.all([
          openCloudWorkspace(key, baseline, identity),
          openCloudWorkspace(key, remote, identity),
        ]);
        host.assertActive();
        current = host.read();
        const token = await mergeToken(b, current.workspace, r);
        const merged = mergeWorkspaces(
          b,
          current.workspace,
          r,
          resolution?.token === token ? resolution.choices : {},
        );
        if (merged.conflicts.length)
          return { status: "conflict", conflicts: merged.conflicts, token };
        if (
          !(await host.commit(current, {
            workspace: merged.workspace,
            binding: { ...current.binding, base: remote },
          }))
        )
          continue;
        current = host.read();
      }
      const remoteData = await openCloudWorkspace(key, remote, identity);
      host.assertActive();
      current = host.read();
      if (same(current.workspace, remoteData)) return { status: "synced" };
    } else if (baseline)
      throw new Error(
        "Your cloud workspace is missing. Sync stopped to protect local work.",
      );
    current = host.read();
    const nextRevision = (current.binding.base?.revision ?? 0) + 1;
    const snapshot = await sealCloudWorkspace(
      key,
      current.workspace,
      header,
      identity,
      nextRevision,
    );
    host.assertActive();
    if (
      !(await host.commit(current, {
        ...current,
        binding: {
          ...current.binding,
          pending: {
            deviceId: current.binding.deviceId,
            vaultId: identity.vaultId,
            operationId: crypto.randomUUID(),
            expectedRevision: nextRevision - 1,
            snapshot,
          },
        },
      }))
    )
      continue;
    // Loop sends only after the exact ciphertext and operation ID are durable.
  }
  return { status: "pending" };
}
