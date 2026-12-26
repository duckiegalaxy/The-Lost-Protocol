// Turns a short voice recording into text. Used where the browser's own speech service is missing
// (the desktop app, Firefox). GROQ_API_KEY stays on the server; the page only sends the audio.
const CORS = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MAX_BYTES = 2 * 1024 * 1024; // about two minutes of compressed speech
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BYTES) return json({ error: "too-large" }, 413);

  const groqKey = Deno.env.get("GROQ_API_KEY");
  if (!groqKey) return json({ error: "not-configured" }, 503);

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
