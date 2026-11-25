// A small single-line stroke alphabet for mathematical notation. These are pen
// trajectories, not outlines of a font. Prose retains an accessible text layer.
const glyphs: Record<string, string[]> = {
  "0": ["M4 2C-1 7 0 21 6 22C13 23 14 3 8 2C6 1 5 1 4 2"],
  "1": ["M2 7L7 2L6 22", "M1 22L12 22"],
  "2": ["M1 6C4-1 13 1 12 7C11 12 4 17 1 22L13 22"],
  "3": ["M1 4C8-1 14 2 11 7L6 11C16 10 15 22 7 22L1 20"],
  "4": ["M10 1L0 15L14 15", "M10 8L9 23"],
  "5": ["M13 2L3 2L2 11C17 6 17 25 3 22L0 20"],
  "6": ["M12 2C0 4-1 24 8 22C17 21 13 9 5 12L1 15"],
  "7": ["M0 2L14 2L5 23"],
  "8": ["M6 11C-6 1 14-4 13 5C12 10-2 13 1 20C6 28 20 17 6 11"],
  "9": ["M12 12C-1 19-2 2 7 2C18 1 13 18 5 23"],
  x: ["M1 7L12 22", "M13 6L1 22"],
  a: ["M11 12C5 3-2 17 3 21C8 25 12 10 11 9L10 22L15 21"],
  b: ["M4 1L2 22", "M3 13C16 1 17 22 4 22"],
  "+": ["M0 12L15 12", "M8 5L8 20"],
  "−": ["M0 12L15 12"],
  "-": ["M0 12L15 12"],
  "=": ["M0 9L15 9", "M0 16L15 16"],
  "×": ["M1 6L14 20", "M14 6L1 20"],
  "÷": ["M0 12L15 12", "M7 5L8 5", "M7 20L8 20"],
  "/": ["M13 0L0 24"],
  "(": ["M9 0C-1 7-1 20 8 25"],
  ")": ["M2 0C12 7 12 20 2 25"],
  "?": ["M0 5C4-2 15 0 12 7L6 13L6 16", "M6 22L6 23"],
  "✓": ["M0 14L5 20L16 1"],
  "→": ["M0 12L18 12", "M12 5L19 12L12 19"],
};
export default function Handwriting({
  text,
  x,
  y,
  size = 36,
  color = "currentColor",
  animated = false,
}: {
  text: string;
  x: number;
  y: number;
  size?: number;
  color?: string;
  animated?: boolean;
}) {
  const supported = [...text].every((c) => c === " " || c === "²" || glyphs[c]);
  if (!supported)
    return (
      <text
        x={x}
        y={y + size}
        fontFamily="Caveat, cursive"
        fontSize={size + 5}
        fill={color}
      >
        {text}
      </text>
    );
  let offset = 0,
    index = 0;
  const scale = size / 26;
  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      role="img"
      aria-label={text}
    >
      <title>{text}</title>
      {[...text].map((c, i) => {
        const pos = offset;
        offset += c === " " ? 9 : c === "²" ? 11 : 19;
        if (c === " ") return null;
        const squared = c === "²";
        const paths = glyphs[squared ? "2" : c];
        return (
          <g
            key={i}
            transform={`translate(${pos} ${squared ? -7 : 0}) ${squared ? "scale(.6)" : ""}`}
          >
            {paths.map((d, j) => (
              <path
                key={j}
                d={d}
                fill="none"
                stroke={color}
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength="1"
                className={animated ? "ink-path" : ""}
                style={{ animationDelay: `${index++ * 0.09}s` }}
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}
