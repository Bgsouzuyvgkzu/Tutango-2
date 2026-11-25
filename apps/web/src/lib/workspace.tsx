import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createWorkspace,
  createVault,
  decryptRecord,
  encryptRecord,
  recoverVault,
  unlockVault,
  validateVaultFile,
  parseWorkspace,
  cloudBindingSchema,
  cloudIdentitySchema,
  openCloudWorkspace,
  synchronize,
  type CloudBinding,
  type CloudDevice,
  type MergeChoices,
  type SyncResult,
  type SyncHost,
  type SyncResolution,
  type VaultFile,
  type Workspace,
} from "@tutango/core";
import {
  deleteVault,
  downloadFile,
  readVault,
  writeVault,
  readCloudBinding,
} from "./storage";
import { supabase } from "./auth";
import {
  cloudProject,
  cloudTransport,
  enrollCloudDevice,
  listCloudDevices,
  revokeCloudDevice,
} from "./cloud";

interface CloudState {
  status:
    | "disconnected"
    | "ready"
    | "syncing"
    | "synced"
    | "pending"
    | "conflict"
    | "error";
  message: string;
  revision: number | null;
}

interface Store {
  data: Workspace;
  update: (fn: (w: Workspace) => Workspace) => void;
  flush: () => Promise<boolean>;
  vaultStatus: "loading" | "temporary" | "locked" | "unlocked";
  saveError: string | null;
  create: (pass: string) => Promise<string>;
  unlock: (pass: string, recovery?: boolean) => Promise<void>;
  lock: () => Promise<void>;
  exportVault: () => Promise<void>;
  importVault: (raw: string) => Promise<void>;
  reset: () => Promise<void>;
  notify: (message: string) => void;
  toast: string | null;
  account: { id: string; email: string } | null;
  cloud: CloudState;
  cloudConnected: boolean;
  cloudConflict: Extract<SyncResult, { status: "conflict" }> | null;
  connectCloud: (label: string) => Promise<void>;
  restoreCloud: (
    pass: string,
    recovery: boolean,
    label: string,
  ) => Promise<void>;
  syncCloud: (choices?: MergeChoices) => Promise<void>;
  cloudDevices: CloudDevice[];
  refreshDevices: () => Promise<void>;
  revokeDevice: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
}
const Context = createContext<Store | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(createWorkspace);
  const [vaultStatus, setStatus] = useState<Store["vaultStatus"]>("loading");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const key = useRef<CryptoKey | null>(null);
  const file = useRef<VaultFile | null>(null);
  const latest = useRef(data);
  const queue = useRef(Promise.resolve());
  const busy = useRef(false);
  const failedSave = useRef(false);
  const cloudStorageBroken = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const binding = useRef<CloudBinding | null>(null);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [account, setAccount] = useState<Store["account"]>(null);
  const accountRef = useRef<Store["account"]>(null);
  const [cloud, setCloud] = useState<CloudState>({
    status: "disconnected",
    message: "Cloud sync is not connected.",
    revision: null,
  });
  const [cloudConflict, setCloudConflict] =
    useState<Store["cloudConflict"]>(null);
  const [cloudDevices, setCloudDevices] = useState<CloudDevice[]>([]);
  const syncing = useRef(false);
  const epoch = useRef(0);
  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);
  useEffect(() => {
    let active = true;
    void Promise.all([readVault(), readCloudBinding()])
      .then(([stored, cloudBinding]) => {
        if (active) {
          file.current = stored;
          binding.current = cloudBinding;
          setCloudConnected(!!cloudBinding);
          if (cloudBinding)
            setCloud({
              status: "ready",
              message: "Unlock and sign in to sync this workspace.",
              revision: cloudBinding.base?.revision ?? null,
            });
          setStatus(stored ? "locked" : "temporary");
        }
      })
      .catch(() => {
        if (active) {
          setStatus("temporary");
          setSaveError(
            "Browser storage is unavailable. Changes will only last for this visit.",
          );
        }
      });
    return () => {
      active = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);
  const persist = useCallback((snapshot: Workspace) => {
    const activeKey = key.current,
      header = file.current?.header;
    if (!activeKey || !header) return;
    queue.current = queue.current
      .catch(() => {})
      .then(async () => {
        const encrypted = await encryptRecord(activeKey, snapshot);
        const next: VaultFile = {
          format: "tutango-vault",
          version: 1,
          header,
          payload: encrypted,
          exportedAt: new Date().toISOString(),
        };
        await writeVault(next, file.current?.payload.ciphertext ?? null);
        file.current = next;
        if (!cloudStorageBroken.current) {
          failedSave.current = false;
          setSaveError(null);
        }
      })
      .catch((error) => {
        failedSave.current = true;
        setSaveError(
          error instanceof Error && error.message.includes("Another tab")
            ? error.message
            : "Your latest changes could not be saved. Export your vault before closing this page.",
        );
      });
  }, []);
  const update = useCallback(
    (fn: (w: Workspace) => Workspace) => {
      if (
        busy.current ||
        vaultStatus === "locked" ||
        vaultStatus === "loading"
      ) {
        notify("Unlock your workspace first.");
        return;
      }
      const next = fn(latest.current);
      if (next === latest.current) return;
      latest.current = next;
      setData(next);
      persist(next);
      if (binding.current)
        setCloud(previous => previous.status === "conflict" ? previous : {
          status:"pending",message:"Changes are saved on this device and queued for encrypted sync.",
          revision:binding.current?.base?.revision ?? null,
        });
    },
    [notify, persist, vaultStatus],
  );
  const create = async (pass: string) => {
    if (busy.current || file.current)
      throw new Error(
        "A vault already exists, or a vault operation is in progress.",
      );
    busy.current = true;
    try {
      const result = await createVault(pass);
      const next: VaultFile = {
        format: "tutango-vault",
        version: 1,
        header: result.header,
        payload: await encryptRecord(result.key, latest.current),
        exportedAt: new Date().toISOString(),
      };
      await writeVault(next, null);
      key.current = result.key;
      file.current = next;
      setStatus("unlocked");
      return result.recoveryKey;
    } finally {
      busy.current = false;
    }
  };
  const unlock = async (pass: string, recovery = false) => {
    if (busy.current || syncing.current || failedSave.current)
      throw new Error(
        "Finish the current save or export your unsaved work before unlocking.",
      );
    if (!file.current) throw new Error("No saved workspace found.");
    busy.current = true;
    const stored = file.current,
      generation = epoch.current;
    try {
      const unlocked = recovery
        ? await recoverVault(pass, stored.header)
        : await unlockVault(pass, stored.header);
      const value = parseWorkspace(
        await decryptRecord<unknown>(unlocked, stored.payload),
      );
      if (generation !== epoch.current || file.current !== stored)
        throw new Error(
          "Your account or workspace changed. Try unlocking again.",
        );
      key.current = unlocked;
      latest.current = value;
      setData(value);
      setStatus("unlocked");
    } finally {
      busy.current = false;
    }
  };
  const lock = async () => {
    if (busy.current) return;
    busy.current = true;
    epoch.current++;
    setCloudConflict(null);
    setCloudDevices([]);
    setCloud({
      status: binding.current ? "ready" : "disconnected",
      message: "Workspace locked. Unlock to continue syncing.",
      revision: binding.current?.base?.revision ?? null,
    });
    try {
      await queue.current;
      if (failedSave.current) {
        notify(
          "Lock paused: export your vault first. The latest changes are not saved on this device.",
        );
        return;
      }
      key.current = null;
      latest.current = createWorkspace();
      setData(latest.current);
      setStatus(file.current ? "locked" : "temporary");
      window.speechSynthesis?.cancel();
    } finally {
      busy.current = false;
    }
  };
  const exportVault = async () => {
    await queue.current;
    if (key.current && file.current) {
      const snapshot = {
        ...file.current,
        payload: await encryptRecord(key.current, latest.current),
        exportedAt: new Date().toISOString(),
      };
      downloadFile(
        JSON.stringify(snapshot),
        `tutango-${new Date().toISOString().slice(0, 10)}.tutango`,
      );
    } else if (file.current) {
      downloadFile(JSON.stringify(file.current), "tutango-backup.tutango");
    } else throw new Error("Create an encrypted vault before exporting.");
  };
  const importVault = async (raw: string) => {
    if (busy.current || file.current)
      throw new Error(
        "Export and delete the current local vault before importing another.",
      );
    const imported = validateVaultFile(JSON.parse(raw));
    busy.current = true;
    try {
      await queue.current;
      await writeVault(imported, null);
      file.current = imported;
      key.current = null;
      latest.current = createWorkspace();
      setData(latest.current);
      setStatus("locked");
    } finally {
      busy.current = false;
    }
  };
  const reset = async () => {
    if (busy.current)
      throw new Error("Another vault operation is in progress.");
    busy.current = true;
    epoch.current++;
    try {
      await queue.current;
      await deleteVault(file.current?.payload.ciphertext ?? null);
      key.current = null;
      file.current = null;
      binding.current = null;
      setCloudConnected(false);
      setCloudConflict(null);
      setCloudDevices([]);
      setCloud({
        status: "disconnected",
        message: "Local workspace removed. Any cloud copy is separate.",
        revision: null,
      });
      latest.current = createWorkspace();
      setData(latest.current);
      setStatus("temporary");
      failedSave.current = false;
      cloudStorageBroken.current = false;
      setSaveError(null);
    } finally {
      busy.current = false;
    }
  };

  const assertReady = (
    owner: string,
    activeKey: CryptoKey,
    generation: number,
  ) => {
    if (
      epoch.current !== generation ||
      key.current !== activeKey ||
      accountRef.current?.id !== owner
    )
      throw new Error("Sync paused because the workspace or account changed.");
    if (failedSave.current || cloudStorageBroken.current)
      throw new Error("Export your local changes and reload before syncing.");
    if (
      binding.current &&
      (binding.current.identity.ownerId !== owner ||
        binding.current.identity.project !== cloudProject)
    )
      throw new Error(
        "This local vault is connected to a different account or Supabase project.",
      );
  };
  // All local/cloud metadata changes share the same IndexedDB transaction and
  // local write queue. New edits use the merged state even while encryption runs.
  const commitCloud = (
    expected: { workspace: Workspace; binding: CloudBinding | null },
    next: typeof expected,
    assert: () => void,
  ): Promise<boolean> => {
    let committed = false;
    let changed = false;
    const job = queue.current.then(async () => {
      assert();
      if (
        latest.current !== expected.workspace ||
        binding.current !== expected.binding
      )
        return;
      const activeKey = key.current,
        previousFile = file.current;
      if (!activeKey || !previousFile)
        throw new Error("Unlock your vault first.");
      changed = true;
      latest.current = next.workspace;
      binding.current = next.binding;
      setData(next.workspace);
      const nextFile: VaultFile = {
        ...previousFile,
        payload: await encryptRecord(activeKey, next.workspace),
        exportedAt: new Date().toISOString(),
      };
      await writeVault(nextFile, previousFile.payload.ciphertext, {
        expected: expected.binding,
        next: next.binding,
      });
      file.current = nextFile;
      setCloudConnected(!!next.binding);
      committed = true;
    });
    queue.current = job.catch(() => {
      if (!changed) return;
      cloudStorageBroken.current = true;
      failedSave.current = true;
      setSaveError(
        "Cloud sync stopped because a local save failed or another tab changed this vault. Export your work before reloading.",
      );
    });
    return job.then(() => committed);
  };
  const runSync = async (resolution?: SyncResolution) => {
    if (syncing.current) return;
    const activeKey = key.current,
      activeFile = file.current,
      connected = binding.current;
    if (!activeKey || !activeFile || !connected)
      throw new Error("Unlock and connect your vault before syncing.");
    const owner = connected.identity.ownerId,
      generation = epoch.current;
    const assert = () => assertReady(owner, activeKey, generation);
    assert();
    syncing.current = true;
    setCloud({
      status: "syncing",
      message: "Saving and checking your encrypted workspace…",
      revision: connected.base?.revision ?? null,
    });
    try {
      await queue.current;
      assert();
      const host: SyncHost = {
        assertActive: assert,
        read: () => ({ workspace: latest.current, binding: binding.current! }),
        commit: (expected, next) => commitCloud(expected, next, assert),
      };
      const result = await synchronize(
        host,
        cloudTransport(owner),
        activeKey,
        activeFile.header,
        resolution,
      );
      assert();
      setCloudConflict(result.status === "conflict" ? result : null);
      setCloud({
        status: result.status,
        revision: binding.current?.base?.revision ?? null,
        message:
          result.status === "synced"
            ? "Your encrypted workspace is up to date."
            : result.status === "conflict"
              ? "Two devices changed the same item. Choose which version to keep."
              : "Changes are saved here. Another sync will finish the upload.",
      });
    } catch (error) {
      if (epoch.current === generation)
        setCloud({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Sync could not complete. Your local work is kept.",
          revision: binding.current?.base?.revision ?? null,
        });
      throw error;
    } finally {
      syncing.current = false;
    }
  };
  const syncCloud = (choices?: MergeChoices) =>
    runSync(
      choices && cloudConflict
        ? { token: cloudConflict.token, choices }
        : undefined,
    );
  const connectCloud = async (label: string) => {
    const owner = accountRef.current?.id,
      activeKey = key.current;
    if (!owner || !activeKey || !file.current || !cloudProject)
      throw new Error("Sign in and unlock your encrypted vault first.");
    if (syncing.current || busy.current)
      throw new Error("Wait for the current vault operation to finish.");
    const generation = epoch.current;
    const assert = () => assertReady(owner, activeKey, generation);
    assert();
    syncing.current = true;
    try {
      const device = await enrollCloudDevice(owner, label);
      assert();
      const remote = await cloudTransport(owner).read();
      assert();
      if (!binding.current && remote)
        throw new Error(
          "This account already has an encrypted workspace. Export your local vault, remove it from this device, then restore the cloud workspace with its passphrase.",
        );
      const connected: CloudBinding = binding.current
        ? {
            ...binding.current,
            deviceId: device.id,
            pending: binding.current.pending
              ? { ...binding.current.pending, deviceId: device.id }
              : null,
          }
        : {
            version: 1,
            identity: cloudIdentitySchema.parse({
              project: cloudProject,
              ownerId: owner,
              vaultId: crypto.randomUUID(),
            }),
            deviceId: device.id,
            base: null,
            pending: null,
          };
      await queue.current;
      if (
        !(await commitCloud(
          { workspace: latest.current, binding: binding.current },
          { workspace: latest.current, binding: connected },
          assert,
        ))
      )
        throw new Error("The workspace changed while connecting. Try again.");
    } finally {
      syncing.current = false;
    }
    await runSync();
  };
  const restoreCloud = async (
    pass: string,
    recovery: boolean,
    label: string,
  ) => {
    const owner = accountRef.current?.id;
    if (!owner || !cloudProject)
      throw new Error("Sign in to your account first.");
    if (file.current || busy.current || syncing.current)
      throw new Error(
        "Export and remove the existing local vault before restoring another.",
      );
    // Temporary study is never silently replaced by an account restore.
    const initial = createWorkspace();
    if (JSON.stringify(latest.current) !== JSON.stringify(initial))
      throw new Error(
        "Save your current session in a local vault and export it before restoring cloud work.",
      );
    busy.current = true;
    const generation = epoch.current;
    const assert = () => {
      if (epoch.current !== generation || accountRef.current?.id !== owner)
        throw new Error("Your account changed. Restore stopped.");
    };
    try {
      const device = await enrollCloudDevice(owner, label);
      const remote = await cloudTransport(owner).read();
      assert();
      if (!remote)
        throw new Error("This account has no saved cloud workspace yet.");
      const identity = cloudIdentitySchema.parse({
        project: cloudProject,
        ownerId: owner,
        vaultId: remote.vaultId,
      });
      const unlocked = recovery
        ? await recoverVault(pass, remote.snapshot.header)
        : await unlockVault(pass, remote.snapshot.header);
      const restored = await openCloudWorkspace(unlocked, remote, identity);
      const next: VaultFile = {
        format: "tutango-vault",
        version: 1,
        header: remote.snapshot.header,
        payload: await encryptRecord(unlocked, restored),
        exportedAt: new Date().toISOString(),
      };
      const connected = cloudBindingSchema.parse({
        version: 1,
        identity,
        deviceId: device.id,
        base: remote,
        pending: null,
      });
      assert();
      await writeVault(next, null, { expected: null, next: connected });
      file.current = next;
      binding.current = connected;
      setStatus("locked");
      setCloudConnected(true);
      assert();
      key.current = unlocked;
      file.current = next;
      binding.current = connected;
      latest.current = restored;
      setData(restored);
      setStatus("unlocked");
      setCloudConnected(true);
      setCloud({
        status: "synced",
        message: "Your encrypted workspace has been restored on this device.",
        revision: remote.revision,
      });
    } finally {
      busy.current = false;
    }
  };
  const refreshDevices = async () => {
    const owner = binding.current?.identity.ownerId;
    if (!owner) throw new Error("Connect this vault first.");
    const devices = await listCloudDevices(owner);
    if (accountRef.current?.id === owner) setCloudDevices(devices);
  };
  const revokeDevice = async (id: string) => {
    const owner = binding.current?.identity.ownerId;
    if (!owner) throw new Error("Connect this vault first.");
    await revokeCloudDevice(owner, id);
    if (id === binding.current?.deviceId) {
      epoch.current++;
      setCloudDevices([]);
      setCloud({
        status: "error",
        message:
          "Cloud access for this sign-in is revoked. Offline copies are not erased.",
        revision: binding.current.base?.revision ?? null,
      });
    } else await refreshDevices();
  };
  const signOut = async () => {
    await lock();
    if (failedSave.current || key.current)
      throw new Error("Export your unsaved work before signing out.");
    const { error } = await supabase!.auth.signOut();
    if (error)
      throw new Error(
        "Sign-out did not complete. The workspace is locked; try again when connected.",
      );
  };
  useEffect(() => {
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const previous = accountRef.current;
        const next = session
          ? {
              id: session.user.id,
              email: session.user.email ?? "Google account",
            }
          : null;
        accountRef.current = next;
        setAccount(next);
        if (previous?.id !== next?.id) {
          epoch.current++;
          setCloudConflict(null);
          setCloudDevices([]);
          setCloud({
            status: binding.current ? "ready" : "disconnected",
            message: binding.current
              ? "Sign in to the connected account and unlock to sync."
              : "Cloud sync is not connected.",
            revision: binding.current?.base?.revision ?? null,
          });
          if (previous && key.current) {
            // Hide the old account immediately, while already-encrypted saves finish.
            setData(createWorkspace());
            setStatus("locked");
            window.speechSynthesis?.cancel();
            void queue.current.then(() => {
              if (!failedSave.current) {
                key.current = null;
                latest.current = createWorkspace();
              }
            });
          }
        }
      },
    );
    return () => listener.subscription.unsubscribe();
  }, []);
  // No network activity before explicit connection. Sync while unlocked after
  // edits, on reconnect/focus, and periodically to discover another device's work.
  const syncRef = useRef(runSync);
  syncRef.current = runSync;
  useEffect(() => {
    if (
      !cloudConnected ||
      vaultStatus !== "unlocked" ||
      !account ||
      cloud.status === "conflict"
    )
      return;
    const attempt = () => {
      if (navigator.onLine) void syncRef.current().catch(() => {});
    };
    const debounce = setTimeout(attempt, 1800);
    const interval = setInterval(attempt, 30000);
    window.addEventListener("online", attempt);
    window.addEventListener("focus", attempt);
    return () => {
      clearTimeout(debounce);
      clearInterval(interval);
      window.removeEventListener("online", attempt);
      window.removeEventListener("focus", attempt);
    };
  }, [
    data,
    cloudConnected,
    vaultStatus,
    account?.id,
    cloud.status === "conflict",
  ]);
  return (
    <Context.Provider
      value={{
        data,
        update,
        flush: async () => { await queue.current; return !failedSave.current; },
        vaultStatus,
        saveError,
        create,
        unlock,
        lock,
        exportVault,
        importVault,
        reset,
        notify,
        toast,
        account,
        cloud,
        cloudConnected,
        cloudConflict,
        connectCloud,
        restoreCloud,
        syncCloud,
        cloudDevices,
        refreshDevices,
        revokeDevice,
        signOut,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("Workspace provider missing");
  return value;
}
