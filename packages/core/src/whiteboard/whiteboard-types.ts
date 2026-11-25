export type IntroducedTerm = { term: string; meaning: string; definedBy: string };
export type CheckIn = { type: 'predict' | 'next_step' | 'explain_back'; expectedSteps?:number; smallerPrompt: string };
export type SpokenCue = { startAt: string; finishBy: string };
export type BoardReference = { targetId?: string; actionId?: string; blockIndex?: number };
export type TeachingAction = {
  rhetorical?: boolean;
  id?: string; kind: string; speech: string;
  board?: { blocks: { type: string; style?: string; role?: string; text?: string;
    commands?: unknown[]; anchorTargetId?: string | null; cue?: SpokenCue | null;
    appendTo?: BoardReference | null }[] } | null;
  emphasis?: string; terms?: IntroducedTerm[]; checkIn?: CheckIn | null;
  focus?: (BoardReference & { at?: string }) | null;
};
