import Link from "next/link";
import type { ReactNode } from "react";

/** Shared UI pieces ported from the designer's prototype (docs/design/prototype/app.js). */

const PATHS: Record<string, ReactNode> = {
  radar: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><path d="M12 12l7-7" /></>,
  home: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
  accounts: <><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="M5 17q4-6 8 0M15 9h3M15 13h3" /></>,
  learn: <path d="M12 6v15M12 6Q7 2 2 4v15q5-2 10 2 5-4 10-2V4q-5-2-10 2z" />,
  bell: <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />,
  file: <path d="M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8" />,
  shield: <path d="M12 2l9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6zM8 12l3 3 5-6" />,
  data: <><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M3 5v14c0 4 18 4 18 0V5M3 12c0 4 18 4 18 0" /></>,
  news: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 8h4v4H7zM14 8h4M14 12h4M7 16h11" /></>,
  spark: <path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z" />,
  mail: <><rect x="2" y="5" width="20" height="14" rx="3" /><path d="M3 7l9 7 9-7" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>,
};

export function Icon({ name }: { name: keyof typeof PATHS | string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name] ?? PATHS.shield}</svg>
  );
}

export function Radar({ big, small, animate = false, id = "r" }: { big: string; small: string; animate?: boolean; id?: string }) {
  return (
    <svg className="radar" viewBox="0 0 260 240" role="img" aria-label={`${big} ${small}`}>
      <defs>
        <radialGradient id={`${id}-bg`}><stop stopColor="#b0e0df" /><stop offset="1" stopColor="#e2f1f8" stopOpacity=".15" /></radialGradient>
        <linearGradient id={`${id}-sw`}><stop stopColor="#57bfc4" stopOpacity=".35" /><stop offset="1" stopColor="#57bfc4" stopOpacity="0" /></linearGradient>
      </defs>
      <circle cx="130" cy="120" r="112" fill={`url(#${id}-bg)`} />
      {[48, 72, 94, 112].map((r) => <circle key={r} cx="130" cy="120" r={r} fill="none" stroke="#a9cad9" />)}
      <g className={animate ? "sweep" : undefined}>
        <path d="M130 120V8A112 112 0 0 1 228 66Z" fill={`url(#${id}-sw)`} />
        <path d="M130 120V8" stroke="#80bdc9" />
      </g>
      {[[54, 55], [221, 88], [78, 198], [211, 177]].map(([x, y]) => (
        <g key={`${x}-${y}`}><circle cx={x} cy={y} r="7" fill="white" /><circle cx={x} cy={y} r="4" fill="#3796b1" /></g>
      ))}
      <circle cx="130" cy="120" r="43" fill="#ffffffee" />
      <text x="130" y="119" textAnchor="middle" fill="#203b58" fontSize="26" fontWeight="650">{big}</text>
      <text x="130" y="138" textAnchor="middle" fill="#58758b" fontSize="10">{small}</text>
    </svg>
  );
}

export function Intro({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return <><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{children ? <p className="muted">{children}</p> : null}</>;
}

export function Tag({ children, tone = "" }: { children: ReactNode; tone?: "" | "green" | "amber" | "red" }) {
  return <span className={`tag ${tone}`}>{children}</span>;
}

export function LogoTile({ tile }: { tile: { label: string; colour: string } }) {
  return <span className="logo" style={{ background: tile.colour, fontSize: tile.label.length > 1 ? 14 : 16 }} aria-hidden="true">{tile.label}</span>;
}

export function RiskTag({ level }: { level: "low" | "medium" | "high" }) {
  const tone = level === "high" ? "red" : level === "medium" ? "amber" : "green";
  return <Tag tone={tone}>{level === "high" ? "High risk" : level === "medium" ? "Medium risk" : "Low risk"}</Tag>;
}

export function Section({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div className="row">
      <span className="sectionicon"><Icon name={icon} /></span>
      <div className="grow"><h3>{title}</h3><span className="muted">{desc}</span></div>
    </div>
  );
}

export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link className="primary" href={href}>{children} →</Link>;
}

export function Quote({ children, label = "Why we think this" }: { children: ReactNode; label?: string }) {
  return <><div className="quote-label">{label}</div><blockquote className="quote">“{children}”</blockquote></>;
}

/** Links that come from data (policy URLs) are only ever plain http(s) links. */
export function safeHref(url: string | null | undefined): string | undefined {
  return url && /^https?:\/\/[^\s]+$/i.test(url) ? url : undefined;
}
