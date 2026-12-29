import { describe, expect, it } from "vitest";
import {
  buildDailyPlan,
  buildExamPreparationPlan,
  cardsForLesson,
  checkAnswer,
  createWorkspace,
  generateQuestions,
  parseNumber,
  reviewCard,
  upsertPracticeMistakeCards,
} from "./learning";
import { lessons } from "./content";
import { parseWorkspace } from "./validation";
import type { UpcomingExam } from "./types";

describe("original maths fixtures", () => {
  it('does not turn a nearby number or overflowed denominator into zero',()=>{expect(checkAnswer('0.000000001','0')).toBe(false);expect(checkAnswer('1/'+ '9'.repeat(400),'0')).toBe(false);expect(parseNumber('1/'+ '9'.repeat(400))).toBe(null);expect(checkAnswer('.5','2/4')).toBe(true);});
  it.each(lessons.map((l) => [l.id] as const))(
    "does not repeat an identical item in one practice set: %s",
    (concept) => {
      for (let seed = 0; seed < 100; seed++) {
        const questions = generateQuestions(concept, 20, seed);
        expect(new Set(questions.map((q) => q.prompt)).size).toBe(20);
        expect(new Set(questions.map((q) => q.id)).size).toBe(20);
      }
    },
  );
  it.each(lessons.map((l) => [l.id] as const))(
    "checks every generated answer independently: %s",
    (concept) => {
      for (let seed = 0; seed < 100; seed++)
        for (const q of generateQuestions(concept, 20, seed)) {
          const n = q.prompt.match(/\d+/g)!.map(Number);
          const answer = Number(q.answer);
          if (concept === "linear-equations")
            expect(n[0] * answer + n[1]).toBe(n[2]);
          if (concept === "equivalent-fractions")
            expect(n[0] * n[2]).toBe(n[1] * answer);
          if (concept === "quadratic-roots") {
            expect(answer * answer - n[0] * answer + n[1]).toBe(0);
            expect(answer).not.toBe(n[2]);
          }
        }
    },
  );
  it("verifies the three authored checkpoints", () => {
    expect(3 ** 2 - 5 * 3 + 6).toBe(
      Number(lessons[0].beats[4].question!.answer),
    );
    expect(2 * 4 + 3).toBe(Number(lessons[1].beats[3].question!.answer));
    expect(1 / 2).toBe(Number(lessons[2].beats[3].question!.answer) / 8);
  });
  it.each([
    "2,3",
    "x=4",
    "0/0",
    "1/0",
    "Infinity",
    "1e999",
    "",
    "maybe 4",
    "9".repeat(400),
  ])("rejects ambiguous or unsafe numeric parsing: %s", (s) => {
    expect(parseNumber(s)).toBe(null);
  });
  it("accepts exact decimal and rational equivalents", () => {
    expect(checkAnswer("2/4", "0.5")).toBe(true);
    expect(checkAnswer("−3", "-3")).toBe(true);
    expect(checkAnswer("4", "11")).toBe(false);
  });
});
describe("a manageable day and honest revision", () => {
  it("does not exceed a budget or duplicate existing tasks", () => {
    const w = createWorkspace();
    w.profile.dailyMinutes = 15;
    const tasks = buildDailyPlan(w, "2026-10-01");
    expect(tasks.reduce((s, t) => s + t.minutes, 0)).toBeLessThanOrEqual(15);
    w.tasks = tasks;
    expect(buildDailyPlan(w, "2026-10-01")).toEqual(tasks);
  });
  it("preserves an over-budget personal plan without adding more", () => {
    const w = createWorkspace();
    w.tasks = [
      {
        id: "t",
        title: "Read",
        date: "2026-10-01",
        minutes: 60,
        done: false,
        kind: "personal",
      },
    ];
    expect(buildDailyPlan(w, "2026-10-01")).toEqual(w.tasks);
  });
  it("turns missed practice into due remediation cards without duplicates", () => {
    const now = new Date("2026-12-28T12:00:00Z");
    const questions = generateQuestions("linear-equations", 2, 7);
    const unrelated = cardsForLesson("quadratic-roots", now)[0];
    const first = upsertPracticeMistakeCards([unrelated], questions, now);
    expect(first).toHaveLength(3);
    expect(first.slice(1)).toEqual(
      questions.map((question) =>
        expect.objectContaining({
          id: `practice-mistake:${question.id}`,
          conceptId: question.conceptId,
          front: question.prompt,
          back: question.explanation,
          dueAt: now.toISOString(),
          intervalDays: 0,
          repetitions: 0,
          lapses: 0,
        }),
      ),
    );

    const reviewed = reviewCard(first[1], "good", now);
    const missedAgainAt = new Date("2026-12-29T12:00:00Z");
    const refreshed = upsertPracticeMistakeCards(
      [unrelated, reviewed],
      [questions[0]],
      missedAgainAt,
    );
    expect(refreshed).toHaveLength(2);
    expect(refreshed[0]).toBe(unrelated);
    expect(refreshed[1]).toMatchObject({
      id: reviewed.id,
      dueAt: missedAgainAt.toISOString(),
      intervalDays: 0,
      repetitions: 0,
      lapses: reviewed.lapses,
      lastReviewedAt: reviewed.lastReviewedAt,
    });
  });
  it("keeps a completed practice attempt connected to an actionable practice task", () => {
    const w = createWorkspace();
    w.attempts = [{
      id: "attempt",
      title: "Keeping equations balanced practice",
      questions: generateQuestions("linear-equations", 1, 11),
      answers: {},
      score: 0,
      maxScore: 1,
      completedAt: "2026-12-28T12:00:00Z",
    }];
    w.profile.dailyMinutes = 8;
    const plan = buildDailyPlan(w, "2026-12-28");
    expect(plan).toContainEqual(expect.objectContaining({
      title: "Practice keeping equations balanced",
      kind: "practice",
      conceptId: "linear-equations",
      minutes: 8,
      done: false,
    }));
  });
  it("keeps completed lessons connected to an actionable practice task", () => {
    const w = createWorkspace();
    w.completedLessons = ["quadratic-roots"];
    w.profile.dailyMinutes = 8;
    const plan = buildDailyPlan(w, "2026-12-28");
    expect(plan).toContainEqual(expect.objectContaining({
      title: "Practice quadratic equations",
      kind: "practice",
      conceptId: "quadratic-roots",
      minutes: 8,
      done: false,
    }));
  });
  it("labels practice for an upcoming exam explicitly", () => {
    const w = createWorkspace();
    w.completedLessons = ["quadratic-roots"];
    w.exams = [{
      id: "exam",
      title: "Term mathematics test",
      date: "2026-10-02",
      subjects: ["Mathematics"],
      conceptIds: ["quadratic-roots"],
    }];
    w.profile.dailyMinutes = 8;
    const plan = buildDailyPlan(w, "2026-10-01");
    expect(plan).toContainEqual(expect.objectContaining({
      title: "Prepare Term mathematics test: quadratic equations",
      kind: "practice",
      conceptId: "quadratic-roots",
      minutes: 8,
      done: false,
    }));
  });
  it("distributes selected exam topics into dated, budget-safe preparation tasks", () => {
    const w = createWorkspace();
    w.profile.dailyMinutes = 20;
    const exam = {
      id: "exam-1",
      title: "Term mathematics test",
      date: "2026-10-04",
      subjects: ["Mathematics"],
      conceptIds: ["quadratic-roots", "linear-equations"],
    } as UpcomingExam;
    const tasks = buildExamPreparationPlan(w, exam, "2026-10-01");
    expect(tasks).toHaveLength(2);
    expect(tasks.map((task) => task.date)).toEqual(["2026-10-01", "2026-10-01"]);
    expect(tasks.map((task) => task.kind)).toEqual(["practice", "practice"]);
    expect(tasks.map((task) => task.minutes)).toEqual([8, 8]);
    expect(new Set(tasks.map((task) => task.id)).size).toBe(2);
    const again = buildExamPreparationPlan({ ...w, tasks }, exam, "2026-10-01");
    expect(again).toEqual([]);
  });
  it("labels a due practice mistake as remediation in the daily plan", () => {
    const w = createWorkspace();
    const question = generateQuestions("linear-equations", 1, 3)[0];
    w.cards = upsertPracticeMistakeCards([], [question], new Date("2026-12-28T12:00:00Z"));
    w.profile.dailyMinutes = 5;
    const plan = buildDailyPlan(w, "2026-12-28");
    expect(plan[0]).toMatchObject({
      title: "Revisit a missed question in keeping equations balanced",
      kind: "review",
      conceptId: "linear-equations",
      minutes: 5,
    });
  });
  it("schedules Again soon and successful recall later", () => {
    const now = new Date("2026-10-01T12:00:00Z");
    const card = cardsForLesson("linear-equations", now)[0];
    expect(
      Date.parse(reviewCard(card, "again", now).dueAt) - now.getTime(),
    ).toBe(600000);
    expect(reviewCard(card, "good", now).intervalDays).toBe(1);
    expect(reviewCard(card, "again", now).lapses).toBe(1);
  });
  it("accepts a new workspace and rejects malformed imported content", () => {
    expect(parseWorkspace(createWorkspace())).toEqual(createWorkspace());
    expect(() =>
      parseWorkspace({ ...createWorkspace(), cards: [{ dueAt: "never" }] }),
    ).toThrow(/invalid/);
    expect(() =>
      parseWorkspace({
        ...createWorkspace(),
        profile: { ...createWorkspace().profile, dailyMinutes: -10 },
      }),
    ).toThrow();
  });
});
