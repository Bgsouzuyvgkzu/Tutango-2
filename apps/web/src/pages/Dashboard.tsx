import {
  ArrowDownRight,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Flame,
  Layers,
  Plus,
  Sparkles,
  Sun,
  Target,
} from "lucide-react";
import {
  buildDailyPlan,
  calculateStreak,
  getLesson,
  lessons,
  localDate,
  type ConceptId,
  type Page,
} from "@tutango/core";
import { useWorkspace } from "../lib/workspace";
import Kiro from "../components/Kiro";
import { ProgressRing } from "../components/ui";
export default function Dashboard({
  navigate,
  startLesson,
  openVault,
}: {
  navigate: (p: Page) => void;
  startLesson: (id: ConceptId) => void;
  openVault: () => void;
}) {
  const { data, update, vaultStatus } = useWorkspace();
  const today = localDate();
  const tasks = data.tasks.filter((t) => t.date === today);
  const suggestions = tasks.length ? tasks : buildDailyPlan(data);
  const done = tasks.filter((t) => t.done);
  const minutes = done.reduce((s, t) => s + t.minutes, 0);
  const due = data.cards.filter(
    (c) => Date.parse(c.dueAt) <= Date.now(),
  ).length;
  const upcoming = data.exams
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const mainLesson = [...lessons].sort(
    (a, b) =>
      Math.abs(a.grade - data.profile.grade) -
      Math.abs(b.grade - data.profile.grade),
  )[0];
  const date = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
  const greeting =
    new Date().getHours() < 12
      ? "Good morning"
      : new Date().getHours() < 17
        ? "Good afternoon"
        : "Good evening";
  return (
    <div className="dashboard page-enter">
      <div className="welcome-row">
        <div>
          <div className="greeting">
            <Sun size={17} />
            {greeting}
            {data.profile.name ? `, ${data.profile.name.split(" ")[0]}` : ""}
            <span className="greeting-wave">✳</span>
          </div>
          <h1>
            A little curiosity.
            <br className="small-break" /> A world of <span>possibility.</span>
          </h1>
          <p>Your next little breakthrough starts here.</p>
        </div>
        <span className="date-pill">
          <CalendarDays size={15} />
          {date}
        </span>
      </div>
      <div className="dashboard-columns">
        <div className="dashboard-primary">
          <section className="hero-card">
            <div className="hero-grid" />
            <div className="hero-copy">
              <span className="hero-badge">
                <span className="tiny-dot" />
                YOUR PERSONAL LEARNING COMPANION
              </span>
              <h2>
                Big questions.
                <br />
                Little <span>aha!</span> moments.
              </h2>
              <p>
                Think out loud. Take a different route.
                <br />
                Make it make sense, with Kiro by your side.
              </p>
              <button
                className="button hero-button"
                onClick={() => startLesson(mainLesson.id)}
              >
                Let’s learn something
                <ArrowRight size={17} />
              </button>
              <div className="hero-caption">
                <span className="small-stroke" />
                Your pace. Your questions. Your way.
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="hero-equation">
                x² + curiosity = <span>∞</span>
              </div>
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <span className="art-spark s1">✦</span>
              <span className="art-spark s2">✳</span>
              <span className="art-dot" />
              <Kiro size={232} />
              <div className="little-note">
                <span>💡</span>“Ohhh, I get it now!”
              </div>
              <svg className="hero-arrow" viewBox="0 0 100 80">
                <path
                  d="M8 8Q76 4 65 55M52 43l13 14 14-13"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </section>
          <div className="quick-stats">
            <button onClick={() => navigate("revision")}>
              <span className="stat-icon mint">
                <Layers size={19} />
              </span>
              <span>
                <strong>
                  {due} <small>cards ready</small>
                </strong>
                <span>A little refresh goes a long way</span>
              </span>
              <ChevronRight size={16} />
            </button>
            <button onClick={() => navigate("progress")}>
              <span className="stat-icon peach">
                <Flame size={19} />
              </span>
              <span>
                <strong>
                  {calculateStreak(data.evidence)}{" "}
                  <small>day learning streak</small>
                </strong>
                <span>
                  {data.evidence.length
                    ? "Keep your curiosity going"
                    : "Every journey starts with day one"}
                </span>
              </span>
              <ChevronRight size={16} />
            </button>
          </div>
          <section className="today-section">
            <div className="section-heading">
              <div>
                <h2>
                  A little plan for today{" "}
                  <span className="count-pill">{suggestions.length}</span>
                </h2>
                <p>Small, thoughtful steps. Room to breathe.</p>
              </div>
              <button
                className="text-button"
                onClick={() => navigate("planner")}
              >
                View planner
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="task-list">
              {suggestions.slice(0, 3).map((t, i) => (
                <div
                  className={`task-row ${t.done ? "is-done" : ""}`}
                  key={t.id}
                >
                  <button
                    className={`task-check ${t.done ? "checked" : ""}`}
                    aria-label={`${t.done ? "Unmark" : "Complete"} ${t.title}`}
                    onClick={() =>
                      update((w) => ({
                        ...w,
                        tasks: tasks.length
                          ? w.tasks.map((x) =>
                              x.id === t.id ? { ...x, done: !x.done } : x,
                            )
                          : [
                              ...w.tasks,
                              ...suggestions.map((x) =>
                                x.id === t.id ? { ...x, done: true } : x,
                              ),
                            ],
                      }))
                    }
                  >
                    {t.done ? <Check size={14} /> : <span>{i + 1}</span>}
                  </button>
                  <div
                    className={`task-type-icon ${t.conceptId ? getLesson(t.conceptId).color : "sand"}`}
                  >
                    {t.kind === "review" ? (
                      <Layers size={19} />
                    ) : (
                      <BookOpen size={19} />
                    )}
                  </div>
                  <button
                    className="task-copy"
                    onClick={() => t.conceptId && startLesson(t.conceptId)}
                  >
                    <strong>{t.title}</strong>
                    <span>
                      {t.conceptId
                        ? getLesson(t.conceptId).subject
                        : "Personal task"}
                      <i />{" "}
                      {t.kind === "learn"
                        ? "Guided lesson"
                        : t.kind === "review"
                          ? "Spaced revision"
                          : "Independent practice"}
                    </span>
                  </button>
                  <span className="task-time">
                    <Clock3 size={13} />
                    {t.minutes} min
                  </span>
                  <button
                    className="task-arrow"
                    aria-label={`Start ${t.title}`}
                    onClick={() => t.conceptId && startLesson(t.conceptId)}
                  >
                    <ArrowRight size={17} />
                  </button>
                </div>
              ))}
            </div>
          </section>
          <section className="explore-section">
            <div className="section-heading">
              <h2>Follow your curiosity</h2>
              <button className="text-button" onClick={() => navigate("learn")}>
                Explore all
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="mini-subjects">
              {lessons.map((l) => (
                <button
                  className="mini-subject-card"
                  key={l.id}
                  onClick={() => startLesson(l.id)}
                >
                  <div className="mini-subject-top">
                    <span className={`subject-icon ${l.color}`}>
                      {l.symbol}
                    </span>
                    <ArrowDownRight size={19} />
                  </div>
                  <small>CLASS {l.grade} · MATHEMATICS</small>
                  <h3>{l.title}</h3>
                  <div className="mini-card-footer">
                    <span>{l.minutes} min of discovery</span>
                    <span className="mini-dots">•••</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
        <aside className="dashboard-secondary">
          <section className="daily-goal card">
            <div className="card-heading">
              <h3>Your daily intention</h3>
              <Target size={17} />
            </div>
            <div className="daily-goal-body">
              <ProgressRing
                value={minutes / data.profile.dailyMinutes}
                size={100}
              >
                <strong>{minutes}</strong>
                <span>of {data.profile.dailyMinutes} min</span>
              </ProgressRing>
              <div>
                <strong>
                  {minutes ? "Look at you go." : "A moment for you."}
                </strong>
                <p>
                  {minutes
                    ? "Every little step counts."
                    : "Make a little space for your future self."}
                </p>
              </div>
            </div>
            <div className="goal-bottom">
              <span>
                {done.length} of {tasks.length || suggestions.length} steps
                complete
              </span>
              <button onClick={() => navigate("settings")}>
                Edit goal
                <ChevronRight size={12} />
              </button>
            </div>
          </section>
          <section className="kiro-note">
            <div className="kiro-note-heading">
              <div className="kiro-small">
                <Kiro size={46} />
              </div>
              <span>A NOTE FROM KIRO</span>
              <Sparkles size={15} />
            </div>
            <h3>
              “You don’t have to get
              <br />
              it on the first try.”
            </h3>
            <p>
              That’s what second tries, different examples, and a curious mind
              are for.
            </p>
            <span className="kiro-signature">
              We’ve got this. <span>♡</span>
            </span>
            <div className="note-flower" aria-hidden="true">
              ✳
            </div>
          </section>
          <section className="upcoming-card card">
            <div className="card-heading">
              <h3>On the horizon</h3>
              <CalendarDays size={17} />
            </div>
            {upcoming ? (
              <>
                <span className="exam-label">UPCOMING EXAM</span>
                <h4>{upcoming.title}</h4>
                <p>
                  {new Date(`${upcoming.date}T12:00:00`).toLocaleDateString(
                    "en-IN",
                    { day: "numeric", month: "long" },
                  )}{" "}
                  · {upcoming.subjects.join(", ")}
                </p>
                <button
                  className="button secondary full"
                  onClick={() => navigate("planner")}
                >
                  See my preparation
                  <ArrowRight size={15} />
                </button>
              </>
            ) : (
              <>
                <div className="calendar-illustration" aria-hidden="true">
                  <div />
                  <span>
                    <i />
                    <i />
                    <i />
                    <i />
                    <i className="marked" />
                    <i />
                  </span>
                </div>
                <h4>Something to work towards?</h4>
                <p>
                  Add an exam. We’ll help you make a little progress each day.
                </p>
                <button
                  className="button secondary full"
                  onClick={() => navigate("planner")}
                >
                  <Plus size={16} />
                  Add an upcoming exam
                </button>
              </>
            )}
          </section>
          <button
            className="privacy-note"
            onClick={() =>
              vaultStatus === "temporary" ? openVault() : navigate("settings")
            }
          >
            <span className="privacy-leaf">❧</span>
            <span>
              <strong>Your growth is personal.</strong>
              <small>
                {vaultStatus === "temporary"
                  ? "Create your encrypted learning vault."
                  : "Your local learning vault is encrypted."}
              </small>
            </span>
            <ChevronRight size={16} />
          </button>
        </aside>
      </div>
    </div>
  );
}
