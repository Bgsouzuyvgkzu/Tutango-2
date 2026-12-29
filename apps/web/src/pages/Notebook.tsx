import { useState } from "react";
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  Clock3,
  Download,
  Pencil,
  Pin,
  Plus,
  Search,
  StickyNote,
  Trash2,
  Upload,
  Sparkles,
} from "lucide-react";
import { getLesson, id, localDate, topicTarget, type ConceptId, type Note, type LiveTarget } from "@tutango/core";
import { useWorkspace } from "../lib/workspace";
import { downloadFile } from "../lib/storage";
import { EmptyState, Modal, SectionTitle } from "../components/ui";
export default function Notebook({
  startLesson,
  startTopic,
}: {
  startLesson: (id: ConceptId) => void;
  startTopic: (target: LiveTarget) => void;
}) {
  const { data, update, notify } = useWorkspace();
  const [tab, setTab] = useState("All notes");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Note | null>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [remove, setRemove] = useState<Note | null>(null);
  const notes = data.notes
    .filter(
      (n) =>
        (tab === "All notes" ||
          (tab === "Important" && n.pinned) ||
          (tab === "Mistake book" && n.kind === "mistake")) &&
        `${n.title} ${n.body}`.toLowerCase().includes(query.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.updatedAt.localeCompare(a.updatedAt),
    );
  const planMaterial = (note: Note) => {
    const date = localDate();
    update((w) => {
      if (w.tasks.some((task) => task.id === `material-review:${note.id}`)) return w;
      return {
        ...w,
        tasks: [...w.tasks, { id: `material-review:${note.id}`, title: `Review ${note.title}`, minutes: 15, date, done: false, kind: "personal" }],
      };
    });
    notify("A focused study task was added to today’s plan.");
  };
  const editor = (note?: Note) => {
    setEditing(note ?? null);
    setTitle(note?.title ?? "");
    setBody(note?.body ?? "");
    setOpen(true);
  };
  const save = () => {
    const now = new Date().toISOString();
    update((w) => ({
      ...w,
      notes: editing
        ? w.notes.map((n) =>
            n.id === editing.id
              ? { ...n, title: title.trim(), body: body.trim(), updatedAt: now }
              : n,
          )
        : [
            {
              id: id(),
              title: title.trim(),
              body: body.trim(),
              createdAt: now,
              updatedAt: now,
              pinned: false,
              kind: "note",
              sourceIds: [],
            },
            ...w.notes,
          ],
    }));
    setOpen(false);
    notify("An idea worth keeping. Note saved.");
  };
  const importMaterial = async (file: File) => {
    if (file.size > 12000) {
      notify("Use a study material smaller than 12 KB.");
      return;
    }
    const text = (await file.text()).trim();
    if (!text) {
      notify("That material is empty. Choose a text file with useful content.");
      return;
    }
    const now = new Date().toISOString();
    const name = file.name.replace(/\.[^.]+$/, "") || "Study material";
    update((w) => ({
      ...w,
      notes: [
        {
          id: id(),
          title: `Study material: ${name}`,
          body: text,
          createdAt: now,
          updatedAt: now,
          pinned: true,
          kind: "note",
          sourceIds: [`material:${file.name}`],
          liveTarget: topicTarget("Study material", name, w.profile.grade),
        },
        ...w.notes,
      ],
    }));
    notify("Study material saved in your notebook.");
  };
  return (
    <div className="page-enter">
      <SectionTitle
        eyebrow="YOUR IDEAS, CONNECTED"
        title="A notebook that grows with you."
        description="Little discoveries, helpful explanations, and the mistakes that taught you something."
        action={
          <div className="button-row">
            <label className="button secondary">
              <Upload size={16} />
              Import study material
              <input
                aria-label="Import study material"
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void importMaterial(file);
                  e.currentTarget.value = "";
                }}
                style={{ display: "none" }}
              />
            </label>
            <button className="button primary" onClick={() => editor()}>
              <Plus size={17} />
              New note
            </button>
          </div>
        }
      />
      <div className="library-controls">
        <div className="filter-tabs">
          {["All notes", "Important", "Mistake book"].map((t) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {t}
              {t === "Mistake book" && (
                <span>
                  {
                    data.notes.filter(
                      (n) => n.kind === "mistake" && !n.resolved,
                    ).length
                  }
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="input-search">
          <Search size={16} />
          <input
            aria-label="Search notes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find an idea…"
          />
        </div>
      </div>
      {notes.length ? (
        <div className="notes-grid">
          {notes.map((n) => (
            <article
              key={n.id}
              className={`note-card ${n.kind === "mistake" ? "mistake-note" : ""}`}
            >
              <div className="note-card-top">
                <span
                  className={`note-type ${n.kind === "mistake" ? "peach" : n.pinned ? "sand" : "mint"}`}
                >
                  {n.kind === "mistake" ? (
                    <BookMarked size={15} />
                  ) : (
                    <StickyNote size={15} />
                  )}{" "}
                  {n.kind === "mistake"
                    ? "A learning moment"
                    : n.pinned
                      ? "Worth remembering"
                      : "A little thought"}
                </span>
                <button
                  className={`icon-button ${n.pinned ? "is-pinned" : ""}`}
                  aria-label={n.pinned ? "Unpin note" : "Pin note"}
                  onClick={() =>
                    update((w) => ({
                      ...w,
                      notes: w.notes.map((x) =>
                        x.id === n.id ? { ...x, pinned: !x.pinned } : x,
                      ),
                    }))
                  }
                >
                  <Pin size={16} />
                </button>
              </div>
              <button className="note-open" onClick={() => editor(n)}>
                <h3>{n.title}</h3>
                <p>{n.body}</p>
              </button>
              {n.kind === "mistake" && (
                <button
                  className={`resolved-button ${n.resolved ? "resolved" : ""}`}
                  onClick={() =>
                    update((w) => ({
                      ...w,
                      notes: w.notes.map((x) =>
                        x.id === n.id ? { ...x, resolved: !x.resolved } : x,
                      ),
                    }))
                  }
                >
                  <Check size={13} />
                  {n.resolved
                    ? "Reviewed — keep practicing"
                    : "Mark as reviewed"}
                </button>
              )}
              <div className="note-card-footer">
                <span>
                  {new Date(n.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                  })}
                </span>
                <div>
                  {(n.conceptId || n.liveTarget) && (
                    <button
                      aria-label="Revisit the linked lesson"
                      className="icon-button"
                      onClick={() => n.liveTarget ? startTopic(n.liveTarget) : startLesson(n.conceptId!)}
                    >
                      <BookOpen size={15} />
                    </button>
                  )}
                  {n.sourceIds.some((source) => source.startsWith("material:")) && (
                    <>
                      <button
                        aria-label={`Learn ${n.title} with Kiro`}
                        className="icon-button"
                        onClick={() =>
                          startTopic(
                            n.liveTarget ??
                              topicTarget("Study material", n.title, data.profile.grade),
                          )
                        }
                      >
                        <Sparkles size={14} />
                      </button>
                      <button
                        aria-label={`Plan ${n.title}`}
                        className="icon-button"
                        onClick={() => planMaterial(n)}
                      >
                        <Clock3 size={14} />
                      </button>
                    </>
                  )}
                  <button
                    aria-label="Edit note"
                    className="icon-button"
                    onClick={() => editor(n)}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    aria-label="Delete note"
                    className="icon-button"
                    onClick={() => setRemove(n)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={<BookOpen size={32} />}
            title={
              tab === "Mistake book"
                ? "Every mistake has a lesson in it."
                : "Your next discovery belongs here."
            }
            description={
              tab === "Mistake book"
                ? "Practice attempts that need another look will appear here with the original question and checked working."
                : "Write your own note, or select an idea on Kiro’s board to save it with its context."
            }
            action="Capture a thought"
            onAction={() => editor()}
          />
        </div>
      )}
      {data.notes.length > 0 && (
        <button
          className="text-button spaced"
          onClick={() =>
            downloadFile(
              data.notes
                .map((n) => `# ${n.title}\n\n${n.body}\n`)
                .join("\n---\n\n"),
              "tutango-readable-notes.md",
              "text/markdown",
            )
          }
        >
          <Download size={15} />
          Export readable notes (unencrypted)
        </button>
      )}
      {open && (
        <Modal
          title={
            editing ? "Give this idea a little room" : "A thought worth keeping"
          }
          onClose={() => setOpen(false)}
          wide
        >
          <form
            className="note-editor"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <label>
              Title
              <input
                autoFocus
                value={title}
                maxLength={140}
                required
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What clicked for you?"
              />
            </label>
            <label>
              Your note
              <textarea
                required
                rows={9}
                value={body}
                maxLength={12000}
                onChange={(e) => setBody(e.target.value)}
                placeholder="In my own words…"
              />
            </label>
            {editing?.conceptId && (
              <div className="note-link">
                <BookOpen size={15} />
                {getLesson(editing.conceptId).title} · Linked lesson
              </div>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button
                className="button primary"
                disabled={!title.trim() || !body.trim()}
              >
                Save note
                <Check size={16} />
              </button>
            </div>
          </form>
        </Modal>
      )}
      {remove && (
        <Modal title="Let this note go?" onClose={() => setRemove(null)}>
          <p className="modal-copy">
            “{remove.title}” will be removed from this workspace. Existing
            exported backups will still contain it.
          </p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setRemove(null)}
            >
              Keep note
            </button>
            <button
              className="button danger"
              onClick={() => {
                update((w) => ({
                  ...w,
                  notes: w.notes.filter((n) => n.id !== remove.id),
                  tasks: w.tasks.filter(
                    (task) => task.id !== `material-review:${remove.id}`,
                  ),
                }));
                setRemove(null);
                notify(
                  remove.sourceIds.some((source) => source.startsWith("material:"))
                    ? "Material and its linked study task removed."
                    : "Note removed.",
                );
              }}
            >
              Delete note
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
