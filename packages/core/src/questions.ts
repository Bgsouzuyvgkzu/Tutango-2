import type { ConceptId, PracticeQuestion } from "./types";

/** Authored numeric families, not adaptive exam coverage or transfer assessment. */
export function generateQuestions(
  conceptId: ConceptId,
  count = 5,
  seed = 1,
): PracticeQuestion[] {
  const pool: PracticeQuestion[] = [];
  if (conceptId === "linear-equations") {
    for (let x = 1; x <= 12; x++)
      for (let a = 2; a <= 8; a++)
        for (let b = 1; b <= 15; b++) {
          const c = a * x + b;
          pool.push({
            id: `linear:${a}:${b}:${x}`,
            conceptId,
            prompt: `Solve for x: ${a}x + ${b} = ${c}`,
            answer: String(x),
            explanation: `Subtract ${b} from both sides: ${a}x = ${c - b}. Divide by ${a}: x = ${x}. Check: ${a} × ${x} + ${b} = ${c}.`,
            marks: 2,
          });
        }
  } else if (conceptId === "equivalent-fractions") {
    for (let n = 1; n <= 5; n++)
      for (let d = n + 1; d <= n + 6; d++)
        for (let k = 2; k <= 6; k++)
          pool.push({
            id: `fraction:${n}:${d}:${k}`,
            conceptId,
            prompt: `Complete the equivalent fraction: ${n}/${d} = ?/${d * k}. Enter the numerator.`,
            answer: String(n * k),
            explanation: `The denominator was multiplied by ${k}. Multiply the numerator by the same number: ${n} × ${k} = ${n * k}.`,
            marks: 1,
          });
  } else if (conceptId === "quadratic-roots") {
    for (let a = 1; a <= 8; a++)
      for (let b = a + 1; b <= a + 5; b++)
        pool.push({
          id: `quadratic:${a}:${b}`,
          conceptId,
          prompt: `The roots of x² − ${a + b}x + ${a * b} = 0 are ${a} and one other number. What is the other root?`,
          answer: String(b),
          explanation: `Factor the expression: (x − ${a})(x − ${b}) = 0. The roots are ${a} and ${b}. Check: ${b * b} − ${(a + b) * b} + ${a * b} = 0.`,
          marks: 2,
        });
  } else throw new Error("Unknown question family.");
  let state = seed >>> 0;
  for (let i = pool.length - 1; i > 0; i--) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const j = Math.floor((state / 4294967296) * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(
    0,
    Number.isFinite(count) ? Math.min(20, Math.max(1, Math.floor(count))) : 5,
  );
}
