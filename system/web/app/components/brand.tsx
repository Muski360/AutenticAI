import Image from "next/image";
import type { ReactNode } from "react";

const glyphs = {
  arrow: <path d="M5 19 19 5M7 5h12v12"/>,
  right: <path d="M4 12h16m-7-7 7 7-7 7"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  file: <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8"/>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  logout: <path d="M14 8V4H4v16h10v-4m-5-4h12m-4-4 4 4-4 4"/>,
  lock: <><rect x="4" y="10" width="16" height="12" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  shield: <path d="m12 22 1.5-.6C19.4 19 21 15.9 21 11V5l-9-3-9 3v6c0 4.9 1.6 8 7.5 10.4zM8 12l3 3 5-6"/>,
  check: <path d="m5 12 4 4L19 6"/>,
  cross: <path d="m6 6 12 12M18 6 6 18"/>,
  mixed: <path d="M4 8h15m-3-3 3 3-3 3M20 16H5m3-3-3 3 3 3"/>,
  question: <><path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.4-1.5 2.4"/><circle cx="12" cy="18" r=".7"/></>,
  scan: <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3m13 5h3a2 2 0 0 0 2-2v-3M3 12h18"/>,
  effort: <path d="M4 16a8 8 0 1 1 16 0M12 16l4-5M4 19h16"/>,
  spark: <path d="m12 2 2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2zM19 16v5m-2.5-2.5h5"/>,
  down: <path d="m6 9 6 6 6-6"/>,
  settings: <><path d="M4 6h16M4 12h16M4 18h16"/><path d="M8 4v4m8 2v4m-6 2v4" /></>,
  person: <><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/></>,
  browser: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18m-12 0v11"/></>,
  phone: <><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></>,
} satisfies Record<string, ReactNode>;

export function Icon({ name }: { name: keyof typeof glyphs }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{glyphs[name]}</svg>;
}

export function Brand() {
  return <Image className="brand-image" src="/brand/lockup.webp" width={420} height={210} alt="AutenticAI" unoptimized />;
}
