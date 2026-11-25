import type { Lesson, ConceptId, SourceRef } from "./types";

const derivation: SourceRef = {
  id: "tutango-math-derivations-v1",
  title: "Checked mathematical derivations",
  url: "https://ncert.nic.in/textbook.php",
  publisher: "Tutango original examples · arithmetic checked in tests",
  verification: "mathematical-derivation",
};
const ncert: SourceRef = {
  id: "ncert-math-reference",
  title: "NCERT official textbook catalogue",
  url: "https://ncert.nic.in/textbook.php",
  publisher: "NCERT · reference catalogue",
  verification: "official-reference",
};

export const lessons: Lesson[] = [
  {
    id: "quadratic-roots",
    title: "Quadratic equations",
    subtitle: "Find the roots. See the bigger picture.",
    subject: "Mathematics",
    grade: 10,
    chapter: "Algebra",
    minutes: 12,
    color: "mint",
    symbol: "x²",
    sources: [derivation, ncert],
    summary: [
      "A root is a value that makes the expression equal to zero.",
      "Factor x² − 5x + 6 as (x − 2)(x − 3).",
      "A product is zero when at least one factor is zero.",
      "Substitute each answer into the original equation to check it.",
    ],
    beats: [
      {
        id: "q1",
        title: "A question with two answers",
        speech: {
          en: "Let’s make quadratic equations feel a little more familiar. A root is simply a value of x that makes this expression equal to zero. Today, we will find two of them.",
          hi: "आइए द्विघात समीकरण को समझें। मूल, x का वह मान है जिससे यह व्यंजक शून्य हो जाता है। आज हम इसके दो मूल खोजेंगे।",
        },
        lines: ["x² − 5x + 6 = 0"],
        emphasis: "What could x be?",
        diagram: "quadratic",
      },
      {
        id: "q2",
        title: "Look for a pattern",
        speech: {
          en: "Instead of guessing, let’s turn the expression into two brackets. We need two numbers that multiply to positive six and add to negative five.",
          hi: "अनुमान लगाने के बजाय दो गुणनखंड खोजते हैं। हमें दो संख्याएँ चाहिए जिनका गुणनफल छह और योग ऋण पाँच हो।",
        },
        lines: ["x² − 5x + 6 = 0", "a × b = 6", "a + b = −5"],
        emphasis: "A product of 6. A sum of −5.",
      },
      {
        id: "q3",
        title: "The pieces fit",
        speech: {
          en: "Negative two and negative three fit both conditions. Their product is six, and their sum is negative five. So our expression becomes x minus two, multiplied by x minus three.",
          hi: "ऋण दो और ऋण तीन दोनों शर्तें पूरी करते हैं। इसलिए व्यंजक को x घटा दो और x घटा तीन के गुणनफल के रूप में लिख सकते हैं।",
        },
        lines: ["(−2) × (−3) = 6", "(−2) + (−3) = −5", "(x − 2)(x − 3) = 0"],
        emphasis: "Same expression. A more useful form.",
      },
      {
        id: "q4",
        title: "One of the brackets must be zero",
        speech: {
          en: "If two numbers multiply to zero, at least one must be zero. That gives us two small equations. x minus two equals zero, or x minus three equals zero.",
          hi: "यदि दो संख्याओं का गुणनफल शून्य है, तो उनमें से कम से कम एक शून्य होगी। इसलिए x घटा दो बराबर शून्य, या x घटा तीन बराबर शून्य।",
        },
        lines: [
          "(x − 2)(x − 3) = 0",
          "x − 2 = 0    or    x − 3 = 0",
          "x = 2    or    x = 3",
        ],
        emphasis: "These are our two roots.",
        diagram: "quadratic",
      },
      {
        id: "q5",
        title: "Let’s check our thinking",
        speech: {
          en: "A good answer should survive a check. Put two into the original expression: four minus ten plus six equals zero. Now you try. What does the expression become when x is three?",
          hi: "उत्तर की जाँच करें। दो रखने पर चार घटा दस जोड़ छह शून्य है। अब तीन रखकर देखें। व्यंजक का मान क्या होगा?",
        },
        lines: ["x = 2  →  4 − 10 + 6 = 0 ✓", "x = 3  →  9 − 15 + 6 = ?"],
        question: {
          prompt: "When x = 3, what is x² − 5x + 6?",
          answer: "0",
          explanation: "3² − 5 × 3 + 6 = 9 − 15 + 6 = 0. Both roots check out.",
        },
      },
      {
        id: "q6",
        title: "Take the idea with you",
        speech: {
          en: "You have seen the whole path: recognise the pattern, factor the expression, set each factor to zero, and check. On the graph, the roots are exactly where the curve crosses the horizontal axis.",
          hi: "हमने व्यंजक के गुणनखंड बनाए, हर गुणनखंड को शून्य रखा और उत्तर जाँचा। ग्राफ में मूल वे स्थान हैं जहाँ वक्र क्षैतिज अक्ष को काटता है।",
        },
        lines: [
          "Recognise → Factor → Solve → Check",
          "x² − 5x + 6 = (x − 2)(x − 3)",
          "Our roots: 2 and 3",
        ],
        emphasis: "Understanding grows one connection at a time.",
        diagram: "quadratic",
      },
    ],
  },
  {
    id: "linear-equations",
    title: "Keeping equations balanced",
    subtitle: "A simple idea that makes algebra click.",
    subject: "Mathematics",
    grade: 8,
    chapter: "Algebra foundations",
    minutes: 9,
    color: "lavender",
    symbol: "2x",
    sources: [derivation, ncert],
    summary: [
      "An equation states that two expressions are equal.",
      "Doing the same operation to both sides preserves equality.",
      "For 2x + 3 = 11, subtract 3, then divide by 2.",
      "The solution x = 4 checks: 2 × 4 + 3 = 11.",
    ],
    beats: [
      {
        id: "l1",
        title: "Think of a balance",
        speech: {
          en: "An equation is like a balanced scale. Both sides have the same value. Our job is to find x while keeping that balance.",
          hi: "समीकरण एक संतुलित तराजू जैसा है। दोनों पक्षों का मान समान होता है। संतुलन बनाए रखते हुए x का मान खोजते हैं।",
        },
        lines: ["2x + 3 = 11"],
        diagram: "balance",
        emphasis: "Whatever we do, we do to both sides.",
      },
      {
        id: "l2",
        title: "Give x a little room",
        speech: {
          en: "First, remove the extra three. Subtract three from both sides. On the left, three minus three disappears. On the right, eleven minus three is eight.",
          hi: "पहले दोनों पक्षों से तीन घटाएँ। बाईं ओर तीन घटा तीन शून्य है। दाईं ओर ग्यारह घटा तीन आठ है।",
        },
        lines: ["2x + 3 − 3 = 11 − 3", "2x = 8"],
        emphasis: "The balance stays equal.",
      },
      {
        id: "l3",
        title: "Find one x",
        speech: {
          en: "Two lots of x make eight. Divide both sides by two to find one x. That gives us x equals four.",
          hi: "दो x का मान आठ है। एक x का मान जानने के लिए दोनों पक्षों को दो से भाग दें। x बराबर चार मिलता है।",
        },
        lines: ["2x ÷ 2 = 8 ÷ 2", "x = 4"],
        diagram: "balance",
      },
      {
        id: "l4",
        title: "Try the check",
        speech: {
          en: "Put four back into the original equation. What is two times four plus three?",
          hi: "मूल समीकरण में चार रखें। दो गुणा चार जोड़ तीन कितना है?",
        },
        lines: ["2 × 4 + 3 = ?"],
        question: {
          prompt: "What is 2 × 4 + 3?",
          answer: "11",
          explanation:
            "2 × 4 + 3 = 8 + 3 = 11, equal to the original right-hand side.",
        },
      },
      {
        id: "l5",
        title: "One principle, many equations",
        speech: {
          en: "The principle is always the same: keep both sides equal. Work backwards through the operations around x, and check your result.",
          hi: "मूल विचार यही है: दोनों पक्षों को बराबर रखें। x के आसपास की संक्रियाओं को उलटे क्रम में हटाएँ और उत्तर जाँचें।",
        },
        lines: [
          "2x + 3 = 11 → 2x = 8 → x = 4",
          "Undo addition. Undo multiplication. Check.",
        ],
        emphasis: "You can explain why every step works.",
      },
    ],
  },
  {
    id: "equivalent-fractions",
    title: "Fractions that belong together",
    subtitle: "Different numbers. The same amount.",
    subject: "Mathematics",
    grade: 6,
    chapter: "Number sense",
    minutes: 8,
    color: "peach",
    symbol: "½",
    sources: [derivation, ncert],
    summary: [
      "Equivalent fractions represent the same amount.",
      "Multiplying numerator and denominator by the same nonzero number preserves value.",
      "1/2 = 2/4 = 3/6.",
      "Simplify by dividing the numerator and denominator by their greatest common factor.",
    ],
    beats: [
      {
        id: "f1",
        title: "One whole, two ways",
        speech: {
          en: "Imagine sharing the same-sized whole. One out of two equal pieces is one half. Two out of four equal pieces is also one half.",
          hi: "एक ही आकार की पूरी वस्तु सोचें। दो बराबर भागों में से एक आधा है। चार बराबर भागों में से दो भी आधा है।",
        },
        lines: ["1/2 = 2/4"],
        diagram: "fractions",
        emphasis: "More pieces does not have to mean more amount.",
      },
      {
        id: "f2",
        title: "Change both numbers together",
        speech: {
          en: "Multiply the top and bottom by the same nonzero number. The fraction changes its appearance, but its value stays the same.",
          hi: "अंश और हर को एक ही अशून्य संख्या से गुणा करें। भिन्न का रूप बदलता है, लेकिन मान वही रहता है।",
        },
        lines: ["(1 × 2) / (2 × 2) = 2/4", "(1 × 3) / (2 × 3) = 3/6"],
        emphasis: "The same change on top and bottom.",
      },
      {
        id: "f3",
        title: "Go in the other direction",
        speech: {
          en: "We can simplify too. Both six and eight can be divided by two. So six eighths is three quarters.",
          hi: "सरल भी कर सकते हैं। छह और आठ दोनों को दो से भाग दे सकते हैं। इसलिए छह बटे आठ, तीन बटे चार के बराबर है।",
        },
        lines: ["6/8 = (6 ÷ 2) / (8 ÷ 2)", "6/8 = 3/4"],
      },
      {
        id: "f4",
        title: "Your turn",
        speech: {
          en: "If we split each of the two pieces into four smaller pieces, one half becomes how many eighths? Enter just the numerator.",
          hi: "यदि दोनों भागों को चार-चार छोटे भागों में बाँटें, तो आधा कितने आठवें भाग होंगे? केवल अंश लिखें।",
        },
        lines: ["1/2 = ?/8"],
        question: {
          prompt: "Complete 1/2 = ?/8. Enter the missing numerator.",
          answer: "4",
          explanation: "Multiply numerator and denominator by 4: 1/2 = 4/8.",
        },
      },
      {
        id: "f5",
        title: "Same value, different view",
        speech: {
          en: "The numbers describe the size of the pieces and how many we have. Equivalent fractions let us describe the same amount in different ways.",
          hi: "समतुल्य भिन्न एक ही मात्रा को अलग-अलग तरीकों से व्यक्त करती हैं।",
        },
        lines: ["1/2 = 2/4 = 3/6 = 4/8"],
        diagram: "fractions",
        emphasis: "The amount is what matters.",
      },
    ],
  },
];
export function getLesson(id: ConceptId): Lesson {
  const lesson = lessons.find((l) => l.id === id);
  if (!lesson) throw new Error("Unknown lesson");
  return lesson;
}
export const subjectCatalogue = [
  {
    name: "Mathematics",
    symbol: "∑",
    color: "mint",
    description: "Patterns, problems, possibilities.",
  },
  {
    name: "Science",
    symbol: "⚗",
    color: "peach",
    description: "Make sense of the world around you.",
  },
  {
    name: "Social Science",
    symbol: "◎",
    color: "lavender",
    description: "People, places, and perspectives.",
  },
  {
    name: "English",
    symbol: "Aa",
    color: "sky",
    description: "Find meaning. Find your voice.",
  },
  {
    name: "Hindi",
    symbol: "अ",
    color: "rose",
    description: "भाषा के साथ सोच का विस्तार।",
  },
  {
    name: "Computer Science",
    symbol: "</>",
    color: "sand",
    description: "Turn a little logic into big ideas.",
  },
];
