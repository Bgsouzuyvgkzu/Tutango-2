import type { ConceptId, Language, SourceRef } from "./types";

export type CurriculumReviewStatus =
  | "engineering-review-ready"
  | "subject-reviewed"
  | "bilingual-reviewed";

export interface CurriculumPrerequisite {
  id: string;
  label: Record<Language, string>;
  reason: Record<Language, string>;
  required: boolean;
}

export interface CurriculumClaim {
  id: string;
  statement: Record<Language, string>;
  conditions: Record<Language, string>[];
  sourceIds: string[];
  sourceLocator: string;
}

export interface CurriculumTaskFamily {
  id: string;
  kind: "mechanism" | "procedure" | "error-analysis" | "transfer";
  purpose: Record<Language, string>;
}

export interface CurriculumTask {
  id: string;
  familyId: string;
  prompt: Record<Language, string>;
  prerequisiteIds: string[];
  claimIds: string[];
  expected:
    | { kind: "exact"; value: string; explanation: Record<Language, string> }
    | { kind: "rubric"; criteria: Record<Language, string>[] };
  answerExposure: "private-rubric";
}

export interface CurriculumPack {
  id: string;
  version: number;
  conceptId: ConceptId;
  subject: string;
  grade: number;
  coverage: {
    board: "CBSE";
    slice: string;
    officialEditionVerified: boolean;
    excludedClaims: string[];
  };
  review: {
    status: CurriculumReviewStatus;
    completed: string[];
    requiredApprovals: string[];
  };
  sources: (SourceRef & { usage: string })[];
  prerequisites: CurriculumPrerequisite[];
  claims: CurriculumClaim[];
  taskFamilies: CurriculumTaskFamily[];
  tasks: CurriculumTask[];
}

const derivation: SourceRef & { usage: string } = {
  id: "tutango-linear-equations-derivations-v1",
  title: "Checked one-variable linear-equation derivations",
  url: "https://github.com/Bgsouzuyvgkzu/Tutango-2/blob/9f26bce2cd0f09f1b54f6bd4a5bb8422877abae2/packages/core/src/curriculum.ts",
  publisher: "Tutango original examples · arithmetic checked in tests",
  verification: "mathematical-derivation",
  usage:
    "Supports only the explicit algebraic claims and worked task keys in this pack.",
};

const catalogue: SourceRef & { usage: string } = {
  id: "ncert-math-reference",
  title: "NCERT official textbook catalogue",
  url: "https://ncert.nic.in/textbook.php",
  publisher: "NCERT · reference catalogue",
  verification: "official-reference",
  usage:
    "Catalogue reference only. It does not establish chapter wording, edition coverage, or approval.",
};

