import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Eraser,
  Expand,
  Hand,
  Highlighter,
  Info,
  Layers,
  Mic,
  Minus,
  MousePointer2,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  cardsForLesson,
  checkAnswer,
  parseNumber,
  getLesson,
  id,
  buildDossier,
  chooseTeaching,
  observe,
  workspaceJournal,
  type Observation,
  type ConceptId,
  type Page,
  type Point,
  type Stroke,
} from "@tutango/core";
import { useWorkspace } from "../lib/workspace";
import { cloudStatus, supabase } from "../lib/auth";
import { Modal } from "../components/ui";
import Kiro from "../components/Kiro";
import Handwriting from "../components/Handwriting";

type Tool = "select" | "pen" | "highlighter" | "eraser";
export default function Studio({
  lessonId,
  navigate,
}: {
  lessonId: ConceptId;
  navigate: (p: Page) => void;
}) {
  const { data, update, notify } = useWorkspace();
  const lesson = getLesson(lessonId);
  const [sessionId] = useState(id);
  const journal = workspaceJournal(data);
  const teaching = chooseTeaching(buildDossier(journal, lessonId), journal, {
    sessionId,
    now: new Date(),
    mode: "learn",
    requestedClarification: false,
    currentRepresentation: "visual",
    studentDeclinedChecks: false,
  });
  const eventBase = () => ({
    version: 1 as const,
    id: id(),
    conceptId: lessonId,
    sessionId,
    occurredAt: new Date().toISOString(),
    provenance: { actor: "student" as const, source: "semantic-board-v1" },
  });
  const mark = (intent: "important" | "revisit" | "confused", text: string) => {
    update((w) =>
      observe(w, [
        {
          ...eventBase(),
          kind: "annotation",
          intent,
          target: beat.id,
          text: text.slice(0, 2000),
          confirmedByStudent: true,
        },
      ]),
    );
  };
  const [beatIndex, setBeatIndex] = useState(
    Math.min(data.boards[lessonId]?.beat ?? 0, lesson.beats.length - 1),
  );
  const beat = lesson.beats[beatIndex];
  const [playing, setPlaying] = useState(false);
  const [tool, setTool] = useState<Tool>("select");
  const [ink, setInk] = useState("#166e62");
  const [strokes, setStrokes] = useState<Stroke[]>(
    data.boards[lessonId]?.strokes ?? [],
  );
  const [draft, setDraft] = useState<Stroke | null>(null);
  const [zoom, setZoom] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<boolean | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  const [sources, setSources] = useState(false);
  const [liveInfo, setLiveInfo] = useState(false);
  const [grant, setGrant] = useState<string | null>(null);
  const [cloud, setCloud] = useState(false);
  const [asking, setAsking] = useState(false);
  const [cloudAnswer, setCloudAnswer] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [hasSubmitted, setSubmitted] = useState(false);
  const [localVoice, setLocalVoice] = useState<SpeechSynthesisVoice | null>(
    null,
  );
  const svg = useRef<SVGSVGElement>(null);
  const drawing = useRef<Stroke | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const nextTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abort = useRef<AbortController | null>(null);
  const granted = useRef<{ id: string; token: string } | null>(null);
  const persist = (next: Stroke[], index = beatIndex) =>
    update((w) => ({
      ...w,
      boards: { ...w.boards, [lessonId]: { strokes: next, beat: index } },
    }));
  useEffect(() => {
    void cloudStatus().then((s) => setCloud(Boolean(s?.ai)));
    const findVoice = () => {
      const voices = window.speechSynthesis?.getVoices() ?? [];
      setLocalVoice(
        voices.find(
          (v) => v.localService && v.lang.startsWith(data.profile.language),
        ) ?? null,
      );
    };
    findVoice();
    window.speechSynthesis?.addEventListener("voiceschanged", findVoice);
    return () =>
      window.speechSynthesis?.removeEventListener("voiceschanged", findVoice);
  }, [data.profile.language]);
  useEffect(() => {
    if (!playing) return;
    let active = true;
    const speech = beat.speech[data.profile.language];
    const finish = () => {
      if (!active) return;
      if (beat.question || beatIndex === lesson.beats.length - 1) {
        setPlaying(false);
        return;
      }
      nextTimer.current = setTimeout(
        () => setBeatIndex((i) => Math.min(i + 1, lesson.beats.length - 1)),
        700,
      );
    };
    if (data.profile.voiceEnabled && localVoice) {
      const u = new SpeechSynthesisUtterance(speech);
      u.voice = localVoice;
      u.rate =
        teaching.pace === "gentle"
          ? 0.82
          : teaching.pace === "brisk"
            ? 1.07
            : 0.93;
      u.onend = finish;
      u.onerror = () => {
        notify("Local narration paused. You can continue with captions.");
        setPlaying(false);
      };
      window.speechSynthesis.speak(u);
    } else
      nextTimer.current = setTimeout(
        finish,
        Math.max(5000, speech.split(" ").length * 380),
      );
    return () => {
      active = false;
      window.speechSynthesis?.cancel();
      if (nextTimer.current) clearTimeout(nextTimer.current);
    };
  }, [
    playing,
    beatIndex,
    data.profile.voiceEnabled,
    data.profile.language,
    localVoice,
  ]);
  useEffect(() => {
    setAnswer("");
    setFeedback(null);
    setHint(false);
    setSubmitted(false);
    setSelected(null);
    setAsked(null);
    setCloudAnswer(null);
    persist(strokes, beatIndex);
    const event: Observation = {
      ...eventBase(),
      id: `${sessionId}:${beat.id}:shown`,
      provenance: {
        actor: "application",
        source: "original-guided-lesson-v1",
        anchor: beat.id,
      },
      kind: "teaching",
      representation: beat.diagram ? "visual" : "worked-example",
      contentId: beat.id,
      delivered: true,
    };
    // StrictMode replays effects. Record each shown beat once per visit without inventing comprehension.
    update((w) =>
      workspaceJournal(w).observations.some((o) => o.id === event.id)
        ? w
        : observe(w, [event]),
    );
  }, [beatIndex]);
  useEffect(
    () => () => {
      window.speechSynthesis?.cancel();
      abort.current?.abort();
      const active = granted.current;
      if (active)
        void fetch(
          `${import.meta.env.VITE_API_BASE_URL ?? ""}/api/tutor/grants/${active.id}`,
          {
            method: "DELETE",
            keepalive: true,
            headers: { Authorization: `Bearer ${active.token}` },
          },
        ).catch(() => {});
    },
    [],
  );
  const pause = () => {
    setPlaying(false);
    window.speechSynthesis?.cancel();
    if (nextTimer.current) clearTimeout(nextTimer.current);
  };
  const changeBeat = (i: number) => {
    pause();
    setBeatIndex(Math.max(0, Math.min(i, lesson.beats.length - 1)));
  };
  const coords = (event: React.PointerEvent<SVGSVGElement>): Point => {
    const point = svg.current!.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const matrix = svg.current!.getScreenCTM();
    const p = matrix ? point.matrixTransform(matrix.inverse()) : point;
    return { x: p.x, y: p.y, pressure: event.pressure || 0.5 };
  };
  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (tool === "select") return;
    e.preventDefault();
    pause();
    if (tool === "eraser") {
      const p = coords(e);
      const hit = [...strokes]
        .reverse()
        .find((s) =>
          s.points.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 20),
        );
      if (hit) {
        const next = strokes.filter((s) => s.id !== hit.id);
        setStrokes(next);
        persist(next);
      }
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const s: Stroke = {
      id: id(),
      points: [coords(e)],
      color: tool === "highlighter" ? "#f4c956" : ink,
      width: tool === "highlighter" ? 20 : 3,
      tool,
    };
    drawing.current = s;
    setDraft(s);
  };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drawing.current) return;
    const next = {
      ...drawing.current,
      points: [...drawing.current.points, coords(e)],
    };
    drawing.current = next;
    setDraft(next);
  };
  const up = (e: React.PointerEvent<SVGSVGElement>) => {
    const s = drawing.current;
    if (s) {
      if (s.points.length === 1)
        s.points.push({ ...s.points[0], x: s.points[0].x + 0.1 });
      const next = [...strokes, s];
      setStrokes(next);
      persist(next);
    }
    drawing.current = null;
    setDraft(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const saveNote = (
    kind: "note" | "important" = "important",
    content?: string,
  ) => {
    const now = new Date().toISOString();
    update((w) => ({
      ...w,
      notes: [
        {
          id: id(),
          title: kind === "important" ? `Remember: ${beat.title}` : beat.title,
          body:
            content ??
            `${selected ?? beat.lines.join("\n")}\n\n${beat.speech[data.profile.language]}`,
          conceptId: lessonId,
          beatId: beat.id,
          createdAt: now,
          updatedAt: now,
          pinned: kind === "important",
          kind,
          sourceIds: ["tutango-math-derivations-v1"],
        },
        ...w.notes,
      ],
    }));
    notify("Saved to your notebook, with a link to this lesson.");
    if (kind === "important") mark("important", selected ?? beat.title);
    setSelected(null);
  };
  const revisit = () => {
    const card = {
      id: id(),
      conceptId: lessonId,
      front: `Explain: ${selected ?? beat.title}`,
      back: beat.speech[data.profile.language],
      dueAt: new Date(Date.now() + 86400000).toISOString(),
      intervalDays: 1,
      repetitions: 0,
      lapses: 0,
    };
    update((w) => ({ ...w, cards: [...w.cards, card] }));
    mark("revisit", selected ?? beat.title);
    notify("A little reminder is ready for tomorrow.");
    setSelected(null);
  };
  const explain = () => {
    pause();
    mark("confused", question.trim() || selected || beat.title);
    const explanations: Record<ConceptId, string> = {
      "quadratic-roots":
        "Think of the two brackets as two numbers being multiplied. If neither number is zero, their product cannot be zero. So (x − 2)(x − 3) = 0 means x − 2 = 0 OR x − 3 = 0. That is why the answers are +2 and +3, even though the brackets contain minus signs.",
      "linear-equations":
        "Imagine two bags and three loose counters balancing eleven counters. Remove three counters from each side: the two bags balance eight. Split those eight equally between the two bags: each bag holds four. That is x = 4.",
      "equivalent-fractions":
        "Take two identical rectangles. Shade half of each. Divide the second rectangle into four equal pieces: two pieces are shaded. The shaded area has not changed, even though 1/2 is now written as 2/4.",
    };
    setAsked(explanations[lessonId]);
    setSelected(null);
  };
  const submitPractice = () => {
    if (!beat.question || !answer.trim() || hasSubmitted) return;
    const correct = checkAnswer(answer, beat.question.answer);
    setFeedback(correct);
    setSubmitted(true);
    const now = new Date().toISOString();
    update((w) => ({
      ...w,
      evidence: [
        ...w.evidence,
        {
          id: id(),
          conceptId: lessonId,
          kind: "practice",
          correct: parseNumber(answer) === null ? undefined : correct,
          answer,
          hints: hint ? 1 : 0,
          occurredAt: now,
          questionId: beat.id,
          questionPrompt: beat.question!.prompt,
          sessionId,
          taskFamily: `${lessonId}-guided-substitution`,
          answerExposed: true,
        },
      ],
      notes: correct
        ? w.notes
        : [
            {
              id: id(),
              title: `A second look: ${beat.title}`,
              body: `Question: ${beat.question!.prompt}\nYour answer: ${answer}\n\n${beat.question!.explanation}`,
              conceptId: lessonId,
              beatId: beat.id,
              createdAt: now,
              updatedAt: now,
              pinned: false,
              kind: "mistake",
              sourceIds: ["tutango-math-derivations-v1"],
            },
            ...w.notes,
          ],
    }));
  };
  const finish = () => {
    update((w) => ({
      ...w,
      completedLessons: [...new Set([...w.completedLessons, lessonId])],
      evidence: [
        ...w.evidence,
        {
          id: id(),
          conceptId: lessonId,
          kind: "lesson",
          hints: 0,
          occurredAt: new Date().toISOString(),
        },
      ],
      cards: [
        ...w.cards,
        ...cardsForLesson(lessonId).filter(
          (c) => !w.cards.some((x) => x.id === c.id),
        ),
      ],
    }));
    notify("A little more understanding. Your revision cards are ready.");
    navigate("revision");
  };
  const ask = async () => {
    if (!question.trim()) return;
    pause();
    if (/understand|explain|why|how|समझ|क्यों/i.test(question) && !grant) {
      explain();
      setQuestion("");
      return;
    }
    if (!grant) {
      setLiveInfo(true);
      return;
    }
    setAsking(true);
    setCloudAnswer(null);
    try {
      const session = await supabase?.auth.getSession();
      const token = session?.data.session?.access_token;
      if (!token) throw new Error("Sign in before using connected AI.");
      abort.current = new AbortController();
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE_URL ?? ""}/api/tutor/answer`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          signal: abort.current.signal,
          body: JSON.stringify({
            grantId: grant,
            conceptId: lessonId,
            question,
            context: selected ?? beat.lines.join("\n"),
            language: data.profile.language,
          }),
        },
      );
      const result = await res.json();
      if (!res.ok) throw new Error(result.error ?? "Kiro could not answer.");
      setCloudAnswer(result.answer);
      setQuestion("");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Connection interrupted.");
    } finally {
      setAsking(false);
    }
  };
  const authorize = async () => {
    try {
      const session = await supabase?.auth.getSession();
      const token = session?.data.session?.access_token;
      if (!token)
        throw new Error(
          "Sign in with Google in Settings to authorize a cloud session.",
        );
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE_URL ?? ""}/api/tutor/grants`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            purpose: "tutoring",
            conceptId: lessonId,
            consent: true,
          }),
        },
      );
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      setGrant(result.id);
      granted.current = { id: result.id, token };
      setLiveInfo(false);
      notify(
        "Selected lesson context can now be sent to the configured AI processor.",
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not authorize.");
    }
  };
  const revoke = async () => {
    const old = grant;
    setGrant(null);
    granted.current = null;
    abort.current?.abort();
    const session = await supabase?.auth.getSession();
    if (old && session?.data.session?.access_token)
      await fetch(
        `${import.meta.env.VITE_API_BASE_URL ?? ""}/api/tutor/grants/${old}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${session.data.session.access_token}`,
          },
        },
      ).catch(() => {});
    notify("Cloud context sharing stopped on this device.");
  };
  return (
    <div className="studio page-enter">
      <div className="studio-header">
        <button
          className="icon-button"
          onClick={() => {
            pause();
            navigate("learn");
          }}
          aria-label="Back to lessons"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <span className="eyebrow">
            MATHEMATICS / {lesson.chapter.toUpperCase()}
          </span>
          <h1>{lesson.title}</h1>
        </div>
        <span className="guided-badge">
          <span className="tiny-dot" />
          Guided lesson
        </span>
        <button
          className="button secondary studio-save"
          onClick={() => saveNote("note")}
        >
          <BookMarked size={16} />
          Save a note
        </button>
      </div>
      <div className="studio-layout">
        <div className="board-column">
          <div className="board-container" ref={board}>
            <div className="board-topline">
              <span>
                THE THINKING SPACE<span className="board-label-dot">•</span>
                <span>Make a little mess. It’s how we learn.</span>
              </span>
              <button
                className="icon-button"
                title="Full screen"
                aria-label="Full screen board"
                onClick={() => {
                  if (document.fullscreenElement)
                    void document.exitFullscreen();
                  else
                    void board.current
                      ?.requestFullscreen()
                      .catch(() =>
                        notify("Full screen is unavailable in this browser."),
                      );
                }}
              >
                <Expand size={16} />
              </button>
            </div>
            <div className="board-viewport">
              <svg
                ref={svg}
                className={`board-svg tool-${tool}`}
                viewBox="0 0 900 490"
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={up}
                style={{ transform: `scale(${zoom})` }}
                aria-label={`Whiteboard: ${beat.title}. ${beat.lines.join(". ")}`}
              >
                <defs>
                  <pattern
                    id="board-dots"
                    width="24"
                    height="24"
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx="2" cy="2" r=".8" fill="var(--board-dot)" />
                  </pattern>
                </defs>
                <rect width="900" height="490" fill="url(#board-dots)" />
                <text
                  x="55"
                  y="53"
                  fill="var(--muted)"
                  fontSize="12"
                  letterSpacing="2"
                  fontFamily="DM Sans"
                >
                  LET’S THINK THIS THROUGH
                </text>
                <text
                  x="55"
                  y="94"
                  fill="var(--ink)"
                  fontSize="31"
                  fontFamily="Caveat"
                >
                  {beat.title}
                </text>
                <path
                  d="M56 108Q159 105 251 109"
                  stroke="#eebc60"
                  strokeWidth="4"
                  strokeLinecap="round"
                  fill="none"
                />
                {beat.lines.map((line, i) => (
                  <g
                    key={`${beat.id}-${i}`}
                    onClick={() => {
                      if (tool === "select") {
                        pause();
                        setSelected(line);
                      }
                    }}
                    className={tool === "select" ? "selectable-line" : ""}
                    tabIndex={tool === "select" ? 0 : undefined}
                    role="button"
                    aria-label={`Select ${line}`}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        pause();
                        setSelected(line);
                      }
                    }}
                  >
                    <rect
                      x="48"
                      y={135 + i * 70}
                      width={beat.diagram ? "470" : "800"}
                      height="57"
                      rx="8"
                      fill={selected === line ? "#73c5a528" : "transparent"}
                    />
                    <Handwriting
                      text={line}
                      x={64}
                      y={143 + i * 70}
                      size={line.length > 40 ? 25 : line.length > 27 ? 29 : 35}
                      color={
                        i === beat.lines.length - 1 && beatIndex > 1
                          ? "var(--green)"
                          : "var(--ink)"
                      }
                      animated={playing && !data.profile.reducedMotion}
                    />
                  </g>
                ))}
                {beat.diagram && (
                  <BoardDiagram
                    type={beat.diagram}
                    reveal={beatIndex >= 3}
                    balancedSolution={beatIndex >= 2}
                  />
                )}
                <g>
                  {[...strokes, ...(draft ? [draft] : [])].map((s) => (
                    <path
                      key={s.id}
                      d={s.points
                        .map(
                          (p, i) =>
                            `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`,
                        )
                        .join(" ")}
                      stroke={s.color}
                      strokeWidth={s.width}
                      opacity={s.tool === "highlighter" ? 0.35 : 1}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  ))}
                </g>
                {beat.emphasis && (
                  <text
                    x="57"
                    y="443"
                    fill="var(--green)"
                    fontSize="24"
                    fontFamily="Caveat"
                  >
                    ↳ {beat.emphasis}
                  </text>
                )}
              </svg>
            </div>
            <div className="board-toolbar">
              <div className="tool-group">
                {(
                  [
                    {
                      id: "select",
                      icon: MousePointer2,
                      label: "Select a board idea",
                    },
                    { id: "pen", icon: Pencil, label: "Draw with a pen" },
                    {
                      id: "highlighter",
                      icon: Highlighter,
                      label: "Highlight the board",
                    },
                    { id: "eraser", icon: Eraser, label: "Erase a stroke" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    className={`tool-button ${tool === t.id ? "active" : ""}`}
                    aria-label={t.label}
                    aria-pressed={tool === t.id}
                    onClick={() => setTool(t.id)}
                  >
                    <t.icon size={19} />
                  </button>
                ))}
                <span className="toolbar-divider" />
                {["#166e62", "#303e48", "#c57650"].map((c) => (
                  <button
                    className={`ink-swatch ${ink === c ? "selected" : ""}`}
                    style={{ background: c }}
                    aria-label={`Ink ${c}`}
                    key={c}
                    onClick={() => {
                      setInk(c);
                      setTool("pen");
                    }}
                  />
                ))}
              </div>
              <div className="tool-group">
                <button
                  className="tool-button"
                  aria-label="Undo last stroke"
                  disabled={!strokes.length}
                  onClick={() => {
                    const next = strokes.slice(0, -1);
                    setStrokes(next);
                    persist(next);
                  }}
                >
                  <Undo2 size={18} />
                </button>
                <span className="toolbar-divider" />
                <button
                  className="tool-button"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(0.75, z - 0.1))}
                >
                  <Minus size={16} />
                </button>
                <span className="zoom-label">{Math.round(zoom * 100)}%</span>
                <button
                  className="tool-button"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(1.5, z + 0.1))}
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
            {selected && (
              <div className="selection-popover">
                <span>“{selected}”</span>
                <button onClick={() => saveNote()}>
                  <StickyNote size={14} />
                  Remember
                </button>
                <button onClick={explain}>
                  <CircleHelp size={14} />
                  Explain
                </button>
                <button onClick={revisit}>
                  <Layers size={14} />
                  Revisit
                </button>
                <button
                  className="icon-button"
                  onClick={() => setSelected(null)}
                  aria-label="Dismiss selection"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>
          <div className="lesson-playback">
            <button
              className="play-main"
              aria-label={playing ? "Pause lesson" : "Play lesson"}
              onClick={() => (playing ? pause() : setPlaying(true))}
            >
              {playing ? <Pause size={20} /> : <Play size={20} />}
            </button>
            <div className="playback-copy">
              <strong>{beat.title}</strong>
              <div className="playback-progress">
                {lesson.beats.map((b, i) => (
                  <button
                    key={b.id}
                    aria-label={`Go to step ${i + 1}`}
                    className={i <= beatIndex ? "complete" : ""}
                    onClick={() => changeBeat(i)}
                  />
                ))}
              </div>
            </div>
            <span className="step-count">
              {beatIndex + 1} / {lesson.beats.length}
            </span>
            <button
              className="icon-button"
              aria-label="Previous step"
              disabled={beatIndex === 0}
              onClick={() => changeBeat(beatIndex - 1)}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              className="icon-button"
              aria-label="Next step"
              disabled={beatIndex === lesson.beats.length - 1}
              onClick={() => changeBeat(beatIndex + 1)}
            >
              <ChevronRight size={20} />
            </button>
            <button
              className="icon-button"
              aria-label={
                data.profile.voiceEnabled
                  ? "Mute local narration"
                  : "Enable local narration"
              }
              onClick={() => {
                if (!localVoice) {
                  notify(
                    "No on-device voice is available for this language. Captions remain available.",
                  );
                  return;
                }
                update((w) => ({
                  ...w,
                  profile: {
                    ...w.profile,
                    voiceEnabled: !w.profile.voiceEnabled,
                  },
                }));
              }}
            >
              {data.profile.voiceEnabled ? (
                <Volume2 size={18} />
              ) : (
                <VolumeX size={18} />
              )}
            </button>
          </div>
          <div className="caption-bar">
            <span className="caption-avatar">
              <Kiro size={37} />
            </span>
            <p>{beat.speech[data.profile.language]}</p>
          </div>
          <div className="studio-bottom">
            <button className="text-button" onClick={() => setSources(true)}>
              <ShieldCheck size={14} />
              Sources & working
            </button>
            <span>
              Original guided lesson ·{" "}
              {data.profile.voiceEnabled
                ? "on-device narration"
                : "captions on"}
            </span>
          </div>
        </div>
        <aside className="tutor-panel">
          <div className="tutor-panel-heading">
            <Kiro size={51} />
            <div>
              <h3>
                Kiro’s corner <Sparkles size={13} />
              </h3>
              <span>Your space to think out loud</span>
            </div>
          </div>
          <div className="tutor-panel-body">
            <div className="tutor-intro">
              <p>We’ll take this one idea at a time.</p>
              <p>
                You can pause, draw on the board, or select anything you’d like
                to explore.
              </p>
            </div>
            <details className="teaching-context">
              <summary>Your pace, your choice</summary>
              <label>
                Explanation pace
                <select
                  aria-label="Explanation pace"
                  value={teaching.pace}
                  onChange={(e) =>
                    update((w) =>
                      observe(w, [
                        {
                          ...eventBase(),
                          kind: "preference",
                          setting: "pace",
                          value: e.target.value,
                        },
                      ]),
                    )
                  }
                >
                  <option value="gentle">A little slower</option>
                  <option value="normal">Comfortable</option>
                  <option value="brisk">A little quicker</option>
                </select>
              </label>
              <p>{teaching.reasons[0]}</p>
              <small>
                Your choice takes priority. You can change it any time.
              </small>
            </details>
            <span className="eyebrow">OUR LITTLE ROADMAP</span>
            <ol className="lesson-roadmap">
              {lesson.beats.map((b, i) => (
                <li
                  key={b.id}
                  className={
                    i === beatIndex ? "current" : i < beatIndex ? "past" : ""
                  }
                >
                  <button onClick={() => changeBeat(i)}>
                    <span>{i < beatIndex ? <Check size={12} /> : i + 1}</span>
                    {b.title}
                  </button>
                </li>
              ))}
            </ol>
            {beat.question && (
              <div className="practice-check">
                <span className="eyebrow">A LITTLE CHECK-IN</span>
                <h4>{beat.question.prompt}</h4>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitPractice();
                  }}
                >
                  <input
                    aria-label="Your answer"
                    maxLength={1000}
                    placeholder="Your answer…"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    disabled={hasSubmitted}
                  />
                  <button
                    className="button primary"
                    disabled={!answer.trim() || hasSubmitted}
                  >
                    Check
                    <ArrowRight size={15} />
                  </button>
                </form>
                {feedback === null && (
                  <button className="text-button" onClick={() => setHint(true)}>
                    A little hint?
                  </button>
                )}
                {hint && (
                  <p className="hint-text">
                    Substitute the number into the original expression, then
                    work through one operation at a time.
                  </p>
                )}
                {feedback !== null && (
                  <div
                    className={`practice-feedback ${feedback ? "correct" : "retry"}`}
                  >
                    <strong>
                      {feedback
                        ? "That connects. Nicely done."
                        : "Let’s look at it together."}
                    </strong>
                    <p>{beat.question.explanation}</p>
                  </div>
                )}
              </div>
            )}
            {asked && (
              <div className="tutor-explanation">
                <span className="eyebrow">ANOTHER WAY TO SEE IT</span>
                <p>{asked}</p>
                <button
                  className="text-button"
                  onClick={() => saveNote("note", asked ?? undefined)}
                >
                  <BookMarked size={14} />
                  Keep this idea
                </button>
              </div>
            )}
            {cloudAnswer && (
              <div className="tutor-explanation">
                <span className="eyebrow">SOURCE-RESTRICTED AI RESPONSE</span>
                <p>{cloudAnswer}</p>
                <small>
                  Generated from the checked lesson context. AI can still make
                  mistakes.
                </small>
              </div>
            )}
            {beatIndex === lesson.beats.length - 1 && (
              <div className="lesson-finish">
                <Kiro size={83} />
                <h4>A little more connected.</h4>
                <p>Let’s give this idea a place in your memory.</p>
                <button className="button primary full" onClick={finish}>
                  Finish & create revision cards
                  <ArrowRight size={15} />
                </button>
              </div>
            )}
          </div>
          <div className="tutor-input-area">
            <div className="tutor-quick-actions">
              <button onClick={explain}>Explain differently</button>
              <button onClick={() => saveNote()}>Remember this</button>
            </div>
            <form
              className="tutor-input"
              onSubmit={(e) => {
                e.preventDefault();
                void ask();
              }}
            >
              <input
                aria-label="Ask Kiro about this lesson"
                maxLength={2500}
                placeholder={
                  grant
                    ? "Ask about this lesson…"
                    : "Try “explain this differently”…"
                }
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <button
                type="submit"
                aria-label="Send question"
                disabled={asking || !question.trim()}
              >
                <Send size={16} />
              </button>
            </form>
            <div className="tutor-input-caption">
              <button className="text-button" onClick={() => setLiveInfo(true)}>
                <Mic size={13} />
                {grant ? "Connected text AI" : "Live AI not connected"}
              </button>
              {grant && (
                <button className="text-button" onClick={() => void revoke()}>
                  Stop sharing
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
      {sources && (
        <Modal
          title="Where this lesson comes from"
          onClose={() => setSources(false)}
        >
          <div className="vault-form">
            <div className="round-icon mint">
              <ShieldCheck />
            </div>
            <p>
              These are original Tutango teaching examples. The arithmetic and
              generated answer keys are checked by automated tests. They have
              not yet received independent educational review.
            </p>
            {lesson.sources.map((s) => (
              <div className="source-item" key={s.id}>
                <strong>{s.title}</strong>
                <p>{s.publisher}</p>
                {s.verification === "official-reference" && (
                  <a href={s.url} target="_blank" rel="noreferrer">
                    Open the official reference catalogue ↗
                  </a>
                )}
              </div>
            ))}
            <small>
              The catalogue link identifies the official publisher; it is not a
              claim that a particular textbook passage was retrieved or
              licensed.
            </small>
          </div>
        </Modal>
      )}
      {liveInfo && (
        <Modal
          title="A clear boundary for your privacy"
          onClose={() => setLiveInfo(false)}
        >
          <div className="vault-form">
            <div className="round-icon mint">
              <Mic />
            </div>
            <p>
              {cloud
                ? "Connected AI can receive the question and selected context from this lesson for up to 30 minutes. Tutango’s session service and the configured OmniRoute processor can read that shared context. Your full vault key is never shared."
                : "This lesson works locally. Connected AI needs Supabase sign-in, a configured OmniRoute service, and approved data handling for students. Live voice additionally needs a validated audio bridge."}
            </p>
            <p>
              Local explanations and captions remain available. No cloud
              microphone session is running.
            </p>
            {cloud && (
              <button
                className="button primary full"
                onClick={() => void authorize()}
              >
                Allow this lesson’s text context
                <ArrowRight size={15} />
              </button>
            )}
            <button
              className="button secondary full"
              onClick={() => {
                setLiveInfo(false);
                explain();
              }}
            >
              Continue with the guided lesson
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function BoardDiagram({
  type,
  reveal,
  balancedSolution,
}: {
  type: "quadratic" | "balance" | "fractions";
  reveal: boolean;
  balancedSolution: boolean;
}) {
  if (type === "quadratic") {
    const points = Array.from({ length: 90 }, (_, i) => {
      const x = -0.1 + (i * 5.2) / 89;
      return `${540 + x * 60},${330 - (x * x - 5 * x + 6) * 19}`;
    }).join(" ");
    return (
      <g
        role="img"
        aria-label="Graph of y equals x squared minus 5x plus 6, crossing the x axis at 2 and 3"
      >
        <rect
          x="525"
          y="141"
          width="327"
          height="265"
          rx="15"
          fill="var(--diagram-bg)"
        />
        <path
          d="M540 330H837M540 390V158"
          stroke="var(--muted)"
          strokeWidth="1.2"
        />
        <path
          d="M831 326l7 4-7 4M536 165l4-7 4 7"
          fill="none"
          stroke="var(--muted)"
        />
        <polyline
          points={points}
          fill="none"
          stroke="var(--green)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <text
          x="830"
          y="354"
          fontSize="18"
          fontFamily="Caveat"
          fill="var(--muted)"
        >
          x
        </text>
        <text
          x="572"
          y="166"
          fontSize="18"
          fontFamily="Caveat"
          fill="var(--muted)"
        >
          y
        </text>
        {[2, 3].map((n) => (
          <g key={n}>
            <circle cx={540 + n * 60} cy="330" r="5" fill="#dfaa4f" />
            <text
              x={534 + n * 60}
              y="355"
              fontSize="20"
              fontFamily="Caveat"
              fill="var(--ink)"
            >
              {reveal ? n : "?"}
            </text>
          </g>
        ))}
        <text
          x="616"
          y="385"
          fontFamily="Caveat"
          fontSize="20"
          fill="var(--green)"
        >
          Where y becomes zero
        </text>
      </g>
    );
  }
  if (type === "balance")
    return (
      <g
        role="img"
        aria-label={
          balancedSolution
            ? "One unknown bag equals four counters"
            : "Two unknown bags and three counters balance eleven counters"
        }
      >
        <rect
          x="530"
          y="151"
          width="320"
          height="235"
          rx="15"
          fill="var(--diagram-bg)"
        />
        <path
          d="M690 228V349M643 351H737M569 225H810"
          stroke="var(--green)"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M597 228l-34 62h70Z M778 228l-34 62h70Z"
          stroke="var(--muted)"
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M558 291Q599 331 640 291M739 291Q779 331 820 291"
          fill="#a4d4bd"
          stroke="var(--green)"
          strokeWidth="2"
        />
        <text
          x="570"
          y="280"
          fontFamily="Caveat"
          fontSize="25"
          fill="var(--ink)"
        >
          {balancedSolution ? "x" : "2x + 3"}
        </text>
        <text
          x="766"
          y="280"
          fontFamily="Caveat"
          fontSize="25"
          fill="var(--ink)"
        >
          {balancedSolution ? "4" : "11"}
        </text>
        <text
          x="630"
          y="373"
          fontFamily="Caveat"
          fontSize="21"
          fill="var(--green)"
        >
          Keep it balanced.
        </text>
      </g>
    );
  return (
    <g
      role="img"
      aria-label="One of two parts shaded equals two of four parts shaded"
    >
      <rect
        x="530"
        y="144"
        width="320"
        height="240"
        rx="15"
        fill="var(--diagram-bg)"
      />
      {[2, 4].map((n, row) => (
        <g key={n}>
          {Array.from({ length: n }, (_, i) => (
            <rect
              key={i}
              x={562 + ((i * 60) / n) * 4}
              y={190 + row * 90}
              width={(60 / n) * 4}
              height="42"
              fill={i < n / 2 ? "#60b398" : "transparent"}
              stroke="var(--green)"
              strokeWidth="1.5"
            />
          ))}
          <text
            x="661"
            y={254 + row * 90}
            fontFamily="Caveat"
            fontSize="23"
            fill="var(--ink)"
          >
            {n === 2 ? "1/2" : "2/4"}
          </text>
        </g>
      ))}
    </g>
  );
}
