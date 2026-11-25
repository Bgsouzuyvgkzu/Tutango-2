import { useId } from "react";
export default function Kiro({
  size = 160,
  mood = "happy",
  className = "",
}: {
  size?: number;
  mood?: "happy" | "thinking" | "resting";
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      className={`kiro ${className}`}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role="img"
      aria-label={`Kiro, your ${mood === "resting" ? "resting" : "friendly"} learning companion`}
    >
      <defs>
        <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#62c9b6" />
          <stop offset="1" stopColor="#218e80" />
        </linearGradient>
        <linearGradient id={`${uid}-belly`} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#effce0" />
          <stop offset="1" stopColor="#c7ead6" />
        </linearGradient>
      </defs>
      <ellipse cx="103" cy="180" rx="55" ry="9" fill="#184e4512" />
      <path d="M147 133q37-16 35 10t-36 17" fill="#218e80" />
      <path d="M62 72Q27 50 39 20Q72 26 80 62" fill="#3cae99" />
      <path d="M45 32Q43 50 62 61L66 48Z" fill="#a9e4c3" />
      <path d="M126 59Q138 19 163 21Q175 58 144 77" fill="#3cae99" />
      <path d="M139 53L156 34Q159 52 144 63Z" fill="#a9e4c3" />
      <path
        d="M53 123Q42 154 53 174Q66 186 84 174L94 164H115L124 174Q145 184 153 167Q160 149 149 122"
        fill="#268e7e"
      />
      <path
        d="M44 99Q39 59 74 49Q90 40 105 49Q143 41 157 76Q174 113 148 145Q130 165 99 165Q62 164 47 138Z"
        fill={`url(#${uid}-body)`}
      />
      <path
        d="M82 52Q83 32 106 27Q102 38 109 46Q114 33 128 36Q120 53 104 56"
        fill="#339e89"
      />
      <ellipse cx="102" cy="131" rx="35" ry="29" fill={`url(#${uid}-belly)`} />
      {mood === "resting" ? (
        <g fill="none" stroke="#143f36" strokeWidth="4" strokeLinecap="round">
          <path d="M65 91q9 9 17 0M119 91q9 9 17 0" />
        </g>
      ) : (
        <g>
          <ellipse cx="76" cy="90" rx="7" ry="10" fill="#183d34" />
          <ellipse cx="127" cy="90" rx="7" ry="10" fill="#183d34" />
          <circle cx="78" cy="87" r="2.2" fill="white" />
          <circle cx="129" cy="87" r="2.2" fill="white" />
        </g>
      )}
      <ellipse cx="61" cy="106" rx="10" ry="5" fill="#de9b8666" />
      <ellipse cx="141" cy="106" rx="10" ry="5" fill="#de9b8666" />
      <path
        d={mood === "thinking" ? "M96 108q7-3 12 0" : "M93 106q9 12 19 0"}
        fill="none"
        stroke="#194f40"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path d="M51 120Q27 107 30 131Q34 146 57 144" fill="#4db5a0" />
      <path d="M149 117Q174 102 172 124Q172 138 148 140" fill="#4db5a0" />
      <path d="M102 121l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z" fill="#edb949" />
      <path d="M169 63l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#f1bd5b" />
    </svg>
  );
}