export const linearEquationsCurriculumPack = {
  id: "cbse-grade-8-linear-equations-v1",
  version: 1,
  conceptId: "linear-equations",
  subject: "Mathematics",
  grade: 8,
  coverage: {
    board: "CBSE",
    slice:
      "One-variable linear equations with integer coefficients: equality, inverse operations, solving, checking, error analysis, and a first variable-on-both-sides transfer task.",
    officialEditionVerified: false,
    excludedClaims: [
      "Complete NCERT chapter or edition coverage",
      "Expert subject approval",
      "Hindi pedagogical review",
      "Learning effectiveness",
    ],
  },
  review: {
    status: "engineering-review-ready",
    completed: [
      "Arithmetic keys checked deterministically",
      "Source and claim links checked structurally",
      "English and Hindi task text present",
      "Private task keys excluded from the live curriculum brief",
    ],
    requiredApprovals: [
      "Mathematics subject expert",
      "Hindi language and pedagogy reviewer",
      "Current NCERT edition and chapter mapping",
    ],
  },
  sources: [derivation, catalogue],
  prerequisites: [
    {
      id: "meaning-of-equality",
      label: { en: "Meaning of equality", hi: "बराबरी का अर्थ" },
      reason: {
        en: "Both expressions name the same value; an equation is not an instruction to calculate only one side.",
        hi: "दोनों व्यंजक एक ही मान बताते हैं; समीकरण केवल एक पक्ष की गणना का निर्देश नहीं है।",
      },
      required: true,
    },
    {
      id: "integer-arithmetic",
      label: { en: "Integer arithmetic", hi: "पूर्णांक गणना" },
      reason: {
        en: "Solving may require adding, subtracting, multiplying, or dividing signed integers.",
        hi: "हल करने में धन और ऋण पूर्णांकों को जोड़ना, घटाना, गुणा या भाग देना पड़ सकता है।",
      },
      required: true,
    },
    {
      id: "inverse-operations",
      label: { en: "Inverse operations", hi: "विलोम संक्रियाएँ" },
      reason: {
        en: "An operation can be undone while the same valid change preserves both sides.",
        hi: "किसी संक्रिया को उलटा जा सकता है और वही वैध बदलाव दोनों पक्षों की बराबरी बनाए रखता है।",
      },
      required: true,
    },
  ],
  claims: [
    {
      id: "same-operation-preserves-equality",
      statement: {
        en: "Applying the same valid operation to equal quantities preserves equality.",
        hi: "बराबर राशियों पर एक ही वैध संक्रिया करने से बराबरी बनी रहती है।",
      },
      conditions: [
        {
          en: "Division uses a known nonzero divisor.",
          hi: "भाग देते समय भाजक का अशून्य होना ज्ञात हो।",
        },
      ],
      sourceIds: ["tutango-linear-equations-derivations-v1"],
      sourceLocator: "linear-equations beats l1-l3",
    },
    {
      id: "inverse-operations-isolate-variable",
      statement: {
        en: "Inverse operations can isolate the variable without changing the solution set when equality is preserved.",
        hi: "बराबरी बनाए रखते हुए विलोम संक्रियाएँ चर को अलग कर सकती हैं और हल-समुच्चय नहीं बदलता।",
      },
      conditions: [
        {
          en: "Each transformation must be reversible under the stated conditions.",
          hi: "दी गई शर्तों में हर रूपांतरण को उलटना संभव होना चाहिए।",
        },
      ],
      sourceIds: ["tutango-linear-equations-derivations-v1"],
      sourceLocator: "linear-equations beats l2-l3",
    },
    {
      id: "substitution-checks-solution",
      statement: {
        en: "Substituting a proposed value into the original equation checks whether it is a solution.",
        hi: "प्रस्तावित मान को मूल समीकरण में रखने से जाँचा जा सकता है कि वह हल है या नहीं।",
      },
      conditions: [],
      sourceIds: ["tutango-linear-equations-derivations-v1"],
      sourceLocator: "linear-equations beats l4-l5",
    },
  ],
  taskFamilies: [
    {
      id: "equality-mechanism",
      kind: "mechanism",
      purpose: {
        en: "Explain why a transformation preserves equality.",
        hi: "समझाएँ कि रूपांतरण बराबरी क्यों बनाए रखता है।",
      },
    },
    {
      id: "solve-and-check",
      kind: "procedure",
      purpose: {
        en: "Solve a new equation and verify the result in the original.",
        hi: "नया समीकरण हल करें और मूल समीकरण में उत्तर जाँचें।",
      },
    },
    {
      id: "locate-invalid-step",
      kind: "error-analysis",
      purpose: {
        en: "Identify the first equality-breaking step and repair it.",
        hi: "बराबरी तोड़ने वाला पहला कदम पहचानें और सुधारें।",
      },
    },
    {
      id: "variables-both-sides",
      kind: "transfer",
      purpose: {
        en: "Extend the equality principle to an equation with variables on both sides.",
        hi: "बराबरी के सिद्धांत को दोनों पक्षों में चर वाले समीकरण पर लागू करें।",
      },
    },
  ],
  tasks: [
    {
      id: "mechanism-subtract-both-sides",
      familyId: "equality-mechanism",
      prompt: {
        en: "Why does subtracting 7 from both sides of x + 7 = 19 preserve the equality?",
        hi: "x + 7 = 19 के दोनों पक्षों से 7 घटाने पर बराबरी क्यों बनी रहती है?",
      },
      prerequisiteIds: ["meaning-of-equality", "inverse-operations"],
      claimIds: ["same-operation-preserves-equality"],
      expected: {
        kind: "rubric",
        criteria: [
          {
            en: "States that the two sides begin with the same value.",
            hi: "बताता है कि दोनों पक्ष शुरू में एक ही मान रखते हैं।",
          },
          {
            en: "Explains that the same subtraction changes both equal values equally.",
            hi: "समझाता है कि एक ही घटाव दोनों बराबर मानों को समान रूप से बदलता है।",
          },
        ],
      },
      answerExposure: "private-rubric",
    },
    {
      id: "solve-three-x-plus-five",
      familyId: "solve-and-check",
      prompt: {
        en: "Solve 3x + 5 = 20 and check your value in the original equation.",
        hi: "3x + 5 = 20 हल करें और अपना मान मूल समीकरण में जाँचें।",
      },
      prerequisiteIds: ["integer-arithmetic", "inverse-operations"],
      claimIds: [
        "inverse-operations-isolate-variable",
        "substitution-checks-solution",
      ],
      expected: {
        kind: "exact",
        value: "5",
        explanation: {
          en: "Subtract 5 to get 3x = 15, divide by 3, then check 3 × 5 + 5 = 20.",
          hi: "5 घटाने पर 3x = 15, फिर 3 से भाग देने पर x = 5; जाँच: 3 × 5 + 5 = 20।",
        },
      },
      answerExposure: "private-rubric",
    },
    {
      id: "repair-unequal-subtraction",
      familyId: "locate-invalid-step",
      prompt: {
        en: "A learner changes 4x + 7 = 19 into 4x = 13. Locate the first invalid step and repair it.",
        hi: "एक विद्यार्थी 4x + 7 = 19 को 4x = 13 लिखता है। पहला गलत कदम पहचानें और सुधारें।",
      },
      prerequisiteIds: ["integer-arithmetic", "meaning-of-equality"],
      claimIds: ["same-operation-preserves-equality"],
      expected: {
        kind: "rubric",
        criteria: [
          {
            en: "Notes that subtracting 7 from 19 gives 12, not 13.",
            hi: "बताता है कि 19 में से 7 घटाने पर 12 मिलता है, 13 नहीं।",
          },
          {
            en: "Continues from 4x = 12 to x = 3 and checks the original.",
            hi: "4x = 12 से x = 3 निकालता है और मूल समीकरण जाँचता है।",
          },
        ],
      },
      answerExposure: "private-rubric",
    },
    {
      id: "transfer-variable-both-sides",
      familyId: "variables-both-sides",
      prompt: {
        en: "Solve 5(x − 2) = 3x + 6 and explain why your first equality-preserving move is valid.",
        hi: "5(x − 2) = 3x + 6 हल करें और समझाएँ कि बराबरी बनाए रखने वाला आपका पहला कदम वैध क्यों है।",
      },
      prerequisiteIds: [
        "integer-arithmetic",
        "meaning-of-equality",
        "inverse-operations",
      ],
      claimIds: [
        "same-operation-preserves-equality",
        "substitution-checks-solution",
      ],
      expected: {
        kind: "exact",
        value: "8",
        explanation: {
          en: "Expand to 5x − 10 = 3x + 6, subtract 3x from both sides, add 10 to both sides, and check x = 8.",
          hi: "5x − 10 = 3x + 6 करें, दोनों पक्षों से 3x घटाएँ, दोनों में 10 जोड़ें और x = 8 की जाँच करें।",
        },
      },
      answerExposure: "private-rubric",
    },
  ],
} satisfies CurriculumPack;

export const curriculumPacks: readonly CurriculumPack[] = [
  linearEquationsCurriculumPack,
];

export function getCurriculumPack(
  conceptId: ConceptId,
  grade?: number,
): CurriculumPack | undefined {
  return curriculumPacks.find(
    (pack) => pack.conceptId === conceptId && (grade === undefined || pack.grade === grade),
  );
}

/** A safe foreground brief: private task prompts, keys, and rubrics stay server-side. */
export function curriculumBrief(conceptId: ConceptId, grade?: number) {
  const pack = getCurriculumPack(conceptId, grade);
  if (!pack) return undefined;
  return {
    packId: pack.id,
    version: pack.version,
    coverage: pack.coverage,
    review: pack.review,
    sources: pack.sources.map(
      ({ id, title, publisher, verification, usage }) => ({
        id,
        title,
        publisher,
        verification,
        usage,
      }),
    ),
    prerequisites: pack.prerequisites,
    claims: pack.claims,
    taskFamilies: pack.taskFamilies,
  };
}
