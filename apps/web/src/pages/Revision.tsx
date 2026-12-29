import { useState } from "react";
import {
  ArrowRight,
  Check,
  Clock3,
  Layers,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  cardsForLesson,
  getLesson,
  id,
  lessons,
  reviewCard,
  observe,
  type ConceptId,
  type ReviewRating,
} from "@tutango/core";
import { useWorkspace } from "../lib/workspace";
import { EmptyState, SectionTitle } from "../components/ui";
import Kiro from "../components/Kiro";
export default function Revision({
  startLesson,
  taskId,
}: {
  startLesson: (id: ConceptId) => void;
  taskId?: string;
}) {
  const { data, update, notify } = useWorkspace();
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [active, setActive] = useState(false);
  const due = data.cards.filter((c) => Date.parse(c.dueAt) <= Date.now());
  const current = due[0];
  const reveal = () => {
    if (!current || revealed) return;
    update((w) =>
      observe(w, [
        {
          version: 1,
          id: id(),
          conceptId: current.conceptId,
          sessionId: "revision",
          occurredAt: new Date().toISOString(),
          provenance: {
            actor: "application",
            source: "flashcard-answer-reveal",
          },
          kind: "teaching",
          representation: "verbal",
          contentId: current.id,
          delivered: true,
        },
      ]),
    );
    setRevealed(true);
  };
  const rate = (rating: ReviewRating) => {
    if (!current) return;
    // The planner item is a bounded revisit action; one intentional rating completes that task.
    // Any remaining due cards stay available in Smart revision and do not imply mastery.
    const linkedTaskId =
      taskId ??
      data.tasks.find(
        (task) =>
          task.kind === "review" &&
          task.conceptId === current.conceptId &&
          !task.done,
      )?.id;
    const completesTask = Boolean(linkedTaskId);
    update((w) => ({
      ...w,
      tasks: completesTask
        ? w.tasks.map((task) =>
            task.id === linkedTaskId ? { ...task, done: true } : task,
          )
        : w.tasks,
      cards: w.cards.map((c) =>
        c.id === current.id ? reviewCard(c, rating) : c,
      ),
      evidence: [
        ...w.evidence,
        {
          id: id(),
          conceptId: current.conceptId,
          kind: "self-report",
          hints: 0,
          occurredAt: new Date().toISOString(),
        },
      ],
    }));
    setReviewed((n) => n + 1);
    setRevealed(false);
  };
  return (
    <div className="page-enter">
      <SectionTitle
        eyebrow="MAKE IT STICK"
        title="A little remembering goes a long way."
        description="Revisit ideas just as they need a refresh. Understanding deserves a second hello."
      />
      <div className="revision-overview">
        <div className="revision-hero">
          <div>
            <span className="eyebrow">YOUR MEMORY GARDEN</span>
            <h2>
              {due.length
                ? `${due.length} small connections to strengthen.`
                : data.cards.length
                  ? "A good moment to let it settle."
                  : "Plant an idea. Watch it grow."}
            </h2>
            <p>
              {due.length
                ? "Take your time. Try to recall the answer before turning the card."
                : data.cards.length
                  ? "Your next cards will appear when they’re due. There’s no need to rush ahead."
                  : "Explore a lesson and its key ideas will become cards you can return to."}
            </p>
            {due.length > 0 && (
              <button
                className="button primary"
                onClick={() => setActive(true)}
              >
                Begin a little refresh
                <ArrowRight size={16} />
              </button>
            )}
          </div>
          <div className="card-stack" aria-hidden="true">
            <div />
            <div />
            <div>
              <span>✦</span>
              <strong>little by little.</strong>
            </div>
          </div>
        </div>
        <div className="card revision-stats">
          <div>
            <Layers size={20} />
            <strong>{data.cards.length}</strong>
            <span>ideas in your collection</span>
          </div>
          <div>
            <Check size={20} />
            <strong>{reviewed}</strong>
            <span>cards reviewed this visit</span>
          </div>
        </div>
      </div>
      {active && current ? (
        <div className="review-session">
          <div className="review-session-top">
            <span>{getLesson(current.conceptId).title}</span>
            <span>{due.length} ready to review</span>
          </div>
          <button
            className={`flashcard ${revealed ? "is-revealed" : ""}`}
            onClick={reveal}
            aria-label={
              revealed ? "Answer revealed" : "Reveal flashcard answer"
            }
          >
            <span className="eyebrow">
              {revealed ? "THE CONNECTION" : "A MOMENT TO REMEMBER"}
            </span>
            <h2>{revealed ? current.back : current.front}</h2>
            {!revealed && (
              <span className="reveal-hint">
                Think first. Tap when you’re ready.
                <RotateCcw size={15} />
              </span>
            )}
          </button>
          {revealed && (
            <>
              <p className="rating-question">
                How did that feel? This is your recall rating, not a mastery
                score.
              </p>
              <div className="review-ratings">
                {(
                  [
                    {
                      rating: "again",
                      label: "Another look",
                      time: "10 minutes",
                    },
                    {
                      rating: "hard",
                      label: "A little tricky",
                      time: "Sooner",
                    },
                    {
                      rating: "good",
                      label: "It came back",
                      time: "A little later",
                    },
                    {
                      rating: "easy",
                      label: "Clear as day",
                      time: "Further ahead",
                    },
                  ] as const
                ).map((r) => (
                  <button
                    className={`rating-${r.rating}`}
                    key={r.rating}
                    onClick={() => rate(r.rating)}
                  >
                    <strong>{r.label}</strong>
                    <small>{r.time}</small>
                  </button>
                ))}
              </div>
            </>
          )}
          <button
            className="text-button"
            onClick={() => startLesson(current.conceptId)}
          >
            Reconnect with the lesson
            <ArrowRight size={15} />
          </button>
        </div>
      ) : active && reviewed > 0 ? (
        <div className="card review-celebration">
          <Kiro size={130} />
          <h2>A little stronger than before.</h2>
          <p>
            You’ve reviewed {reviewed} {reviewed === 1 ? "card" : "cards"} this
            visit. That’s enough for now.
          </p>
          <button className="button secondary" onClick={() => setActive(false)}>
            Back to my collection
            <ArrowRight size={16} />
          </button>
        </div>
      ) : null}
      <div className="section-heading spaced">
        <h2>Your collections</h2>
        <span className="muted">A rhythm that adapts to recall</span>
      </div>
      <div className="collection-grid">
        {lessons.map((l) => {
          const count = data.cards.filter((c) => c.conceptId === l.id).length;
          const ready = due.filter((c) => c.conceptId === l.id).length;
          return (
            <article className="card collection-card" key={l.id}>
              <span className={`subject-icon ${l.color}`}>{l.symbol}</span>
              <h3>{l.title}</h3>
              <p>
                {count
                  ? `${count} cards · ${ready} ready today`
                  : "A few ideas worth keeping close."}
              </p>
              <button
                className="text-button"
                onClick={() => {
                  if (!count) {
                    update((w) => ({
                      ...w,
                      cards: [...w.cards, ...cardsForLesson(l.id)],
                    }));
                    notify("Original lesson cards added to your collection.");
                  } else {
                    setActive(true);
                  }
                }}
              >
                {count ? "Open revision" : "Add lesson cards"}
                <ArrowRight size={15} />
              </button>
            </article>
          );
        })}
      </div>
      <p className="source-footnote">
        <Clock3 size={14} />
        Revision timing follows a versioned recall scheduler. Self-ratings never
        count as independent proof of understanding.
      </p>
    </div>
  );
}
