import { useState } from "react";
import {
  Cloud,
  KeyRound,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type { MergeChoices } from "@tutango/core";
import { useWorkspace } from "../lib/workspace";
import { supabase, signIn } from "../lib/auth";
import { Modal } from "./ui";

function preview(value: unknown): string {
  if (value === undefined) return "Deleted on this device";
  if (typeof value !== "object" || value === null) return String(value);
  const item = value as Record<string, unknown>;
  if ("title" in item || "body" in item)
    return [item.title, item.body].filter(Boolean).join("\n");
  if ("front" in item)
    return `${item.front}\n${item.back}\nReviewed: ${item.lastReviewedAt ?? "not yet"}`;
  if ("points" in item)
    return `Board stroke · ${Array.isArray(item.points) ? item.points.length : 0} points · ${item.color}`;
  return JSON.stringify(item, null, 2);
}
export default function CloudVault({ openVault }: { openVault: () => void }) {
  const store = useWorkspace();
  const [label, setLabel] = useState("My browser");
  const [restore, setRestore] = useState(false);
  const [secret, setSecret] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [resolution, setResolution] = useState<{
    token: string;
    choices: MergeChoices;
  }>({ token: "", choices: {} });
  const [revoke, setRevoke] = useState<{ id: string; label: string } | null>(
    null,
  );
  const choices =
    resolution.token === store.cloudConflict?.token ? resolution.choices : {};
  const run = async (fn: () => Promise<void>) => {
    setWorking(true);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "The connection could not complete.",
      );
    } finally {
      setWorking(false);
    }
  };
  const busy = working || store.cloud.status === "syncing";
  return (
    <section
      className="card settings-section cloud-vault"
      aria-label="Encrypted cloud workspace"
    >
      <div className="settings-section-title">
        <Cloud size={20} />
        <div>
          <h2>Pick up on any device</h2>
          <p>Your learning history, encrypted before it leaves this browser.</p>
        </div>
      </div>
      {!supabase ? (
        <p>
          Cloud connection is awaiting this build’s Supabase configuration. Your
          encrypted local vault remains available.
        </p>
      ) : !store.account ? (
        <>
          <p>
            Sign in with Google, then connect a vault or restore the one you
            already use. Your passphrase or recovery key stays on this device.
          </p>
          <button
            className="button secondary"
            onClick={() => void run(() => signIn())}
            disabled={busy}
          >
            <LogIn size={16} />
            Sign in for cloud sync
          </button>
        </>
      ) : (
        <>
          <div className="cloud-account">
            <span>
              <ShieldCheck size={16} /> {store.account.email}
            </span>
            <button
              className="text-button"
              disabled={busy}
              onClick={() => void run(store.signOut)}
            >
              <LogOut size={15} />
              Sign out & lock
            </button>
          </div>
          <div className="privacy-status" role="status">
            <span
              className={`status-dot ${store.cloud.status === "synced" ? "ready" : ""}`}
            />
            <div>
              <strong>{store.cloud.message}</strong>
              {store.cloud.revision !== null && (
                <p>Last acknowledged revision: {store.cloud.revision}</p>
              )}
            </div>
          </div>
          {store.vaultStatus === "locked" ? (
            <button className="button primary" onClick={openVault}>
              <KeyRound size={16} />
              Unlock to sync
            </button>
          ) : (
            <>
              {!store.cloudConnected && (
                <label className="cloud-device-label">
                  Name this device
                  <input
                    value={label}
                    maxLength={80}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="e.g. My tablet"
                  />
                </label>
              )}
              <div className="settings-actions">
                {store.vaultStatus === "temporary" ? (
                  <>
                    <button
                      className="button primary"
                      disabled={busy}
                      onClick={() => {
                        setRestore(true);
                        setError("");
                      }}
                    >
                      Restore my cloud workspace
                    </button>
                    <button className="button secondary" onClick={openVault}>
                      Create a new local vault
                    </button>
                  </>
                ) : (
                  <>
                    {store.cloudConnected ? (
                      <>
                        <button
                          className="button primary"
                          disabled={busy}
                          onClick={() => void run(() => store.syncCloud())}
                        >
                          <RefreshCw size={16} />
                          {busy ? "Syncing…" : "Sync now"}
                        </button>
                        <button
                          className="button secondary"
                          disabled={busy}
                          onClick={() => void run(store.refreshDevices)}
                        >
                          Connected devices
                        </button>
                        {store.cloud.status === "error" && (
                          <button
                            className="button secondary"
                            disabled={busy}
                            onClick={() =>
                              void run(() => store.connectCloud(label))
                            }
                          >
                            Reconnect this sign-in
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        className="button primary"
                        disabled={busy || !label.trim()}
                        onClick={() =>
                          void run(() => store.connectCloud(label))
                        }
                      >
                        Connect encrypted vault
                      </button>
                    )}
                  </>
                )}
              </div>
            </>
          )}
          {store.cloudConflict && (
            <div className="cloud-conflicts">
              <h3>Keep the version you want</h3>
              <p>
                Independent changes are already combined. These items changed in
                both places. Export a backup if you want to retain both
                versions.
              </p>
              {store.cloudConflict.conflicts.map((item) => (
                <fieldset key={item.path}>
                  <legend>
                    {item.path.split("/")[0]} ·{" "}
                    {item.path.split("/").slice(1).join(" / ")}
                  </legend>
                  {(["local", "remote"] as const).map((side) => (
                    <label key={side} className="cloud-choice">
                      <input
                        type="radio"
                        name={item.path}
                        value={side}
                        checked={choices[item.path] === side}
                        onChange={() =>
                          setResolution({
                            token: store.cloudConflict!.token,
                            choices: { ...choices, [item.path]: side },
                          })
                        }
                      />
                      <span>
                        <strong>
                          {side === "local" ? "This device" : "Other device"}
                        </strong>
                        <pre>{preview(item[side])}</pre>
                      </span>
                    </label>
                  ))}
                </fieldset>
              ))}
              <div className="settings-actions">
                <button
                  className="button secondary"
                  onClick={() => void run(store.exportVault)}
                >
                  Export local backup
                </button>
                <button
                  className="button primary"
                  disabled={
                    busy ||
                    store.cloudConflict.conflicts.some((c) => !choices[c.path])
                  }
                  onClick={() => void run(() => store.syncCloud(choices))}
                >
                  Save chosen versions
                </button>
              </div>
            </div>
          )}
          {!!store.cloudDevices.length && (
            <div className="cloud-devices">
              <h3>Account sessions with vault access</h3>
              {store.cloudDevices.map((device) => (
                <div className="cloud-device" key={device.id}>
                  <span>
                    <strong>{device.label}</strong>
                    <small>
                      {device.revoked_at
                        ? "Access revoked"
                        : `Connected ${new Date(device.created_at).toLocaleDateString()}`}
                    </small>
                  </span>
                  {!device.revoked_at && (
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() => setRevoke(device)}
                    >
                      Revoke access
                    </button>
                  )}
                </div>
              ))}
              <small>
                Revoking stops this session from reading or saving cloud data.
                It cannot erase copies already downloaded. A new Google sign-in
                can enroll a new session.
              </small>
            </div>
          )}
        </>
      )}
      {error && !restore && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <p className="cloud-privacy-note">
        Google sign-in controls account access. Your separate vault key unlocks
        your content. Keep an exported backup and recovery key somewhere safe.
      </p>
      {restore && (
        <Modal
          title="Restore your learning space"
          onClose={() => {
            if (!working) {
              setRestore(false);
              setSecret("");
            }
          }}
        >
          <form
            className="vault-form"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await store.restoreCloud(secret, recovery, label);
                setSecret("");
                setRestore(false);
              });
            }}
          >
            <p>
              Enter the {recovery ? "recovery key" : "passphrase"} you saved
              when creating your vault. It is used here to decrypt your
              workspace.
            </p>
            <label>
              {recovery ? "Recovery key" : "Vault passphrase"}
              <input
                autoFocus
                type="password"
                autoComplete="off"
                required
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="text-button"
              disabled={working}
              onClick={() => {
                setRecovery(!recovery);
                setSecret("");
              }}
            >
              {recovery ? "Use my passphrase" : "Use my recovery key"}
            </button>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="button primary"
              disabled={working || !label.trim()}
            >
              {working ? "Restoring…" : "Decrypt & restore"}
            </button>
          </form>
        </Modal>
      )}
      {revoke && (
        <Modal
          title={`Revoke ${revoke.label}?`}
          onClose={() => {
            if (!working) setRevoke(null);
          }}
        >
          <div className="vault-form">
            <p>
              This stops cloud access for this sign-in session. Previously
              downloaded copies and new sign-ins are separate.
            </p>
            <button
              className="button danger"
              disabled={working}
              onClick={() =>
                void run(async () => {
                  await store.revokeDevice(revoke.id);
                  setRevoke(null);
                })
              }
            >
              Revoke this session
            </button>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}
