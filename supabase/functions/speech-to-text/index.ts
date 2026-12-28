// Turns a short voice recording into text. Used where the browser's own speech service is missing
// (the desktop app, Firefox). GROQ_API_KEY stays on the server; the page only sends the audio.
// Only signed-in learners can use it, and each learner and the whole site have a daily ceiling.
const CORS = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MAX_BYTES = 2 * 1024 * 1024; // about two minutes of compressed speech
// Abuse ceilings for voice recordings. Each recording is one count; the tutor keeps its own 20/50 allowance.
const USER_DAILY = 100;
const SITE_DAILY = 1500;
const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SB_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SB_ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Returns the signed-in user id, or null for guests and invalid tokens.
async function userId(req: Request): Promise<string | null> {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token || token === SB_ANON) return null;
  const r = await fetch(SB_URL + "/auth/v1/user", { headers: { apikey: SB_ANON, Authorization: "Bearer " + token } }).catch(() => null);
  if (!r || !r.ok) return null;
  const user = await r.json().catch(() => null);
  return user && user.id ? String(user.id) : null;
}

// Counts one recording for a key. true = allowed, false = used up, null = counter unreachable.
async function take(key: string, limit: number): Promise<boolean | null> {
  const r = await fetch(SB_URL + "/rest/v1/rpc/ai_take", {
    method: "POST",
    headers: { apikey: SB_SERVICE, Authorization: "Bearer " + SB_SERVICE, "Content-Type": "application/json" },
    body: JSON.stringify({ p_key: key, p_limit: limit }),
  }).catch(() => null);
  if (!r || !r.ok) return null;
  return (await r.json().catch(() => null)) === true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BYTES) return json({ error: "too-large" }, 413);

  const uid = await userId(req);
  if (!uid) return json({ error: "sign-in" }, 401);

  const groqKey = Deno.env.get("GROQ_API_KEY");
  if (!groqKey) return json({ error: "not-configured" }, 503);

  const siteOk = await take("stt-site", SITE_DAILY);
  if (siteOk === false) return json({ error: "limit" }, 429);
  const mine = await take("stt:" + uid, USER_DAILY);
  if (mine === false) return json({ error: "limit" }, 429);

  let form: FormData;
  try { form = await req.formData(); } catch (_) { return json({ error: "bad-request" }, 400); }
  const file = form.get("audio");
  if (!(file instanceof File) || file.size === 0) return json({ error: "no-audio" }, 400);
  if (file.size > MAX_BYTES) return json({ error: "too-large" }, 413);

  const lang = String(form.get("language") || "en").slice(0, 5);
  const out = new FormData();
  out.append("file", file, file.name || "speech.webm");
  out.append("model", "whisper-large-v3-turbo");
  out.append("response_format", "json");
  out.append("language", lang === "ar" ? "ar" : "en");

  const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST", headers: { Authorization: "Bearer " + groqKey }, body: out,
  });
  if (!r.ok) return json({ error: "upstream" }, 502);
  const d = await r.json().catch(() => null);
  return json({ text: String((d && d.text) || "").trim().slice(0, 500) });
});
