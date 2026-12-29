import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronRight,
  Command,
  Flame,
  House,
  Layers,
  LockKeyhole,
  Menu,
  Moon,
  PanelTop,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  X,
  ClipboardCheck,
  LogIn,
} from "lucide-react";
import {
  calculateStreak,
  getLesson,
  lessons,
  type ConceptId,
  type Page,
  lessonTarget, topicTarget, type LiveTarget,
} from "@tutango/core";
import { WorkspaceProvider, useWorkspace } from "./lib/workspace";
import { signIn } from "./lib/auth";
import { Modal } from "./components/ui";
import VaultDialog from "./components/VaultDialog";
import CloudVault from "./components/CloudVault";
import Kiro from "./components/Kiro";
import Dashboard from "./pages/Dashboard";
import Learn from "./pages/Learn";
import Studio from "./pages/LiveStudio";
import Notebook from "./pages/Notebook";
import Revision from "./pages/Revision";
import Progress from "./pages/Progress";
import Planner from "./pages/Planner";
import Exams from "./pages/Exams";
import Groups from "./pages/Groups";
import SettingsPage from "./pages/Settings";
import { readLessonRoute, lessonHash } from './lib/lesson-route';

const nav: { id: Page; label: string; icon: typeof House }[] = [
  { id: "today", label: "My space", icon: House },
  { id: "learn", label: "Explore & learn", icon: BookOpen },
  { id: "studio", label: "Learn with Kiro", icon: PanelTop },
  { id: "revision", label: "Smart revision", icon: Layers },
  { id: "notebook", label: "My notebook", icon: BookOpen },
  { id: "progress", label: "My learning journey", icon: ChartNoAxesCombined },
  { id: "planner", label: "Study planner", icon: CalendarDays },
  { id: "exams", label: "Practice & exams", icon: ClipboardCheck },
  { id: "groups", label: "Study circles", icon: Users },
];
export default function App() {
  return (
    <WorkspaceProvider>
      <AppShell />
    </WorkspaceProvider>
  );
}
function AppShell() {
  const store = useWorkspace();
  const { data, update, notify } = store;
  const [page, setPage] = useState<Page>(() => readLessonRoute(location.hash) ? 'studio' : location.hash === '#/learn' ? 'learn' : 'today');
  const [lesson, setLesson] = useState<ConceptId>("quadratic-roots");
  const [practiceLaunch, setPracticeLaunch] = useState<{ conceptId: ConceptId; taskId?: string; key: number } | null>(null);
  const [revisionTaskId, setRevisionTaskId] = useState<string | null>(null);
  const [liveTarget, setLiveTarget] = useState<LiveTarget | null>(() => readLessonRoute(location.hash));
  const [vault, setVault] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const [mobile, setMobile] = useState(false);
  const [signInOpen, setSignIn] = useState(false);
  const [signError, setSignError] = useState("");
  const [notifications, setNotifications] = useState(false);
  useEffect(() => {
    if (store.vaultStatus === "locked") {
      setSearch(false);
      setQuery("");
      setNotifications(false);
    }
  }, [store.vaultStatus]);
  const navigate = (p: Page) => {
    if (p === 'studio') {
      const target = liveTarget ?? lessonTarget(lesson, data.profile.grade);
      history.pushState(null,'',lessonHash(target));
      setLiveTarget(target);
    } else if (location.hash.startsWith('#/lesson') || location.hash === '#/learn') history.pushState(null,'',p === 'learn' ? '#/learn' : location.pathname+location.search);
    if (p === "revision") setRevisionTaskId(null);
    setPage(p);
    setMobile(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const startLesson = (id: ConceptId) => {
    setLesson(id);
    startTopic(lessonTarget(id, data.profile.grade));
  };
  const startTopic = (target: LiveTarget) => { setLiveTarget(target); setPage('studio'); setMobile(false); history.pushState(null,'',lessonHash(target)); window.scrollTo({top:0,behavior:'instant'}); };
  const startPractice = (conceptId: ConceptId, taskId?: string) => { setPracticeLaunch({ conceptId, taskId, key: Date.now() }); navigate('exams'); };
  const openRevision = (taskId?: string) => { setRevisionTaskId(taskId ?? null); setPage('revision'); setMobile(false); window.scrollTo({ top: 0, behavior: 'instant' }); };
  useEffect(() => {
    const restore = () => { const target = readLessonRoute(location.hash,data.profile.grade); setLiveTarget(target); setPage(target ? 'studio' : location.hash === '#/learn' ? 'learn' : 'today'); };
    window.addEventListener('popstate',restore);window.addEventListener('hashchange',restore);
    return () => {window.removeEventListener('popstate',restore);window.removeEventListener('hashchange',restore);};
  }, [data.profile.grade]);
  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.theme =
        data.profile.theme === "system"
          ? matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light"
          : data.profile.theme;
    };
    apply();
    document.documentElement.dataset.presentation = data.profile.presentation;
    document.documentElement.dataset.reducedMotion = String(
      data.profile.reducedMotion,
    );
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [
    data.profile.theme,
    data.profile.presentation,
    data.profile.reducedMotion,
  ]);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearch((s) => !s);
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
  const filteredLessons = lessons.filter((l) =>
    `${l.title} ${l.subject} ${l.subtitle}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <div
      className={`app-shell ${page === "studio" ? "studio-shell" : ""}`}
      data-vault-status={store.vaultStatus}
    >
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {mobile && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <button
          className="brand"
          onClick={() => navigate("today")}
          aria-label="Tutango home"
        >
          <span className="brand-mark">
            <span />t<span className="brand-dot" />
          </span>
          <span>
            tutango<span className="brand-period">.</span>
          </span>
        </button>
        <div className="workspace-label">
          <span className="tiny-dot" /> YOUR LEARNING SPACE
        </div>
        <nav aria-label="Main navigation">
          {nav.map((item, i) => (
            <div key={item.id}>
              {i === 3 && <span className="nav-section">YOUR TOOLKIT</span>}
              {i === 8 && <span className="nav-section">BETTER TOGETHER</span>}
              <button
                className={`nav-item ${page === item.id ? "active" : ""}`}
                aria-current={page === item.id ? "page" : undefined}
                onClick={() => navigate(item.id)}
              >
                <item.icon size={19} strokeWidth={1.7} />
                <span>{item.label}</span>
                {item.id === "studio" && (
                  <span className="nav-spark">
                    <Sparkles size={13} />
                  </span>
                )}
                {item.id === "revision" &&
                  data.cards.filter((c) => Date.parse(c.dueAt) <= Date.now())
                    .length > 0 && (
                    <span className="nav-count">
                      {
                        data.cards.filter(
                          (c) => Date.parse(c.dueAt) <= Date.now(),
                        ).length
                      }
                    </span>
                  )}
              </button>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <span className="tip-star">✦</span>
            <p>
              A little progress,
              <br />
              <strong>every single day.</strong>
            </p>
            <div className="tip-dots">
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
          </div>
          <button
            className={`nav-item ${page === "settings" ? "active" : ""}`}
            onClick={() => navigate("settings")}
          >
            <Settings size={18} />
            <span>Settings & privacy</span>
          </button>
          <button className="profile-card" onClick={() => navigate("settings")}>
            <span className="avatar">
              {data.profile.name ? data.profile.name[0].toUpperCase() : "Y"}
            </span>
            <span>
              <strong>{data.profile.name || "Your personal space"}</strong>
              <small>Class {data.profile.grade} · CBSE</small>
            </span>
            <ChevronRight size={16} />
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-button mobile-menu"
              onClick={() => setMobile(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>
            <span>My workspace</span>
            <ChevronRight size={13} />
            <strong>
              {page === "settings"
                ? "Settings"
                : nav.find((n) => n.id === page)?.label}
            </strong>
          </div>
          <div className="topbar-actions">
            <button
              className="search-trigger"
              onClick={() => setSearch(true)}
              aria-label="Search your workspace"
            >
              <Search size={16} />
              <span>Find anything</span>
              <kbd>
                <Command size={10} /> K
              </kbd>
            </button>
            <label className="class-select">
              <span>Class</span>
              <select
                aria-label="Your class"
                value={data.profile.grade}
                onChange={(e) =>
                  update((w) => ({
                    ...w,
                    profile: { ...w.profile, grade: Number(e.target.value) },
                  }))
                }
              >
                {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <ChevronDown size={13} />
            </label>
            <div className="topbar-divider" />
            <button
              className="icon-button theme-toggle"
              aria-label="Toggle dark mode"
              onClick={() =>
                update((w) => ({
                  ...w,
                  profile: {
                    ...w.profile,
                    theme:
                      document.documentElement.dataset.theme === "dark"
                        ? "light"
                        : "dark",
                  },
                }))
              }
            >
              {document.documentElement.dataset.theme === "dark" ? (
                <Sun size={18} />
              ) : (
                <Moon size={18} />
              )}
            </button>
            <button
              className="icon-button notification-button"
              aria-label="Notifications"
              onClick={() => setNotifications(true)}
            >
              <Bell size={19} />
            </button>
            <button
              className="avatar avatar-small"
              aria-label="Account settings"
              onClick={() => navigate("settings")}
            >
              {data.profile.name ? data.profile.name[0].toUpperCase() : "Y"}
            </button>
          </div>
        </header>
        {store.saveError && (
          <div className="save-warning" role="alert">
            {store.saveError}
          </div>
        )}
        <main
          id="main"
          className={`main-content ${page === "studio" ? "board-main" : ""}`}
        >
          {store.vaultStatus === "loading" ? (
            <div className="loading-state">
              <Kiro size={100} />
              <p>Making room for a little curiosity…</p>
            </div>
          ) : store.vaultStatus === "locked" ? (
            <div className="locked-state">
              <Kiro size={200} mood="resting" />
              <span className="eyebrow">YOUR PRIVATE LEARNING SPACE</span>
              <h1>Right where you left off.</h1>
              <p>
                Unlock your encrypted workspace to return to your notes,
                <br />
                your discoveries, and your next little breakthrough.
              </p>
              <button className="button primary" onClick={() => setVault(true)}>
                <LockKeyhole size={18} />
                Unlock my workspace
              </button>
              <CloudVault openVault={() => setVault(true)} />
            </div>
          ) : (
            <>
              {page === "today" && (
                <Dashboard
                  navigate={navigate}
                  startLesson={startLesson}
                  openVault={() => setVault(true)}
                />
              )}
              {page === "learn" && <Learn startLesson={startLesson} startTopic={startTopic} />}
              {page === "studio" && (
                <Studio key={liveTarget?.id ?? lesson} target={liveTarget ?? lessonTarget(lesson, data.profile.grade)} navigate={navigate} />
              )}
              {page === "revision" && <Revision startLesson={startLesson} taskId={revisionTaskId ?? undefined} />}
              {page === "notebook" && <Notebook startLesson={startLesson} startTopic={startTopic} />}
              {page === "progress" && <Progress startLesson={startLesson} />}
              {page === "planner" && <Planner startLesson={startLesson} startRevision={openRevision} startPractice={startPractice} />}
              {page === "exams" && <Exams initialConcept={practiceLaunch?.conceptId} taskId={practiceLaunch?.taskId} launchKey={practiceLaunch?.key} openRevision={() => openRevision()} />}
              {page === "groups" && <Groups />}
              {page === "settings" && (
                <SettingsPage
                  openVault={() => setVault(true)}
                  openSignIn={() => setSignIn(true)}
                />
              )}
            </>
          )}
        </main>
        {page !== "studio" && (
          <footer className="app-footer">
            <span>
              <span className="tiny-dot" />
              Made for your kind of learning.
            </span>
            <button
              onClick={() =>
                store.vaultStatus === "temporary"
                  ? setVault(true)
                  : navigate("settings")
              }
            >
              {store.vaultStatus === "unlocked" ? (
                <>
                  <ShieldCheck size={13} />
                  Encrypted on this device
                </>
              ) : store.vaultStatus === "locked" ? (
                <>
                  <LockKeyhole size={13} />
                  Workspace locked
                </>
              ) : (
                <>
                  <LockKeyhole size={13} />
                  Session-only preview · save privately
                </>
              )}
            </button>
          </footer>
        )}
      </div>
      {vault && <VaultDialog onClose={() => setVault(false)} />}
      {search && (
        <Modal
          title="A little help finding things"
          onClose={() => {
            setSearch(false);
            setQuery("");
          }}
        >
          <div className="search-box">
            <Search size={20} />
            <input
              autoFocus
              placeholder="Search lessons, notes, or your toolkit…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="search-results">
            <span className="eyebrow">LESSONS</span>
            {filteredLessons.map((l) => (
              <button
                key={l.id}
                onClick={() => {
                  startLesson(l.id);
                  setSearch(false);
                }}
              >
                <span className={`subject-icon ${l.color}`}>{l.symbol}</span>
                <span>
                  <strong>{l.title}</strong>
                  <small>
                    Class {l.grade} · {l.chapter}
                  </small>
                </span>
                <ArrowRight size={17} />
              </button>
            ))}
            <span className="eyebrow">YOUR TOOLKIT</span>
            {nav
              .filter((n) =>
                n.label.toLowerCase().includes(query.toLowerCase()),
              )
              .slice(0, 4)
              .map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    navigate(n.id);
                    setSearch(false);
                  }}
                >
                  <n.icon size={19} />
                  <strong>{n.label}</strong>
                  <ArrowRight size={17} />
                </button>
              ))}
            {data.notes
              .filter((n) =>
                `${n.title} ${n.body}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .slice(0, 4)
              .map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    navigate("notebook");
                    setSearch(false);
                  }}
                >
                  <BookOpen size={18} />
                  <strong>{n.title}</strong>
                </button>
              ))}
          </div>
        </Modal>
      )}
      {notifications && (
        <Modal
          title="Your gentle reminders"
          onClose={() => setNotifications(false)}
        >
          <div className="notification-list">
            <div className="round-icon sand">
              <Bell size={24} />
            </div>
            <h3>No noise. Just what helps.</h3>
            <p>
              {data.cards.filter((c) => Date.parse(c.dueAt) <= Date.now())
                .length
                ? `${data.cards.filter((c) => Date.parse(c.dueAt) <= Date.now()).length} flashcards are ready for a little refresh.`
                : "You’re all caught up. Revision reminders will appear as you learn."}
            </p>
            <button
              className="button secondary"
              onClick={() => {
                navigate("revision");
                setNotifications(false);
              }}
            >
              Go to revision
              <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
      {signInOpen && (
        <Modal
          title="Bring your learning with you"
          onClose={() => setSignIn(false)}
        >
          <div className="vault-form">
            <Kiro size={110} />
            <p>
              Connect your account with Google. Your vault remains encrypted,
              and a new device still needs your recovery key or passphrase.
            </p>
            {signError && (
              <p className="form-error" role="alert">
                {signError}
              </p>
            )}
            <button
              className="button primary full"
              onClick={() =>
                void signIn().catch((e) => setSignError(e.message))
              }
            >
              <LogIn size={17} />
              Continue with Google
            </button>
            <small>
              Cloud authentication requires a configured Supabase project. Local
              encrypted study works without an account.
            </small>
          </div>
        </Modal>
      )}
      {store.toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {store.toast}
        </div>
      )}
    </div>
  );
}
