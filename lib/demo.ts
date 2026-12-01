/**
 * Public demo: a read-only walk-through of the app with invented sample data
 * (lib/preview-data.ts). It never touches the database or anyone's real data, so it
 * keeps working when the Supabase project is paused. A signed-in user always sees
 * their own data instead.
 *
 * The cookie holds no secret (just "1"), so it is readable by client code, which
 * uses it to skip saving changes. Turn the demo off with OPTAWAY_PUBLIC_DEMO=0.
 */
export const DEMO_COOKIE = "optaway_demo";

export function demoEnabled(): boolean {
  return process.env.OPTAWAY_PUBLIC_DEMO !== "0";
}

/** Server: is this request in demo mode? */
export function isDemoCookie(value: string | undefined): boolean {
  return value === "1" && demoEnabled();
}

/** Browser: in demo mode, changes stay on screen and are never sent to the API. */
/** Shown when a demo visitor tries something that would be saved. */
export const DEMO_NOTE = "This is a demo with sample data, so changes aren't saved.";

export function inDemoBrowser(): boolean {
  return typeof document !== "undefined" && document.cookie.split("; ").includes(`${DEMO_COOKIE}=1`);
}
