// Cloudflare Worker: forwards new portfolio messages to your Telegram.
// WHY: the Telegram bot token is a secret. It must NOT be put in the website files (anyone could read it).
// It lives here, as a Worker secret, and the website only knows this Worker's URL.
//
// Deploy (phone friendly): dash.cloudflare.com > Workers & Pages > Create > Hello World > Deploy > Edit code > paste this file > Deploy.
// Then Settings > Variables and Secrets, add:
//   BOT_TOKEN       (Secret)  token from @BotFather
//   CHAT_ID         (Secret)  your chat id (send any message to your bot, then open https://api.telegram.org/bot<TOKEN>/getUpdates)
//   ALLOWED_ORIGIN  (Text)    https://rawikee040-hub.github.io
// Copy the Worker URL (https://NAME.SUBDOMAIN.workers.dev) into firebase-config.js as telegramUrl.

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const hits = new Map();   // simple per-isolate rate limit (best effort; resets when the Worker restarts)

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = String(env.ALLOWED_ORIGIN || '').trim().replace(/\/+$/, '');   // tolerate a trailing slash or spaces in the variable
    const cors = { 'Access-Control-Allow-Origin': allowed || 'null', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
    const reply = (code, body) => new Response(body, { status: code, headers: cors });
    if (req.method === 'OPTIONS') return reply(204, null);
    if (req.method !== 'POST' || !allowed || origin !== allowed) return reply(403, 'forbidden');

    const ip = req.headers.get('CF-Connecting-IP') || 'x', now = Date.now();
    const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
    if (recent.length >= 3) return reply(429, 'slow down');
    hits.set(ip, [...recent, now]);

    let d; try { d = await req.json(); } catch { return reply(400, 'bad json'); }
    const name = String(d.name || '').trim().slice(0, 100), email = String(d.email || '').trim().slice(0, 190);
    const subject = String(d.subject || '').trim().slice(0, 150), message = String(d.message || '').trim().slice(0, 3000);
    if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || subject.length < 3 || message.length < 10) return reply(400, 'invalid');

    const text = `📩 <b>New portfolio message</b>\n\n<b>From:</b> ${esc(name)}\n<b>Email:</b> ${esc(email)}\n<b>Subject:</b> ${esc(subject)}\n\n${esc(message)}`;
    const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.CHAT_ID, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    return reply(r.ok ? 200 : 502, r.ok ? 'ok' : 'telegram error');
  },
};
