import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Clock3,
  Search,
  ShieldCheck,
} from "lucide-react";
import { lessons, subjectCatalogue, topicTarget, type LiveTarget, type ConceptId } from "@tutango/core";
import { useWorkspace } from "../lib/workspace";
import { SectionTitle } from "../components/ui";
export default function Learn({
  startLesson,
  startTopic,
}: {
  startLesson: (id: ConceptId) => void;
  startTopic: (target: LiveTarget) => void;
}) {
  const { data } = useWorkspace();
  const [subject, setSubject] = useState("All subjects");
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState('');
  const [topicSubject, setTopicSubject] = useState('Mathematics');
  const filtered = lessons.filter(
    (l) =>
      (subject === "All subjects" || l.subject === subject) &&
      `${l.title} ${l.chapter}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className="page-enter">
      <SectionTitle
        eyebrow="FOLLOW YOUR CURIOSITY"
        title="Understanding starts with a question."
        description="A quiet space to explore ideas, make connections, and find your own way."
      />
      <form className="topic-launch" onSubmit={event => { event.preventDefault(); if (topic.trim()) startTopic(topicTarget(topicSubject, topic, data.profile.grade)); }}>
        <label>Subject<select aria-label="Whiteboard subject" value={topicSubject} onChange={e => setTopicSubject(e.target.value)}>
          {['Mathematics','Science','Physics','Chemistry','Biology','English','Hindi','History','Geography','Economics','Computer Science'].map(s => <option key={s}>{s}</option>)}
        </select></label>
        <label>What would you like to understand?<input aria-label="Whiteboard topic" maxLength={300} value={topic} onChange={e => setTopic(e.target.value)} placeholder="For example, why current isn't used up" /></label>
        <button className="button primary" disabled={!topic.trim()} type="submit">Open my whiteboard<ArrowRight size={17} /></button>
      </form>
      <div className="library-banner">
        <span className="library-symbol">a² + b²</span>
        <div>
          <span className="eyebrow">A GROWING LEARNING LIBRARY</span>
          <h2>
            Build on what you know.
            <br />
            Discover what you don’t. Yet.
          </h2>
          <p>
            Explore any school topic with Kiro, from Class 6 to Class 12.
            <br />
            Three original maths lessons also provide checked derivations. Other topics use the connected model while textbook coverage is reviewed.
          </p>
        </div>
        <BookOpen size={70} strokeWidth={1} />
      </div>
      <div className="library-controls">
        <div className="filter-tabs">
          {["All subjects", "Mathematics", "Science", "English"].map((s) => (
            <button
              className={subject === s ? "active" : ""}
              key={s}
              onClick={() => setSubject(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="input-search">
          <Search size={16} />
          <input
            aria-label="Search lessons"
            placeholder="Find a little inspiration…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      <div className="lesson-grid">
        {filtered.map((l) => (
          <article className="lesson-card" key={l.id}>
            <div className={`lesson-art ${l.color}`}>
              <span>{l.symbol}</span>
              <div className="lesson-art-orbit" />
              <span className="lesson-art-star">✦</span>
              <span className="lesson-level">CLASS {l.grade}</span>
            </div>
            <div className="lesson-card-body">
              <span className="eyebrow">{l.chapter}</span>
              <h3>{l.title}</h3>
              <p>{l.subtitle}</p>
              <div className="lesson-card-meta">
                <span>
                  <Clock3 size={14} />
                  {l.minutes} min
                </span>
                <span>
                  {data.completedLessons.includes(l.id)
                    ? "Explored"
                    : "Guided lesson"}
                </span>
              </div>
              <button
                className="button secondary full"
                onClick={() => startLesson(l.id)}
              >
                {data.completedLessons.includes(l.id)
                  ? "Revisit with Kiro"
                  : "Explore with Kiro"}
                <ArrowRight size={16} />
              </button>
            </div>
          </article>
        ))}
      </div>
      {filtered.length === 0 && (
        <div className="card empty-state">
          <BookOpen size={35} />
          <h3>Good things take careful preparation.</h3>
          <p>
            No published lessons match this selection yet. We won’t fill gaps
            with unverified content.
          </p>
          <button
            className="text-button"
            onClick={() => {
              setQuery("");
              setSubject("All subjects");
            }}
          >
            See available lessons
            <ArrowRight size={16} />
          </button>
        </div>
      )}
      <div className="section-heading spaced">
        <h2>A whole world to connect</h2>
        <span className="muted">Curriculum coverage in preparation</span>
      </div>
      <div className="subject-grid">
        {subjectCatalogue.map((s) => (
          <button
            className="subject-card"
            key={s.name}
            onClick={() => {
              setSubject(s.name);
              setQuery("");
            }}
          >
            <span className={`subject-icon ${s.color}`}>{s.symbol}</span>
            <div>
              <h3>{s.name}</h3>
              <p>{s.description}</p>
              <small>
                {s.name === "Mathematics"
                  ? "3 original lessons available"
                  : "Awaiting curriculum review"}
              </small>
            </div>
            <Chevron />
          </button>
        ))}
      </div>
      <p className="source-footnote">
        <ShieldCheck size={15} />
        Original teaching examples with checked arithmetic. Reference catalogue:{" "}
        <a
          href="https://ncert.nic.in/textbook.php"
          target="_blank"
          rel="noreferrer"
        >
          NCERT official textbooks
        </a>
        . These lessons are not NCERT-endorsed.
      </p>
    </div>
  );
}
function Chevron() {
  return <ArrowRight size={17} />;
}
