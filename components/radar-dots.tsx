import { GROUP_COLOUR, GROUP_TITLE, RADAR_RING, type Group } from "@/lib/footprint";

/** The radar as a real map: one dot per company; closer to "you" = act sooner. Tap a dot to open it. */
export function RadarDots({ items }: { items: { id: string; name: string; label: string; group: Group }[] }) {
  const shown = items.slice(0, 12);
  return (
    <svg className="radar" viewBox="0 0 260 240" role="group" aria-label={`Your ${items.length} companies, closest needs action first`}>
      <defs><radialGradient id="fp-bg"><stop stopColor="#b0e0df" /><stop offset="1" stopColor="#e2f1f8" stopOpacity=".15" /></radialGradient></defs>
      <circle cx="130" cy="120" r="112" fill="url(#fp-bg)" />
      {[48, 72, 94, 112].map((r) => <circle key={r} cx="130" cy="120" r={r} fill="none" stroke="#a9cad9" />)}
      <circle cx="130" cy="120" r="30" fill="#ffffffee" />
      <text x="130" y="118" textAnchor="middle" fontSize="20" fontWeight="650" fill="#203b58">you</text>
      <text x="130" y="132" textAnchor="middle" fontSize="8" fill="#58758b">act on the closest</text>
      {shown.map((c, i) => {
        const a = ((-60 + (i * 360) / Math.max(shown.length, 1)) * Math.PI) / 180;
        const r = RADAR_RING[c.group] + (i % 2) * 6; // slight stagger so neighbours don't touch
        const x = Math.round(130 + r * Math.cos(a)), y = Math.round(120 + r * Math.sin(a));
        return (
          <a key={c.id} href={`/accounts/${c.id}`} aria-label={`${c.name}: ${GROUP_TITLE[c.group]}`}>
            <circle cx={x} cy={y} r="14" fill="white" stroke={GROUP_COLOUR[c.group]} strokeWidth="3" />
            <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#203b58">{c.label}</text>
          </a>
        );
      })}
      {items.length > shown.length && <text x="130" y="234" textAnchor="middle" fontSize="9" fill="#58758b">+{items.length - shown.length} more below</text>}
    </svg>
  );
}
