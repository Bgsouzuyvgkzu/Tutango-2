import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardCheck,
  Clock3,
  FileCheck2,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  checkAnswer,
  generateQuestions,
  getLesson,
  id,
  lessons,
  parseNumber,
  observe,
  upsertPracticeMistakeCards,
  type ConceptId,
  type PracticeQuestion,
} from "@tutango/core";
import { useWorkspace } from "../lib/workspace";
import { Modal, SectionTitle } from "../components/ui";
import Kiro from "../components/Kiro";
export default function Exams({
  openRevision,
  initialConcept,
  taskId,
  launchKey,
}: {
  openRevision: () => void;
  initialConcept?: ConceptId;
  taskId?: string;
  launchKey?: number;
}) {
  const { data, update, notify } = useWorkspace();
  const [concept, setConcept] = useState<ConceptId>("quadratic-roots");
  const [count, setCount] = useState(5);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [upload, setUpload] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [sessionId, setSessionId] = useState(id);
  const shownReview = useRef<PracticeQuestion[] | null>(null);
  useEffect(() => {
    if (initialConcept) {
      setConcept(initialConcept);
      setQuestions([]);
      setAnswers({});
      setSubmitted(false);
    }
  }, [initialConcept, launchKey]);
  useEffect(() => {
    if (!submitted) {
      shownReview.current = null;
      return;
    }
    if (shownReview.current === questions || !questions.length) return;
    shownReview.current = questions;
    update((w) =>
      observe(w, [
        {
          version: 1,
          id: id(),
          conceptId: questions[0].conceptId,
          sessionId,
          occurredAt: new Date().toISOString(),
          provenance: {
            actor: "application",
            source: "practice-solution-review",
          },
          kind: "teaching",
          representation: "worked-example",
          contentId: questions[0].id,
          delivered: true,
        },
      ]),
    );
  }, [submitted, questions]);
  const score = questions.reduce(
    (s, q) => s + (checkAnswer(answers[q.id] ?? "", q.answer) ? q.marks : 0),
    0,
  );
  const max = questions.reduce((s, q) => s + q.marks, 0);
  const start = () => {
    setSessionId(id());
    setQuestions(
      generateQuestions(
        concept,
        count,
        crypto.getRandomValues(new Uint32Array(1))[0],
      ),
    );
    setAnswers({});
    setSubmitted(false);
  };
  const submit = () => {
    if (submitted) return;
    const now = new Date().toISOString();
    const errors = questions.filter(
      (q) => !checkAnswer(answers[q.id] ?? "", q.answer),
    );
    update((w) => ({
      ...w,
      attempts: [
        {
          id: id(),
          title: `${getLesson(concept).title} practice`,
          questions,
          answers,
          score,
          maxScore: max,
          completedAt: now,
        },
        ...w.attempts,
      ],
      evidence: [
        ...w.evidence,
        ...questions.map((q) => ({
          id: id(),
          conceptId: q.conceptId,
          kind: "exam" as const,
          correct:
            parseNumber(answers[q.id] ?? "") === null
              ? undefined
              : checkAnswer(answers[q.id] ?? "", q.answer),
          answer: answers[q.id] ?? "",
          hints: 0,
          occurredAt: now,
          questionId: q.id,
          questionPrompt: q.prompt,
          sessionId,
          taskFamily: `${q.conceptId}-numeric-template-v1`,
          answerExposed: false,
        })),
      ],
      cards: upsertPracticeMistakeCards(w.cards, errors, new Date(now)),
      tasks: taskId
        ? w.tasks.map((task) =>
            task.id === taskId ? { ...task, done: true } : task,
          )
        : w.tasks,
      notes: [
        ...errors.map((q) => ({
          id: id(),
          title: `A second look: ${getLesson(q.conceptId).title}`,
          body: `${q.prompt}\nYour answer: ${answers[q.id] || "Not answered"}\n\n${q.explanation}`,
          conceptId: q.conceptId,
          kind: "mistake" as const,
          pinned: false,
          createdAt: now,
          updatedAt: now,
          sourceIds: ["tutango-math-derivations-v1"],
        })),
        ...w.notes,
      ],
    }));
    setSubmitted(true);
    setConfirm(false);
    notify(
      "Checked working is ready. Learning moments are in your mistake book and due for revision.",
    );
  };
  return (
    <div className="page-enter">
      <SectionTitle
        eyebrow="PRACTICE WITH PURPOSE"
        title="See what’s clicking."
        description="A little challenge, useful feedback, and a clear next step. No pressure to be perfect."
      />
      {questions.length === 0 ? (
        <>
          <div className="exam-generator-grid">
            <section className="card exam-generator">
              <div className="round-icon mint">
                <ClipboardCheck size={27} />
              </div>
              <h2>A little practice, made for you.</h2>
              <p>
                Original questions generated from checked mathematical
                templates.
              </p>
              <label>
                What shall we explore?
                <select
                  value={concept}
                  onChange={(e) => setConcept(e.target.value as ConceptId)}
                >
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title} · Class {l.grade}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="question-choice">
                <legend>A comfortable number of questions</legend>
                <div className="choice-buttons">
                  {[3, 5, 10].map((n) => (
                    <button
                      key={n}
                      className={count === n ? "active" : ""}
                      onClick={() => setCount(n)}
                    >
                      {n} questions
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="exam-generator-meta">
                <span>
                  <Clock3 size={14} />
                  About {count * 2} minutes
                </span>
                <span>
                  <ShieldCheck size={14} />
                  Checked answer keys
                </span>
              </div>
              <button className="button primary full" onClick={start}>
                Create my practice
                <ArrowRight size={16} />
              </button>
            </section>
            <section className="exam-upload-card">
              <span className="eyebrow">FROM YOUR CLASSROOM</span>
              <div className="paper-illustration">
                <FileCheck2 size={80} strokeWidth={1.1} />
                <span>✓</span>
              </div>
              <h2>A second look at your exam.</h2>
              <p>
                Scan evaluation will connect your teacher’s marking, your worked
                steps, and the ideas worth revisiting.
              </p>
              <button
                className="button secondary"
                onClick={() => setUpload(true)}
              >
                <Upload size={16} />
                About exam uploads
              </button>
              <small>Requires connected, approved document processing.</small>
            </section>
          </div>
          <div className="section-heading spaced">
            <h2>Your practice journal</h2>
            <span className="muted">
              Every attempt is a little more evidence
            </span>
          </div>
          <section className="card">
            {data.attempts.length ? (
              <div className="attempt-list">
                {data.attempts.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => {
                      setQuestions(a.questions);
                      setAnswers(a.answers);
                      setConcept(a.questions[0].conceptId);
                      setSubmitted(true);
                    }}
                  >
                    <span className="stat-icon lavender">
                      <ClipboardCheck size={20} />
                    </span>
                    <span>
                      <strong>{a.title}</strong>
                      <small>
                        {new Date(a.completedAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "long",
                        })}{" "}
                        · {a.questions.length} questions
                      </small>
                    </span>
                    <strong>
                      {a.score}/{a.maxScore}
                    </strong>
                    <ArrowRight size={16} />
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <ClipboardCheck size={32} />
                <h3>A fresh page.</h3>
                <p>
                  Your completed practice and feedback will find a home here.
                </p>
              </div>
            )}
          </section>
        </>
      ) : (
        <div className="exam-session">
          <div className="exam-session-heading">
            <button
              className="text-button"
              onClick={() => {
                if (!submitted && Object.values(answers).some(Boolean)) {
                  setConfirm(true);
                } else setQuestions([]);
              }}
            >
              <ArrowLeft size={16} />
              Back to practice
            </button>
            <span>
              {questions.length} questions · {max} marks
            </span>
          </div>
          {submitted && (
            <div className="exam-result">
              <Kiro size={112} />
              <div>
                <span className="eyebrow">A CLEARER PICTURE</span>
                <h2>
                  {score === max
                    ? "Those connections are looking strong."
                    : "Every attempt tells us something useful."}
                </h2>
                <p>
                  {score === max
                    ? "Try a different example later to see what sticks."
                    : "Review the working below. A score is a starting point, not a label."}
                </p>
              </div>
              <div className="result-score">
                <strong>
                  {score}
                  <small>/{max}</small>
                </strong>
                <span>practice marks</span>
              </div>
            </div>
          )}
          {questions.map((q, i) => (
            <article
              className={`card question-card ${submitted ? (checkAnswer(answers[q.id] ?? "", q.answer) ? "answer-correct" : "answer-review") : ""}`}
              key={q.id}
            >
              <div className="question-number">
                {String(i + 1).padStart(2, "0")}
              </div>
              <div className="question-body">
                <span className="eyebrow">
                  {q.marks} {q.marks === 1 ? "MARK" : "MARKS"}
                </span>
                <h3>{q.prompt}</h3>
                <label className="answer-input">
                  Your answer
                  <input
                    aria-label={`Answer to question ${i + 1}`}
                    maxLength={1000}
                    disabled={submitted}
                    value={answers[q.id] ?? ""}
                    onChange={(e) =>
                      setAnswers((a) => ({ ...a, [q.id]: e.target.value }))
                    }
                    placeholder="Take your time…"
                  />
                </label>
                {submitted && (
                  <div className="question-feedback">
                    <strong>
                      {checkAnswer(answers[q.id] ?? "", q.answer)
                        ? "Correct — here’s the check."
                        : "Let’s connect the steps."}
                    </strong>
                    <p>{q.explanation}</p>
                  </div>
                )}
              </div>
            </article>
          ))}
          <div className="exam-submit">
            {submitted ? (
              <div className="button-row">
                {score < max && (
                  <button className="button secondary" onClick={openRevision}>
                    Open Smart revision
                    <ArrowRight size={16} />
                  </button>
                )}
                <button
                  className="button primary"
                  onClick={() => {
                    setQuestions([]);
                    setSubmitted(false);
                  }}
                >
                  Keep exploring
                  <ArrowRight size={16} />
                </button>
              </div>
            ) : (
              <>
                <span>
                  {Object.values(answers).filter((a) => a.trim()).length} of{" "}
                  {questions.length} answered
                </span>
                <button
                  className="button primary"
                  onClick={() =>
                    Object.values(answers).filter((a) => a.trim()).length <
                    questions.length
                      ? setConfirm(true)
                      : submit()
                  }
                >
                  Check my answers
                  <Check size={17} />
                </button>
              </>
            )}
          </div>
        </div>
      )}
      {upload && (
        <Modal
          title="Careful evaluation needs context"
          onClose={() => setUpload(false)}
        >
          <div className="vault-form">
            <div className="round-icon peach">
              <Upload />
            </div>
            <p>
              Scanned exam evaluation is not connected in this build. It
              requires private OCR, an approved marking scheme, and a way to
              correct uncertain handwriting before marking.
            </p>
            <p>
              No file has been uploaded or sent to a third party. You can use
              the checked practice questions now, or keep a teacher’s feedback
              in your notebook.
            </p>
            <button
              className="button primary full"
              onClick={() => setUpload(false)}
            >
              Back to practice
              <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
      {confirm && (
        <Modal
          title="A quick check before you finish"
          onClose={() => setConfirm(false)}
        >
          <p className="modal-copy">
            Some questions may be unanswered. You can submit the current
            attempt, continue working, or discard this unsaved attempt.
          </p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setConfirm(false)}
            >
              Keep working
            </button>
            <button
              className="button secondary"
              onClick={() => {
                setQuestions([]);
                setConfirm(false);
              }}
            >
              Discard
            </button>
            <button className="button primary" onClick={submit}>
              Submit attempt
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
