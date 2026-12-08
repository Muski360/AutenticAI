import { Img, staticFile } from "remotion";
import type { CSSProperties } from "react";

export function Brand({ style }: { style?: CSSProperties }) {
  return (
    <div className="brand-lockup" style={style}>
      <Img
        src={staticFile("autenticai-lockup-horizontal-white-cyan.png")}
        alt="AutenticAI"
        draggable={false}
      />
    </div>
  );
}

// Traçados usados na interface web original.
const paths = {
  arrow: "M5 19 19 5M7 5h12v12",
  right: "M4 12h16m-7-7 7 7-7 7",
  plus: "M12 5v14M5 12h14",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8",
  image: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm16 12-5-5L5 21M10 8.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
  lock: "M6 10h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zm2 0V7a4 4 0 0 1 8 0v3",
  shield: "m12 22 1.5-.6C19.4 19 21 15.9 21 11V5l-9-3-9 3v6c0 4.9 1.6 8 7.5 10.4zM8 12l3 3 5-6",
  check: "m5 12 4 4L19 6",
  cross: "m6 6 12 12M18 6 6 18",
  mixed: "M4 8h15m-3-3 3 3-3 3M20 16H5m3-3-3 3 3 3",
  question: "M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.4-1.5 2.4M12 18h.01",
  scan: "M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3m13 5h3a2 2 0 0 0 2-2v-3M3 12h18",
  effort: "M4 16a8 8 0 1 1 16 0M12 16l4-5M4 19h16",
  down: "m6 9 6 6 6-6",
  browser: "M3 4h18v16H3zM3 9h18m-12 0v11",
  phone: "M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm4 16h2",
  reload: "M20 7v5h-5m5 0a8 8 0 1 0-2 5",
  puzzle: "M3 11V5h5V4a2 2 0 1 1 4 0v1h5v5h1a2 2 0 1 1 0 4h-1v5h-5v-1a2 2 0 0 0-4 0v1H3v-5h1a1.5 1.5 0 0 0 0-3Z",
  more: "M12 5h.01M12 12h.01M12 19h.01",
  minimize: "M6 12h12",
  restore: "M5 5h14v14H5z",
  account: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm-9 8a6 6 0 0 1 12 0",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="glyph" width="24" height="24" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
