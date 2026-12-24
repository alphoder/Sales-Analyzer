import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { canSee } from "./rows.ts";
import type { Call, Person, State } from "./types.ts";

const COOKIE = "sales_session", HOURS = 12, TRIES = 5, WAIT = 10 * 60_000, MIN = 10;
const derive = promisify(scrypt) as (password: string, salt: string, size: number) => Promise<Buffer>;
const same = (a: string, b: string) => { const h = (x: string) => createHash("sha256").update(x).digest(); return timingSafeEqual(h(a), h(b)); };
const hash = async (password: string, salt: string) => `${salt}:${(await derive(password, salt, 32)).toString("hex")}`;

export type Auth = NonNullable<State["auth"]>;
export const auth = (s: State): Auth => (s.auth ??= { secret: randomBytes(32).toString("hex"), pass: {} });

/** ADMIN_PASSWORD lets an admin in until that admin sets their own password. */
const starter = () => { const p = process.env.ADMIN_PASSWORD?.trim() ?? ""; return p.length >= MIN ? p : ""; };
/** What a person's session depends on: changing their password signs them out everywhere. */
const basis = (s: State, p: Person) => auth(s).pass[p.id] ?? (p.role === "admin" ? starter() : "");
const sign = (s: State, p: Person, until: number) => createHmac("sha256", auth(s).secret).update(JSON.stringify([p.id, until, basis(s, p)])).digest("hex");

export async function setPassword(s: State, p: Person, password: unknown) {
  if (typeof password !== "string" || password.length < MIN || password.length > 200) throw new Error(`Use a password of at least ${MIN} characters.`);
  auth(s).pass[p.id] = await hash(password, randomBytes(16).toString("hex"));
}
export async function checkPassword(s: State, p: Person | undefined, password: string) {
  const stored = p && auth(s).pass[p.id];
  const right = same(await hash(password, stored ? stored.split(":")[0] : "none"), stored || "none"); // an unknown name takes as long as a wrong password
  return stored ? right : p?.role === "admin" && !!starter() && same(password, starter());
}

/** ponytail: counts tries per name and address, so someone with many addresses gets more. Add a second sign-in step if this holds real customers. */
export async function signIn(s: State, name: unknown, password: unknown, address: string, now: number) {
  if (!starter() && !s.people.some((p) => auth(s).pass[p.id])) throw new Error(`Sign-in is not set up yet. Set ADMIN_PASSWORD (at least ${MIN} characters) in the server's settings.`);
  const who = String(name ?? "").trim().toLowerCase().slice(0, 60), key = createHash("sha256").update(`${who}|${address}`).digest("hex").slice(0, 24);
  const tries = Object.fromEntries(Object.entries(s.tries ?? {}).filter(([, t]) => t.until > now)), mine = tries[key];
  s.tries = tries;
  if (mine && mine.n >= TRIES) throw new Error("Too many tries. Wait ten minutes, then try again.");
  const p = s.people.find((x) => x.name.toLowerCase() === who);
  if (await checkPassword(s, p, String(password ?? "").slice(0, 200))) { delete tries[key]; return p!; }
  tries[key] = { n: (mine?.n ?? 0) + 1, until: now + WAIT };
  throw new Error("That name or password is not right.");
}

export function cookie(s: State, p: Person | null, now: number, secure: boolean) {
  const until = now + HOURS * 3_600_000, value = p ? `${Buffer.from(p.id).toString("base64url")}.${until}.${sign(s, p, until)}` : "";
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${p ? HOURS * 3600 : 0}${secure ? "; Secure" : ""}`;
}
/** Who is signed in, and who they are looking at the app as. Only an admin can look as someone else. */
export function whoIs(s: State, req: Request, now: number): { real: Person; me: Person } | null {
  const [id, until, sig] = (new RegExp(`(?:^|; )${COOKIE}=([^;]+)`).exec(req.headers.get("cookie") ?? "")?.[1] ?? "").split(".");
  if (!s.auth || !id || !sig || !(Number(until) > now)) return null;
  const real = s.people.find((p) => p.id === Buffer.from(id, "base64url").toString());
  if (!real || !basis(s, real) || !same(sig, sign(s, real, Number(until)))) return null;
  const as = real.role === "admin" ? s.people.find((p) => p.id === req.headers.get("x-view-as")) : undefined;
  return { real, me: as ?? real };
}

export const visibleCalls = (s: State, me: Person): Call[] => s.calls.filter((c) => canSee(me, s.people, c.caller));
