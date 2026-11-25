import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CircleHelp,
  Fingerprint,
  Info,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import {
  activeObservations,
  buildDossier,
  chooseTeaching,
  dimensions,
  id,
  lessons,
  observe,
  workspaceJournal,
  type ConceptId,
  type Dimension,
  type EvidenceState,
  type Observation,
} from "@tutango/core";
import { useWorkspace } from "../lib/workspace";
import { Modal, SectionTitle } from "../components/ui";
import Kiro from "../components/Kiro";

const dimensionLabels: Record<Dimension, string> = {
  "conceptual-reasoning": "Explaining why",
  procedure: "Using the method",
  transfer: "New situations",
  retention: "Remembering later",
};
const stateLabels: Record<EvidenceState, string> = {
  unobserved: "Still an open question",
  emerging: "Early evidence",
  "observed-in-context": "Observed in these situations",
  mixed: "A mixed picture",
  "needs-revisit": "Worth another look",
};

export default function Progress({
  startLesson,
}: {
  startLesson: (id: ConceptId) => void;
}) {
  const { data, update, notify } = useWorkspace();
  const [selected, setSelected] = useState<ConceptId>("quadratic-roots");
  const [inspect, setInspect] = useState<Observation | null>(null);
  const [correction, setCorrection] = useState("");
  const now = new Date();
  const journal = workspaceJournal(data);
  const dossier = buildDossier(journal, selected, now);
  const observations = activeObservations(journal, now).filter(
    (o) => o.conceptId === selected,
  );
  const decision = chooseTeaching(dossier, journal, {
    sessionId: "journey-preview",
    now,
    mode: "learn",
    requestedClarification: false,
    currentRepresentation: "visual",
    studentDeclinedChecks: true,
  });
  function exclude() {
    if (!inspect || !correction.trim()) return;
    update((w) =>
      observe(w, [
        {
          version: 1,
          id: id(),
          conceptId: inspect.conceptId,
          sessionId: "student-correction",
          occurredAt: new Date().toISOString(),
          provenance: { actor: "student", source: "journey-correction" },
          kind: "retraction",
          targetId: inspect.id,
          reason: correction.trim(),
        },
      ]),
    );
    setInspect(null);
    setCorrection("");
    notify(
      "This observation is excluded. Your learning picture has been rebuilt.",
    );
  }
  return (
    <div className="page-enter">
      <SectionTitle
        eyebrow="YOUR LEARNING JOURNEY"
        title="Understanding you. Over time."
        description="What you can do, where support helps, and the questions we’re still exploring together."
      />
      <div className="journey-intro card">
        <Kiro size={114} mood="thinking" />
        <div>
          <span className="eyebrow">
            YOUR DIGITAL TWIN · FOUNDATION PREVIEW
          </span>
          <h2>A picture with room to change.</h2>
          <p>
            One answer never tells the whole story. Your worked examples,
            questions and corrections contribute different kinds of evidence.
            You can see what was recorded and correct it.
          </p>
        </div>
        <Fingerprint size={35} strokeWidth={1.1} />
      </div>
      <div className="journey-selector">
        <label>
          Explore a concept
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value as ConceptId)}
          >
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </label>
        <button
          className="button secondary"
          onClick={() => startLesson(selected)}
        >
          Open the thinking space
          <ArrowRight size={16} />
        </button>
      </div>
      <div className="dossier-narrative">
        {dossier.narrative.map((n) => (
          <p key={n}>{n}</p>
        ))}
      </div>
      <div className="dimension-grid">
        {dimensions.map((d) => {
          const facet = dossier.dimensions[d];
          return (
            <article
              className={`card dimension-card state-${facet.state}`}
              key={d}
            >
              <div className="card-heading">
                <span className="eyebrow">{dimensionLabels[d]}</span>
                <Sprout size={18} />
              </div>
              <h3>{stateLabels[facet.state]}</h3>
              <p>{facet.summary}</p>
              {facet.limitations.map((l) => (
                <small className="evidence-limitation" key={l}>
                  <Info size={13} />
                  {l}
                </small>
              ))}
              <div className="evidence-links">
                {[...facet.supportingIds, ...facet.counterEvidenceIds]
                  .slice(-4)
                  .map((eid, i) => (
                    <button
                      key={eid}
                      onClick={() => {
                        setInspect(
                          observations.find((o) => o.id === eid) ?? null,
                        );
                        setCorrection("");
                      }}
                    >
                      View evidence {i + 1}
                      <ArrowRight size={12} />
                    </button>
                  ))}
              </div>
            </article>
          );
        })}
      </div>
      <div className="journey-secondary">
        <section className="card">
          <span className="eyebrow">WHAT SUPPORT LOOKS LIKE</span>
          <h3>Help is part of learning.</h3>
          <div className="support-counts">
            <div>
              <strong>{dossier.independentSuccessIds.length}</strong>
              <span>independent successes</span>
            </div>
            <div>
              <strong>{dossier.supportedSuccessIds.length}</strong>
              <span>successes with support or uncertain help</span>
            </div>
          </div>
          <p className="muted">
            These are recorded opportunities, not an ability score. Repeating
            one item after feedback does not add independent evidence.
          </p>
          <p className="muted">
            Confidence: no dependable pattern established. We do not infer it
            from how fast you answer.
          </p>
        </section>
        <section className="card next-teaching">
          <span className="eyebrow">HOW KIRO WOULD RESPOND</span>
          <h3>
            {
              {
                continue: "Keep the explanation flowing.",
                "explain-differently": "Give the question another angle.",
                "worked-example": "Unpack the tricky step together.",
                "fade-support": "Offer a little room to try.",
                "extend-example": "Connect the idea to something new.",
              }[decision.action]
            }
          </h3>
          {decision.reasons.map((r) => (
            <p key={r}>{r}</p>
          ))}
          <small>
            Current teaching policy · {decision.pace} pace. This foundation uses
            reviewed rules; rich AI interpretation and learning-effectiveness
            validation are still in development.
          </small>
        </section>
      </div>
      {dossier.misconceptions.length > 0 && (
        <section className="card misconception-list">
          <h3>Patterns worth investigating</h3>
          {dossier.misconceptions.map((m) => (
            <div key={m.code}>
              <strong>{m.code.replaceAll("-", " ")}</strong>
              <span className="neutral-badge">
                {m.status.replaceAll("-", " ")}
              </span>
              <p>{m.description}</p>
            </div>
          ))}
        </section>
      )}
      <section className="card observation-journal">
        <div className="card-heading">
          <div>
            <h3>The evidence behind the picture</h3>
            <p className="muted">
              Only recorded learning interactions. Nothing is silently filled
              in.
            </p>
          </div>
          <ShieldCheck size={20} />
        </div>
        {observations.length ? (
          observations
            .slice()
            .reverse()
            .slice(0, 30)
            .map((o) => (
              <button
                className="observation-row"
                key={o.id}
                onClick={() => {
                  setInspect(o);
                  setCorrection("");
                }}
              >
                <span className="stat-icon mint">
                  <BookOpen size={17} />
                </span>
                <span>
                  <strong>{observationTitle(o)}</strong>
                  <small>
                    {new Date(o.occurredAt).toLocaleString("en-IN")} ·{" "}
                    {o.provenance.actor}
                  </small>
                </span>
                <ArrowRight size={15} />
              </button>
            ))
        ) : (
          <div className="empty-state">
            <Sprout size={29} />
            <h3>Your story starts with real evidence.</h3>
            <p>
              Explore a lesson, mark a question, or try a practice problem. No
              diagnostic questionnaire is required.
            </p>
          </div>
        )}
      </section>
      <section className="prediction-card card">
        <div className="round-icon sand">
          <CircleHelp size={25} />
        </div>
        <div>
          <h3>Exam readiness, with honesty.</h3>
          <p>
            A marks estimate needs representative tests and validated prediction
            performance. Until then, this page shows what the evidence actually
            supports.
          </p>
        </div>
        <span className="neutral-badge">Prediction not available</span>
      </section>
      {inspect && (
        <Modal title="Behind this observation" onClose={() => setInspect(null)}>
          <div className="vault-form evidence-detail">
            <span className="eyebrow">{observationTitle(inspect)}</span>
            <p>
              {inspect.kind === "attempt"
                ? inspect.interpretation.reason
                : inspect.kind === "annotation"
                  ? inspect.text || "You marked a board idea."
                  : inspect.kind === "preference"
                    ? `${inspect.setting}: ${inspect.value}`
                    : inspect.kind === "reflection"
                      ? inspect.text
                      : "A recorded interaction. This alone does not establish understanding."}
            </p>
            {inspect.kind === "attempt" && (
              <>
                <dl>
                  <dt>Your response</dt>
                  <dd>{inspect.response.text || "No response recorded"}</dd>
                  <dt>Interpretation</dt>
                  <dd>
                    {inspect.interpretation.outcome} ·{" "}
                    {inspect.interpretation.basis}
                  </dd>
                  <dt>Support</dt>
                  <dd>
                    {inspect.support.hints} hints · {inspect.support.assistance}{" "}
                    ·{" "}
                    {inspect.support.answerVisible
                      ? "answer exposed"
                      : "answer not exposed"}
                  </dd>
                  <dt>Task family</dt>
                  <dd>{inspect.task.familyId}</dd>
                  <dt>Novelty evidence</dt>
                  <dd>
                    {inspect.task.novelty} · {inspect.task.noveltyBasis}
                  </dd>
                </dl>
                {inspect.response.steps.length > 0 && (
                  <p>{inspect.response.steps.join("\n")}</p>
                )}
              </>
            )}
            <small>
              Source: {inspect.provenance.source}. Recorded{" "}
              {new Date(inspect.occurredAt).toLocaleString("en-IN")}.
            </small>
            <label>
              Does this misrepresent your work?
              <textarea
                value={correction}
                onChange={(e) => setCorrection(e.target.value)}
                placeholder="For example: I had already seen the answer, or someone else entered this."
                maxLength={2000}
              />
            </label>
            <button
              className="button secondary"
              disabled={!correction.trim()}
              onClick={exclude}
            >
              Exclude this observation from my learning picture
            </button>
            <small>
              The correction stays in your encrypted journal. Excluding an
              observation rebuilds the picture; it does not change your saved
              practice answers.
            </small>
          </div>
        </Modal>
      )}
    </div>
  );
}
function observationTitle(o: Observation): string {
  if (o.kind === "attempt")
    return o.interpretation.outcome === "uninterpretable"
      ? "A response needing interpretation"
      : "A checked practice response";
  if (o.kind === "teaching") return "An explanation was shown";
  if (o.kind === "annotation")
    return o.intent === "confused"
      ? "You asked for clarification"
      : "You marked a board idea";
  if (o.kind === "preference") return "Your teaching preference";
  if (o.kind === "reflection") return "Your reflection";
  return "A learning interaction";
}
