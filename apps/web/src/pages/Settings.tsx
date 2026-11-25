import { useState } from "react";
import {
  Check,
  Download,
  Globe2,
  LockKeyhole,
  LogIn,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  UserRound,
} from "lucide-react";
import { type Profile, observe, activeObservations, workspaceJournal } from "@tutango/core";
import { useWorkspace } from "../lib/workspace";
import { Modal, SectionTitle } from "../components/ui";
import CloudVault from "../components/CloudVault";
export default function SettingsPage({
  openVault,
  openSignIn,
}: {
  openVault: () => void;
  openSignIn: () => void;
}) {
  const store = useWorkspace();
  const { data, update, notify } = store;
  const [remove, setRemove] = useState(false);
  const [confirm, setConfirm] = useState("");
  const profile = <K extends keyof Profile>(field: K, value: Profile[K]) =>
    update((w) => ({ ...w, profile: { ...w.profile, [field]: value } }));
  const preferences = activeObservations(workspaceJournal(data), new Date()).filter(o => o.kind === 'preference' && o.conceptId === 'global');
  const preference = (setting: 'pace'|'detail', value: string) => update(w => observe(w, [{ version: 1, id: crypto.randomUUID(), conceptId: 'global', sessionId: 'settings', occurredAt: new Date().toISOString(), provenance: { actor: 'student', source: 'settings' }, kind: 'preference', setting, value }]));
  const preferenceValue = (setting: string, fallback: string) => { const event = preferences.filter(o => o.kind === 'preference' && o.setting === setting).at(-1); return event?.kind === 'preference' ? event.value : fallback; };
  return (
    <div className="page-enter settings-page">
      <SectionTitle
        eyebrow="MAKE YOURSELF AT HOME"
        title="Your space. Your way."
        description="A few thoughtful choices to make learning feel a little more like you."
      />
      <section className="card settings-section">
        <div className="settings-section-title">
          <UserRound size={20} />
          <div>
            <h2>A little about you</h2>
            <p>Only what helps us shape your learning space.</p>
          </div>
        </div>
        <div className="settings-fields">
          <label>
            What should Kiro call you?
            <input
              value={data.profile.name}
              maxLength={40}
              onChange={(e) => profile("name", e.target.value)}
              placeholder="Your first name"
            />
          </label>
          <label>
            Your class
            <select
              value={data.profile.grade}
              onChange={(e) => profile("grade", Number(e.target.value))}
            >
              {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                <option value={g} key={g}>
                  Class {g} · CBSE
                </option>
              ))}
            </select>
          </label>
          <label>
            Teaching language
            <select
              value={data.profile.language}
              onChange={(e) =>
                profile("language", e.target.value as "en" | "hi")
              }
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी · Hindi</option>
            </select>
          </label>
          <label>
            A little time each day
            <select
              value={data.profile.dailyMinutes}
              onChange={(e) => profile("dailyMinutes", Number(e.target.value))}
            >
              {[15, 30, 45, 60, 90].map((n) => (
                <option key={n} value={n}>
                  {n} minutes
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
      <section className="card settings-section">
        <div className="settings-section-title">
          <Sun size={20} />
          <div>
            <h2>Comfort comes first</h2>
            <p>A calm place for long, curious afternoons.</p>
          </div>
        </div>
        <div className="settings-fields">
          <label>Explanation pace<select aria-label="Explanation pace" value={preferenceValue('pace','normal')} onChange={e => preference('pace',e.target.value)}>
            <option value="gentle">Take it gently</option><option value="normal">Steady</option><option value="brisk">A little quicker</option>
          </select></label>
          <label>Step size<select aria-label="Teaching step size" value={preferenceValue('detail','normal')} onChange={e => preference('detail',e.target.value)}>
            <option value="small">One smaller step</option><option value="normal">A small idea at a time</option>
          </select></label>
          <label>
            Appearance
            <select
              value={data.profile.theme}
              onChange={(e) =>
                profile("theme", e.target.value as Profile["theme"])
              }
            >
              <option value="light">A little daylight</option>
              <option value="dark">After hours</option>
              <option value="system">Follow my device</option>
            </select>
          </label>
          <label>
            Personality
            <select
              value={data.profile.presentation}
              onChange={(e) =>
                profile(
                  "presentation",
                  e.target.value as Profile["presentation"],
                )
              }
            >
              <option value="calm">Calm & focused</option>
              <option value="playful">A little more playful</option>
            </select>
          </label>
        </div>
        <label className="setting-toggle">
          <div>
            <strong>Less movement, more stillness</strong>
            <p>Reduce decorative motion and handwriting animation.</p>
          </div>
          <input
            type="checkbox"
            role="switch"
            checked={data.profile.reducedMotion}
            onChange={(e) => profile("reducedMotion", e.target.checked)}
          />
        </label>
        <label className="setting-toggle">
          <div>
              <strong>Start lessons with Kiro’s sound on</strong>
            <p>
                Tap sound when you’re ready to talk. You can mute Kiro at any time.
            </p>
          </div>
          <input
            type="checkbox"
            role="switch"
            checked={data.profile.voiceEnabled}
            onChange={(e) => profile("voiceEnabled", e.target.checked)}
          />
        </label>
      </section>
      <section className="card settings-section">
        <div className="settings-section-title">
          <ShieldCheck size={20} />
          <div>
            <h2>Your privacy, in plain language</h2>
            <p>Understand exactly where your learning lives.</p>
          </div>
        </div>
        <div className="privacy-status">
          <span
            className={`status-dot ${store.vaultStatus === "unlocked" ? "ready" : ""}`}
          />
          <div>
            <strong>
              {store.vaultStatus === "unlocked"
                ? "Encrypted local vault is active"
                : "This is a session-only workspace"}
            </strong>
            <p>
              {store.vaultStatus === "unlocked"
                ? "Your saved learning data is encrypted in this browser. Your key is held in memory while unlocked."
                : "Create a vault to keep your work after this visit. Closing or reloading now will discard unsaved progress."}
            </p>
          </div>
        </div>
        <div className="settings-actions">
          {store.vaultStatus === "temporary" ? (
            <button className="button primary" onClick={openVault}>
              <LockKeyhole size={16} />
              Create my encrypted vault
            </button>
          ) : (
            <>
              <button
                className="button secondary"
                onClick={() =>
                  void store.exportVault().catch((e) => notify(e.message))
                }
              >
                <Download size={16} />
                Export encrypted backup
              </button>
              <button
                className="button secondary"
                onClick={() => void store.lock()}
              >
                <LockKeyhole size={16} />
                Lock workspace
              </button>
            </>
          )}
        </div>
        <div className="privacy-details">
          <p>
            <strong>Your vault:</strong> private learning records are encrypted
            before local storage. There is no automatic plaintext cloud backup.
          </p>
          <p>
            <strong>AI:</strong> guided lessons run locally. Connected AI
            requires explicit session access and a configured, approved
            processor. Shared context can be read during processing.
          </p>
          <p>
            <strong>Recovery:</strong> your Google account does not replace your
            vault passphrase or recovery key. Export backups and keep your
            recovery key separately.
          </p>
          <p>
            <strong>Sharing:</strong> no parent, teacher, or school can access
            your private local workspace through this build.
          </p>
        </div>
      </section>
      <CloudVault openVault={openVault} />
      <section className="card settings-section danger-zone">
        <div>
          <h3>A fresh start</h3>
          <p>
            Remove this device’s local vault and current learning records.
            Export a backup first if you want to keep them.
          </p>
        </div>
        <button className="button danger" onClick={() => setRemove(true)}>
          <Trash2 size={15} />
          Delete local workspace
        </button>
      </section>
      {remove && (
        <Modal
          title="Delete this local workspace?"
          onClose={() => setRemove(false)}
        >
          <div className="vault-form">
            <p>
              This removes your saved vault from this browser. Downloaded
              backups and the cloud workspace are separate and are not deleted.
            </p>
            <label>
              Type DELETE to confirm
              <input
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="off"
              />
            </label>
            <button
              className="button danger full"
              disabled={confirm !== "DELETE"}
              onClick={() =>
                void store
                  .reset()
                  .then(() => {
                    setRemove(false);
                    setConfirm("");
                    notify("Local workspace deleted. You have a fresh start.");
                  })
                  .catch(() =>
                    notify("Could not delete the local vault. Try again."),
                  )
              }
            >
              Delete local workspace
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
