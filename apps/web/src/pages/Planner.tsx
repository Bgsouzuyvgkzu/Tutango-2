import { useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  buildDailyPlan,
  buildExamPreparationPlan,
  id,
  lessons,
  localDate,
  type ConceptId,
} from "@tutango/core";
import { useWorkspace } from "../lib/workspace";
import { EmptyState, Modal, SectionTitle } from "../components/ui";
const topicsMentionedIn = (text: string): ConceptId[] => {
  const normalized = text.toLowerCase();
  return lessons
    .filter((lesson) => normalized.includes(lesson.title.toLowerCase()))
    .map((lesson) => lesson.id);
};

export default function Planner({
  startLesson,
  startRevision,
  startPractice,
}: {
  startLesson: (id: ConceptId) => void;
  startRevision: (taskId?: string) => void;
  startPractice: (id: ConceptId, taskId?: string) => void;
}) {
  const { data, update, notify } = useWorkspace();
  const [date, setDate] = useState(localDate());
  const [modal, setModal] = useState<"task" | "exam" | null>(null);
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState(15);
  const [examDate, setExamDate] = useState("");
  const [concepts, setConcepts] = useState<ConceptId[]>([]);
  const [syllabus, setSyllabus] = useState("");
  const [removeExam, setRemoveExam] = useState<{ id: string; title: string } | null>(null);
  const [removeTask, setRemoveTask] = useState<{ id: string; title: string } | null>(null);
  const tasks = data.tasks.filter((t) => t.date === date);
  const total = tasks.reduce((s, t) => s + t.minutes, 0);
  const completed = tasks
    .filter((t) => t.done)
    .reduce((s, t) => s + t.minutes, 0);
  const open = (type: "task" | "exam") => {
    setTitle("");
    setConcepts([]);
    setSyllabus("");
    setModal(type);
  };
  const moveDate = (delta: number) => {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() + delta);
    setDate(localDate(d));
  };
  const plan = () => {
    const next = buildDailyPlan(data, date);
    update((w) => ({
      ...w,
      tasks: [...w.tasks.filter((t) => t.date !== date), ...next],
    }));
    notify(
      next.length
        ? "Your plan now fits your available time."
        : "Your available time is already allocated. Adjust tasks or your daily goal.",
    );
  };
  const submit = () => {
    if (modal === "task") {
      update((w) => ({
        ...w,
        tasks: [
          ...w.tasks,
          {
            id: id(),
            title: title.trim(),
            minutes,
            date,
            done: false,
            kind: "personal",
          },
        ],
      }));
      notify("A little intention, added.");
    } else {
      const now = new Date().toISOString();
      const exam = {
        id: id(),
        title: title.trim(),
        date: examDate,
        subjects: ["Mathematics"],
        conceptIds: concepts.length ? concepts : topicsMentionedIn(syllabus),
      };
      update((w) => {
        const preparation = buildExamPreparationPlan({ ...w, exams: [...w.exams, exam] }, exam);
        return {
          ...w,
          exams: [...w.exams, exam],
          tasks: [...w.tasks, ...preparation],
          notes: syllabus.trim()
            ? [
                {
                  id: id(),
                  title: `Syllabus: ${title.trim()}`,
                  body: syllabus.trim(),
                  kind: "note",
                  pinned: true,
                  createdAt: now,
                  updatedAt: now,
                  sourceIds: [],
                },
                ...w.notes,
              ]
            : w.notes,
        };
      });
      notify("Exam added. Preparation has been placed in your study plan.");
    }
    setModal(null);
  };
  return (
    <div className="page-enter">
      <SectionTitle
        eyebrow="A LITTLE STRUCTURE. A LOT OF SPACE."
        title="Make time for what matters."
        description="A plan that fits your day, with room for life to happen."
        action={
          <button className="button primary" onClick={() => open("task")}>
            <Plus size={17} />
            Add a task
          </button>
        }
      />
      <div className="planner-grid">
        <section className="card planner-main">
          <div className="planner-date">
            <div>
              <span className="eyebrow">
                {date === localDate() ? "TODAY’S INTENTION" : "YOUR STUDY DAY"}
              </span>
              <h2>
                {new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </h2>
            </div>
            <div className="button-row">
              <button
                className="icon-button"
                aria-label="Previous day"
                onClick={() => moveDate(-1)}
              >
                <ChevronLeft size={19} />
              </button>
              <input
                type="date"
                aria-label="Planner date"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
              />
              <button
                className="icon-button"
                aria-label="Next day"
                onClick={() => moveDate(1)}
              >
                <ChevronRight size={19} />
              </button>
            </div>
          </div>
          <div className="planner-budget">
            <div>
              <Clock3 size={17} />
              <strong>
                {completed} / {total} min
              </strong>
              <span>
                complete · daily budget {data.profile.dailyMinutes} min
              </span>
            </div>
            <div className="budget-track">
              <span
                style={{
                  width: `${Math.min(100, (completed / Math.max(total, 1)) * 100)}%`,
                }}
              />
            </div>
            {total > data.profile.dailyMinutes && (
              <p className="form-error">
                This day is {total - data.profile.dailyMinutes} minutes over
                your intended budget. Remove or shorten a task to leave
                breathing room.
              </p>
            )}
          </div>
          {tasks.length ? (
            <div className="planner-task-list">
              {tasks.map((t) => (
                <div
                  className={`planner-task ${t.done ? "is-done" : ""}`}
                  key={t.id}
                >
                  <button
                    className={`task-check ${t.done ? "checked" : ""}`}
                    aria-label={`${t.done ? "Unmark" : "Complete"} ${t.title}`}
                    onClick={() =>
                      update((w) => ({
                        ...w,
                        tasks: w.tasks.map((x) =>
                          x.id === t.id ? { ...x, done: !x.done } : x,
                        ),
                      }))
                    }
                  >
                    {t.done && <Check size={14} />}
                  </button>
                  <div>
                    <strong>{t.title}</strong>
                    <small>
                      {t.kind === "personal"
                        ? "Your intention"
                        : t.kind === "review"
                          ? "Spaced revision"
                          : "Guided learning"}{" "}
                      · {t.minutes} minutes
                    </small>
                  </div>
                  {t.conceptId && (
                    <button
                      className="icon-button"
                      aria-label={`Start ${t.title}`}
                      onClick={() =>
                        t.kind === "review"
                          ? startRevision(t.id)
                          : t.kind === "practice"
                            ? startPractice(t.conceptId!, t.id)
                            : startLesson(t.conceptId!)
                      }
                    >
                      <ArrowRight size={17} />
                    </button>
                  )}
                  <button
                    className="icon-button"
                    aria-label={`Remove ${t.title}`}
                    onClick={() => setRemoveTask({ id: t.id, title: t.title })}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<CalendarDays size={31} />}
              title="A little space for something good."
              description="Let’s build a manageable plan from your available time, upcoming exams, and ideas ready for revision."
            />
          )}
          <div className="planner-actions">
            <button className="button secondary" onClick={plan}>
              <Sparkles size={16} />
              {tasks.length ? "Fill available time" : "Build my daily plan"}
            </button>
            <button className="text-button" onClick={() => open("task")}>
              <Plus size={15} />
              Add my own task
            </button>
          </div>
        </section>
        <aside>
          <section className="card exam-calendar">
            <div className="card-heading">
              <h3>On the horizon</h3>
              <button
                className="icon-button"
                aria-label="Add an upcoming exam"
                onClick={() => open("exam")}
              >
                <Plus size={18} />
              </button>
            </div>
            {data.exams.length ? (
              [...data.exams]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((e) => (
                  <div className="exam-calendar-item" key={e.id}>
                    <div className="calendar-date">
                      <strong>
                        {new Date(`${e.date}T12:00:00`).getDate()}
                      </strong>
                      <small>
                        {new Date(`${e.date}T12:00:00`).toLocaleDateString(
                          "en",
                          { month: "short" },
                        )}
                      </small>
                    </div>
                    <div>
                      <strong>{e.title}</strong>
                      <small>{e.conceptIds.length} preparation topics</small>
                    </div>
                    <button
                      className="icon-button"
                      aria-label={`Remove exam ${e.title}`}
                      onClick={() => setRemoveExam({ id: e.id, title: e.title })}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
            ) : (
              <p className="muted roomy">
                Add a test or exam and turn a big deadline into small daily
                steps.
              </p>
            )}
            <button
              className="button secondary full"
              onClick={() => open("exam")}
            >
              <Plus size={15} />
              Add an upcoming exam
            </button>
          </section>
          <div className="planner-note">
            <span>✳</span>
            <h3>A plan is a helping hand.</h3>
            <p>
              Missed a day? Start from where you are. Your plan won’t punish you
              with double the work.
            </p>
          </div>
        </aside>
      </div>
      {removeTask && (
        <Modal
          title="Remove this study task?"
          onClose={() => setRemoveTask(null)}
        >
          <p className="modal-copy">
            “{removeTask.title}” will be removed from this day’s plan.
          </p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setRemoveTask(null)}
            >
              Keep task
            </button>
            <button
              className="button danger"
              onClick={() => {
                update((w) => ({
                  ...w,
                  tasks: w.tasks.filter((x) => x.id !== removeTask.id),
                }));
                setRemoveTask(null);
                notify("Study task removed from your plan.");
              }}
            >
              Delete task
            </button>
          </div>
        </Modal>
      )}
      {removeExam && (
        <Modal
          title="Remove this exam?"
          onClose={() => setRemoveExam(null)}
        >
          <p className="modal-copy">
            “{removeExam.title}” and its generated preparation tasks will be removed from your plan.
          </p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setRemoveExam(null)}
            >
              Keep exam
            </button>
            <button
              className="button danger"
              onClick={() => {
                update((w) => ({
                  ...w,
                  exams: w.exams.filter((x) => x.id !== removeExam.id),
                  tasks: w.tasks.filter(
                    (task) => !task.id.startsWith(`exam-prep:${removeExam.id}:`),
                  ),
                }));
                setRemoveExam(null);
                notify("Exam and its generated preparation tasks removed.");
              }}
            >
              Delete exam
            </button>
          </div>
        </Modal>
      )}
      {modal && (
        <Modal
          title={
            modal === "task"
              ? "One little thing to work on"
              : "Something to work towards"
          }
          onClose={() => setModal(null)}
        >
          <form
            className="vault-form"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <label>
              {modal === "task"
                ? "What would you like to do?"
                : "Exam or test name"}
              <input
                required
                autoFocus
                value={title}
                maxLength={140}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  modal === "task"
                    ? "Read a chapter, revisit an idea…"
                    : "Mathematics chapter test"
                }
              />
            </label>
            {modal === "task" ? (
              <label>
                Time, in minutes
                <input
                  type="number"
                  required
                  min={1}
                  max={180}
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                />
              </label>
            ) : (
              <>
                <label>
                  Date
                  <input
                    type="date"
                    required
                    min={localDate()}
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                  />
                </label>
                <fieldset>
                  <legend>Available preparation topics</legend>
                  {lessons.map((l) => (
                    <label key={l.id} className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={concepts.includes(l.id)}
                        onChange={(e) =>
                          setConcepts((x) =>
                            e.target.checked
                              ? [...x, l.id]
                              : x.filter((c) => c !== l.id),
                          )
                        }
                      />
                      {l.title}
                    </label>
                  ))}
                </fieldset>
                <label>
                  Syllabus notes
                  <textarea
                    rows={3}
                    value={syllabus}
                    maxLength={12000}
                    onChange={(e) => setSyllabus(e.target.value)}
                    placeholder="Paste the syllabus or your teacher’s instructions…"
                  />
                </label>
                <label className="file-import">
                  Import a text syllabus
                  <input
                    type="file"
                    accept=".txt"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 12000) {
                        notify("Use a text syllabus smaller than 12 KB.");
                        return;
                      }
                      setSyllabus(await f.text());
                    }}
                  />
                </label>
                <small>
                  Select the relevant topics above. Uploaded text is your
                  reference material, not an automatically verified curriculum
                  source.
                </small>
              </>
            )}
            <button
              className="button primary full"
              disabled={!title.trim() || (modal === "exam" && !examDate)}
            >
              Add {modal}
              <Check size={16} />
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
