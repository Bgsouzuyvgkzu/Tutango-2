import { z } from "zod";
import { conceptIdSchema, type Workspace } from "./types";
import { observationSchema } from "./personalization/contracts";
import { liveTargetSchema, liveBoardRecordSchema } from './whiteboard/live-context';
import { liveReflectionSchema } from './whiteboard/live-reflection';

const key = z.string().min(1).max(180);
const text = z.string().max(20000);
const time = z.string().datetime();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const count = z.number().int().min(0).max(100000);
const list = <T extends z.ZodType>(schema: T) => z.array(schema).max(50000);
const question = z
  .object({
    id: key,
    conceptId: conceptIdSchema,
    prompt: text,
    answer: text,
    explanation: text,
    marks: z.number().int().min(1).max(100),
  })
  .strict();
export const workspaceSchema = z
  .object({
    version: z.literal(1),
    profile: z
      .object({
        name: z.string().max(100),
        grade: z.number().int().min(6).max(12),
        language: z.enum(["en", "hi"]),
        theme: z.enum(["light", "dark", "system"]),
        presentation: z.enum(["calm", "playful"]),
        dailyMinutes: z.number().int().min(5).max(480),
        reducedMotion: z.boolean(),
        voiceEnabled: z.boolean(),
      })
      .strict(),
    evidence: list(
      z
        .object({
          id: key,
          conceptId: conceptIdSchema,
          kind: z.enum(["practice", "exam", "lesson", "self-report"]),
          correct: z.boolean().optional(),
          answer: text.optional(),
          hints: count,
          occurredAt: time,
          questionId: key.optional(),
          questionPrompt: text.optional(),
          sessionId: key.optional(),
          taskFamily: key.optional(),
          answerExposed: z.boolean().optional(),
        })
        .strict(),
    ),
    notes: list(
      z
        .object({
          id: key,
          title: z.string().max(500),
          body: text,
          conceptId: conceptIdSchema.optional(),
          beatId: key.optional(),
          createdAt: time,
          updatedAt: time,
          pinned: z.boolean(),
          kind: z.enum(["note", "mistake", "important"]),
          sourceIds: z.array(key).max(100),
          resolved: z.boolean().optional(),
          liveTarget: liveTargetSchema.optional(),
          annotationKey: z.string().max(600).optional(),
        })
        .strict(),
    ),
    cards: list(
      z
        .object({
          id: key,
          conceptId: conceptIdSchema,
          front: text,
          back: text,
          dueAt: time,
          intervalDays: count,
          repetitions: count,
          lapses: count,
          lastReviewedAt: time.optional(),
        })
        .strict(),
    ),
    tasks: list(
      z
        .object({
          id: key,
          title: z.string().max(500),
          minutes: z.number().int().min(1).max(480),
          date: day,
          done: z.boolean(),
          conceptId: conceptIdSchema.optional(),
          kind: z.enum(["learn", "review", "practice", "personal"]),
        })
        .strict(),
    ),
    exams: list(
      z
        .object({
          id: key,
          title: z.string().max(500),
          date: day,
          subjects: z.array(text).max(50),
          conceptIds: z.array(conceptIdSchema).max(100),
        })
        .strict(),
    ),
    attempts: list(
      z
        .object({
          id: key,
          title: text,
          questions: z.array(question).max(100),
          answers: z.record(key, text),
          score: count,
          maxScore: count,
          completedAt: time,
        })
        .strict(),
    ),
    boards: z.partialRecord(
      conceptIdSchema,
      z
        .object({
          beat: z.number().int().min(0).max(10000),
          strokes: z
            .array(
              z
                .object({
                  id: key,
                  points: z
                    .array(
                      z
                        .object({
                          x: z.number().min(-100000).max(100000),
                          y: z.number().min(-100000).max(100000),
                          pressure: z.number().min(0).max(1),
                        })
                        .strict(),
                    )
                    .max(100000),
                  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
                  width: z.number().min(0.1).max(100),
                  tool: z.enum(["pen", "highlighter"]),
                })
                .strict(),
            )
            .max(10000),
        })
        .strict(),
    ),
    completedLessons: z.array(conceptIdSchema).max(100),
    liveBoards: z.record(key, liveBoardRecordSchema).optional(),
    liveReflections: z.record(key, liveReflectionSchema).optional(),
    learnerJournal: z
      .object({ version: z.literal(1), observations: list(observationSchema) })
      .strict()
      .optional(),
  })
  .strict() satisfies z.ZodType<Workspace>;

export function parseWorkspace(value: unknown): Workspace {
  const parsed = workspaceSchema.safeParse(value);
  if (!parsed.success)
    throw new Error(
      "The saved workspace contains unsupported or invalid records. Your encrypted file has not been changed.",
    );
  const ids = parsed.data.learnerJournal?.observations.map((o) => o.id) ?? [];
  if (new Set(ids).size !== ids.length)
    throw new Error("The learning journal contains duplicate observation IDs.");
  return parsed.data;
}
