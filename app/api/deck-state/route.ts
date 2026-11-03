import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

/* The case-study deck's edits (wording, slide order, deleted slides, section
   names, DialKit settings) are mirrored here from the browser on every change,
   so they survive a cleared browser, another port or 127.0.0.1 versus
   localhost. Local editing only: the deployed deck is a static copy seeded
   from this file by scripts/deploy-frank-deck.py. */
export const dynamic = "force-dynamic";

const FILE = path.join(process.cwd(), "public/prototypes/assets/frank/deck-state.json");

const KEYS: Record<string, true> = {
  "frank-deck-edits-v2": true,
  "frank-deck-order-v2": true,
  "frank-deck-order-v1": true,
  "frank-deck-sections-v1": true,
  "frank-deck-deleted-v1": true,
  "dialkit:frank-deck-r1": true,
  "frank-deck-frames-v1": true,
  "frank-deck-saved-at": true,
};

const EDITABLE = process.env.NODE_ENV === "development" && !process.env.VERCEL;
const JSON_HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };

export async function GET() {
  if (!EDITABLE) return new Response(null, { status: 404 });
  const text = await readFile(FILE, "utf8").catch(() => "{}");
  return new Response(text, { headers: JSON_HEADERS });
}

export async function POST(request: Request) {
  if (!EDITABLE) return new Response(null, { status: 404 });
  let body: unknown;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return new Response("not JSON", { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return new Response("not an object", { status: 400 });
  const state: Record<string, string> = {};
  for (const [k, v] of Object.entries(body)) {
    if (KEYS[k] && typeof v === "string") state[k] = v;
  }
  const incoming = Number(state["frank-deck-saved-at"]) || 0;
  try {
    const current = JSON.parse(await readFile(FILE, "utf8"));
    // a tab left open on an older copy never overwrites a newer save
    if ((Number(current["frank-deck-saved-at"]) || 0) > incoming) return new Response(null, { status: 409 });
  } catch {}
  // write then rename, so a crash never leaves half a file
  const tmp = `${FILE}.tmp`;
  await writeFile(tmp, JSON.stringify(state, null, 1) + "\n");
  await rename(tmp, FILE);
  return new Response(null, { status: 204 });
}
