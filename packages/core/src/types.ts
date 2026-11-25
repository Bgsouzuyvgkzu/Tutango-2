import { z } from "zod";

export type Language = "en" | "hi";
export type Page =
  | "today"
  | "learn"
  | "studio"
  | "revision"
  | "notebook"
  | "progress"
  | "planner"
  | "exams"
  | "groups"
  | "settings";
export type ConceptId =
  "quadratic-roots" | "linear-equations" | "equivalent-fractions";
export type ReviewRating = "again" | "hard" | "good" | "easy";
export interface SourceRef {
  id: string;
  title: string;
  url: string;
  publisher: string;
  verification: "mathematical-derivation" | "official-reference";
}
export interface TeachingBeat {
  id: string;
  title: string;
  speech: Record<Language, string>;
  lines: string[];
  emphasis?: string;
  diagram?: "quadratic" | "balance" | "fractions";
  question?: { prompt: string; answer: string; explanation: string };
}
export interface Lesson {
  id: ConceptId;
  title: string;
  subtitle: string;
  subject: string;
  grade: number;
  chapter: string;
  minutes: number;
  color: string;
  symbol: string;
  sources: SourceRef[];
  beats: TeachingBeat[];
  summary: string[];
}
export interface Evidence {
  id: string;
  conceptId: ConceptId;
  kind: "practice" | "exam" | "lesson" | "self-report";
  correct?: boolean;
  answer?: string;
  hints: number;
  occurredAt: string;
  questionId?: string;
  questionPrompt?: string;
  sessionId?: string;
  taskFamily?: string;
  answerExposed?: boolean;
}
export interface Note {
  id: string;
  title: string;
  body: string;
  conceptId?: ConceptId;
  beatId?: string;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  kind: "note" | "mistake" | "important";
  sourceIds: string[];
  resolved?: boolean;
  liveTarget?: import('./whiteboard/live-context').LiveTarget;
  annotationKey?: string;
}
export interface Flashcard {
  id: string;
  conceptId: ConceptId;
  front: string;
  back: string;
  dueAt: string;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  lastReviewedAt?: string;
}
export interface StudyTask {
  id: string;
  title: string;
  minutes: number;
  date: string;
  done: boolean;
  conceptId?: ConceptId;
  kind: "learn" | "review" | "practice" | "personal";
}
export interface UpcomingExam {
  id: string;
  title: string;
  date: string;
  subjects: string[];
  conceptIds: ConceptId[];
}
export interface PracticeQuestion {
  id: string;
  conceptId: ConceptId;
  prompt: string;
  answer: string;
  explanation: string;
  marks: number;
}
export interface ExamAttempt {
  id: string;
  title: string;
  questions: PracticeQuestion[];
  answers: Record<string, string>;
  score: number;
  maxScore: number;
  completedAt: string;
}
export interface Point {
  x: number;
  y: number;
  pressure: number;
}
export interface Stroke {
  id: string;
  points: Point[];
  color: string;
  width: number;
  tool: "pen" | "highlighter";
}
export interface BoardState {
  strokes: Stroke[];
  beat: number;
}
export interface Profile {
  name: string;
  grade: number;
  language: Language;
  theme: "light" | "dark" | "system";
  presentation: "calm" | "playful";
  dailyMinutes: number;
  reducedMotion: boolean;
  voiceEnabled: boolean;
}
export interface Workspace {
  version: 1;
  profile: Profile;
  evidence: Evidence[];
  notes: Note[];
  cards: Flashcard[];
  tasks: StudyTask[];
  exams: UpcomingExam[];
  attempts: ExamAttempt[];
  boards: Partial<Record<ConceptId, BoardState>>;
  completedLessons: ConceptId[];
  learnerJournal?: import("./personalization/contracts").Journal;
  liveBoards?: Record<string, import('./whiteboard/live-context').LiveBoardRecord>;
  liveReflections?: Record<string, import('./whiteboard/live-reflection').LiveReflection>;
}
export interface ConceptInsight {
  conceptId: ConceptId;
  status: "unseen" | "exploring" | "developing" | "independent";
  independentCorrect: number;
  attempts: number;
  supportedCorrect: number;
  accuracy: number | null;
  retention: "not-observed" | "needs-review" | "evidence-of-recall";
  explanation: string;
}

export const conceptIdSchema = z.enum([
  "quadratic-roots",
  "linear-equations",
  "equivalent-fractions",
]);
export const sourceIdSchema = z.string().min(1).max(100);
export const grantRequestSchema = z
  .object({
    purpose: z.literal("tutoring"),
    conceptId: conceptIdSchema,
    consent: z.literal(true),
  })
  .strict();
export const tutorRequestSchema = z
  .object({
    grantId: z.string().uuid(),
    conceptId: conceptIdSchema,
    question: z.string().trim().min(1).max(2500),
    context: z.string().max(6000).default(""),
    language: z.enum(["en", "hi"]).default("en"),
  })
  .strict();
export const tutorAnswerSchema = z
  .object({
    answer: z.string().min(1).max(6000),
    sourceIds: z.array(sourceIdSchema).min(1).max(8),
    uncertainty: z.enum(["supported", "insufficient-evidence"]),
    suggestedNextStep: z.string().max(500),
  })
  .strict();
export type TutorAnswer = z.infer<typeof tutorAnswerSchema>;
export interface VaultEnvelope {
  version: 1;
  algorithm: "AES-GCM";
  iv: string;
  ciphertext: string;
}
export interface VaultHeader {
  version: 1;
  salt: string;
  iterations: number;
  wrappedKey: VaultEnvelope;
  recoveryWrappedKey: VaultEnvelope;
}
export interface VaultFile {
  format: "tutango-vault";
  version: 1;
  header: VaultHeader;
  payload: VaultEnvelope;
  exportedAt: string;
}
