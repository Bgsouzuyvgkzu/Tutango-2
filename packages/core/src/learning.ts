import type {
  ConceptId,
  Evidence,
  Flashcard,
  PracticeQuestion,
  ReviewRating,
  StudyTask,
  Workspace,
} from "./types";
import { getLesson, lessons } from "./content";

export const id = () => crypto.randomUUID();
export const localDate = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export function createWorkspace(): Workspace {
  return {
    version: 1,
    profile: {
      name: "",
      grade: 10,
      language: "en",
      theme: "light",
      presentation: "calm",
      dailyMinutes: 30,
      reducedMotion: false,
      voiceEnabled: false,
    },
    evidence: [],
    notes: [],
    cards: [],
    tasks: [],
    exams: [],
    attempts: [],
    boards: {},
    completedLessons: [],
  };
}
export function reviewCard(
  card: Flashcard,
  rating: ReviewRating,
  now = new Date(),
): Flashcard {
  const intervalDays =
    rating === "again"
      ? 0
      : rating === "hard"
        ? Math.max(1, Math.round(card.intervalDays * 1.2))
        : rating === "good"
          ? card.repetitions === 0
            ? 1
            : Math.max(3, Math.round(card.intervalDays * 2.2))
          : Math.max(4, Math.round(card.intervalDays * 3));
  const dueAt = new Date(
    now.getTime() + (rating === "again" ? 10 * 60000 : intervalDays * 86400000),
  ).toISOString();
  return {
    ...card,
    intervalDays,
    dueAt,
    repetitions: rating === "again" ? 0 : card.repetitions + 1,
    lapses: card.lapses + (rating === "again" ? 1 : 0),
    lastReviewedAt: now.toISOString(),
  };
}
export function upsertPracticeMistakeCards(
  cards: Flashcard[],
  mistakes: PracticeQuestion[],
  now = new Date(),
): Flashcard[] {
  const dueAt = now.toISOString();
  const mistakeIds = new Set(
    mistakes.map((question) => `practice-mistake:${question.id}`),
  );
  const questions = new Map(
    mistakes.map((question) => [
      `practice-mistake:${question.id}`,
      question,
    ]),
  );
  const refreshed = cards.map((card) => {
    if (!mistakeIds.has(card.id)) return card;
    const question = questions.get(card.id)!;
    mistakeIds.delete(card.id);
    return {
      ...card,
      conceptId: question.conceptId,
      front: question.prompt,
      back: question.explanation,
      dueAt,
      intervalDays: 0,
      repetitions: 0,
    };
  });
  return [
    ...refreshed,
    ...[...mistakeIds].map((cardId) => {
      const question = questions.get(cardId)!;
      return {
        id: cardId,
        conceptId: question.conceptId,
        front: question.prompt,
        back: question.explanation,
        dueAt,
        intervalDays: 0,
        repetitions: 0,
        lapses: 0,
      };
    }),
  ];
}
export function cardsForLesson(
  conceptId: ConceptId,
  now = new Date(),
): Flashcard[] {
  const l = getLesson(conceptId);
  return l.summary.map((line, i) => ({
    id: `${conceptId}-card-${i}`,
    conceptId,
    front: {
      "quadratic-roots": [
        "What is a root of an equation?",
        "How does x² − 5x + 6 factor?",
        "What does a product equal to zero tell you about its factors?",
        "How do you check a candidate root?",
      ],
      "linear-equations": [
        "What does an equation state?",
        "How can you preserve equality when changing an equation?",
        "Which operations solve 2x + 3 = 11?",
        "Check whether x = 4 satisfies 2x + 3 = 11.",
      ],
      "equivalent-fractions": [
        "What are equivalent fractions?",
        "What happens when both parts of a fraction are multiplied by the same nonzero number?",
        "Give two fractions equivalent to one half.",
        "How do you reduce a fraction to simplest form?",
      ],
    }[conceptId][i],
    back: line,
    dueAt: now.toISOString(),
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
  }));
}
export function buildDailyPlan(
  workspace: Workspace,
  date = localDate(),
): StudyTask[] {
  const existing = workspace.tasks.filter((t) => t.date === date);
  let remaining = Math.max(
    0,
    workspace.profile.dailyMinutes -
      existing.reduce((sum, t) => sum + t.minutes, 0),
  );
  const candidates: Omit<StudyTask, "id" | "date" | "done">[] = [];
  const dueCards = workspace.cards.filter(
    (c) => localDate(new Date(c.dueAt)) <= date,
  );
  const dueConcepts = [...new Set(dueCards.map((c) => c.conceptId))];
  for (const c of dueConcepts) {
    const hasPracticeMistake = dueCards.some(
      (card) => card.conceptId === c && card.id.startsWith("practice-mistake:"),
    );
    candidates.push({
      title: hasPracticeMistake
        ? `Revisit a missed question in ${getLesson(c).title.toLowerCase()}`
        : `Refresh ${getLesson(c).title.toLowerCase()}`,
      minutes: 5,
      conceptId: c,
      kind: "review",
    });
  }
  const upcoming = workspace.exams
    .filter((e) => e.date >= date)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const ranked = [...lessons].sort(
    (a, b) =>
      Number(upcoming?.conceptIds.includes(b.id) ?? false) -
        Number(upcoming?.conceptIds.includes(a.id) ?? false) ||
      Math.abs(a.grade - workspace.profile.grade) -
        Math.abs(b.grade - workspace.profile.grade),
  );
  for (const l of ranked) {
    const hasAttempt = workspace.attempts.some((attempt) =>
      attempt.questions.some((question) => question.conceptId === l.id),
    );
    const readyForPractice =
      workspace.completedLessons.includes(l.id) ||
      hasAttempt ||
      Boolean(upcoming?.conceptIds.includes(l.id));
    candidates.push({
      title: readyForPractice
        ? upcoming?.conceptIds.includes(l.id)
          ? `Prepare ${upcoming.title}: ${l.title.toLowerCase()}`
          : `Practice ${l.title.toLowerCase()}`
        : `Explore ${l.title.toLowerCase()}`,
      minutes: readyForPractice ? 8 : l.minutes,
      conceptId: l.id,
      kind: readyForPractice ? "practice" : "learn",
    });
  }
  const result = [...existing];
  for (const c of candidates) {
    if (
      c.minutes <= remaining &&
      !result.some((t) => t.conceptId === c.conceptId && t.kind === c.kind)
    ) {
      result.push({ ...c, id: id(), date, done: false });
      remaining -= c.minutes;
    }
  }
  return result;
}
export function buildExamPreparationPlan(
  workspace: Workspace,
  exam: Workspace["exams"][number],
  startDate = localDate(),
): StudyTask[] {
  const examDay = new Date(`${exam.date}T12:00:00`);
  const cursor = new Date(`${startDate}T12:00:00`);
  const generated: StudyTask[] = [];
  const minutesPerTopic = 8;
  for (const conceptId of exam.conceptIds) {
    let placed = false;
    for (let guard = 0; guard < 370 && cursor < examDay; guard++) {
      const date = localDate(cursor);
      const used = [...workspace.tasks, ...generated]
        .filter((task) => task.date === date)
        .reduce((sum, task) => sum + task.minutes, 0);
      const title = `Prepare ${exam.title}: ${getLesson(conceptId).title.toLowerCase()}`;
      const duplicate = [...workspace.tasks, ...generated].some(
        (task) => task.conceptId === conceptId && task.kind === "practice" && task.title === title,
      );
      if (!duplicate && used + minutesPerTopic <= workspace.profile.dailyMinutes) {
        generated.push({
          id: `exam-prep:${exam.id}:${conceptId}:${date}`,
          title,
          minutes: minutesPerTopic,
          date,
          done: false,
          conceptId,
          kind: "practice",
        });
        placed = true;
        break;
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    if (!placed) continue;
  }
  return generated;
}
function rational(value: string): { n: bigint; d: bigint } | null {
  const s = value.trim().replace(/−/g, "-");
  if (!s || s.length > 1024) return null;
  const fraction = s.match(/^([-+]?\d+)\s*\/\s*([-+]?\d+)$/);
  if (fraction) {
    const n=BigInt(fraction[1]),d=BigInt(fraction[2]);
    return d===0n?null:{n,d};
  }
  const decimal=s.match(/^([-+]?)(\d*)(?:\.(\d*))?$/);
  if (!decimal || !(decimal[2] || decimal[3])) return null;
  return {n:BigInt((decimal[2]||'0')+(decimal[3]||''))*(decimal[1]==='-'?-1n:1n),d:10n**BigInt((decimal[3]||'').length)};
}
export function parseNumber(value: string): number | null {
  const r=rational(value);if(!r)return null;
  const n=Number(r.n),d=Number(r.d);const valueAsNumber=n/d;
  return Number.isFinite(n)&&Number.isFinite(d)&&Number.isFinite(valueAsNumber)?valueAsNumber:null;
}
export function checkAnswer(input: string, expected: string): boolean {
  const a=rational(input),b=rational(expected);
  return a!==null&&b!==null&&a.n*b.d===b.n*a.d;
}
export { generateQuestions } from "./questions";
export function calculateStreak(
  evidence: Evidence[],
  now = new Date(),
): number {
  const days = new Set(evidence.map((e) => localDate(new Date(e.occurredAt))));
  let streak = 0;
  const cursor = new Date(now);
  if (!days.has(localDate(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(localDate(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
