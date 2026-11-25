import { useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { useWorkspace } from "../lib/workspace";
import { downloadFile } from "../lib/storage";
import { Modal } from "./ui";
export default function VaultDialog({ onClose }: { onClose: () => void }) {
  const store = useWorkspace();
  const [pass, setPass] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState("");
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (store.vaultStatus === "locked") {
        await store.unlock(pass, recovery);
        store.notify("Welcome back. Your workspace is unlocked.");
        onClose();
      } else {
        if (pass !== confirmation)
          throw new Error("Your passphrases do not match.");
        setKey(await store.create(pass));
        setPass("");
        setConfirmation("");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not open your vault.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={
        key
          ? "Your recovery key"
          : store.vaultStatus === "locked"
            ? "Welcome back to your space"
            : "Make this space yours"
      }
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      {key ? (
        <div className="vault-form">
          <div className="round-icon mint">
            <ShieldCheck />
          </div>
          <p>
            Your workspace is encrypted on this device. Save this recovery key
            somewhere safe. It can unlock an exported backup if you forget your
            passphrase.
          </p>
          <code className="recovery-key">{key}</code>
          <div className="button-row">
            <button
              className="button secondary"
              onClick={() => {
                void navigator.clipboard
                  .writeText(key)
                  .then(() => setCopied(true))
                  .catch(() =>
                    setError(
                      "Clipboard unavailable. Download the key instead.",
                    ),
                  );
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}Copy key
            </button>
            <button
              className="button secondary"
              onClick={() =>
                downloadFile(
                  `Tutango recovery key\n\n${key}\n\nKeep this separate from your encrypted backup. Anyone with both can read your workspace.\n`,
                  "tutango-recovery-key.txt",
                  "text/plain",
                )
              }
            >
              <Download size={16} />
              Download key
            </button>
          </div>
          <button className="button primary full" onClick={onClose}>
            I’ve saved my recovery key
            <Check size={16} />
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="vault-form">
          <div className="round-icon mint">
            {recovery ? <KeyRound /> : <LockKeyhole />}
          </div>
          <p>
            {store.vaultStatus === "locked"
              ? "Your notes and learning history stay encrypted until you unlock them."
              : "Choose a passphrase to save your notes, progress, and plans in an encrypted local vault. Cloud sync is a separate connection."}
          </p>
          <label>
            {recovery ? "Recovery key" : "Your passphrase"}
            <input
              autoFocus
              type={recovery ? "text" : "password"}
              autoComplete={
                store.vaultStatus === "locked"
                  ? "current-password"
                  : "new-password"
              }
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              minLength={recovery ? 1 : 12}
              required
              placeholder={
                recovery ? "Paste your recovery key" : "At least 12 characters"
              }
            />
          </label>
          {store.vaultStatus !== "locked" && (
            <label>
              Confirm passphrase
              <input
                type="password"
                autoComplete="new-password"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                required
                minLength={12}
                placeholder="One more time"
              />
            </label>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button primary full" disabled={busy}>
            {busy
              ? "Opening your space…"
              : store.vaultStatus === "locked"
                ? "Unlock workspace"
                : "Create encrypted vault"}
            <LockKeyhole size={16} />
          </button>
          {store.vaultStatus === "locked" ? (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setRecovery(!recovery);
                setPass("");
                setError("");
              }}
            >
              {recovery ? "Use my passphrase" : "Use a recovery key instead"}
            </button>
          ) : (
            <>
              <input
                ref={input}
                type="file"
                accept=".tutango,.json"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    if (f.size > 30_000_000)
                      throw new Error("This file is too large.");
                    await store.importVault(await f.text());
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : "Import failed.",
                    );
                  }
                }}
              />
              <button
                type="button"
                className="text-button"
                onClick={() => input.current?.click()}
              >
                <Upload size={15} />
                Restore an existing backup
              </button>
            </>
          )}
          <small>
            Keep your passphrase private. Tutango cannot reset an encryption
            key. This browser is a trusted device; lock your workspace when you
            leave.
          </small>
        </form>
      )}
    </Modal>
  );
}
