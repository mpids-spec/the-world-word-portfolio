// Local stand-in for `stripe listen` (the Stripe CLI is blocked on this machine).
// Polls TEST-mode Stripe for new checkout.session.completed/expired events and
// posts them, signed with STRIPE_WEBHOOK_SECRET, to the local webhook.
//   node scripts/stripe-forward-local.cjs
// Refuses to run with a live key. Only events created after start are sent.
const fs = require("fs");
const crypto = require("crypto");

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]),
);
if (!env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) {
  console.error("Refusing: STRIPE_SECRET_KEY in .env.local is not a test key.");
  process.exit(1);
}
const TARGET = process.env.FORWARD_TO || "http://localhost:3000/api/stripe/webhook";
const auth = { Authorization: "Basic " + Buffer.from(env.STRIPE_SECRET_KEY + ":").toString("base64") };
const seen = new Set();
let since = Math.floor(Date.now() / 1000) - 5;

async function tick() {
  try {
    const url = `https://api.stripe.com/v1/events?limit=50&created[gte]=${since}&types[]=checkout.session.completed&types[]=checkout.session.expired`;
    const list = await (await fetch(url, { headers: auth })).json();
    for (const ev of (list.data || []).reverse()) {
      if (seen.has(ev.id)) continue;
      seen.add(ev.id);
      const payload = JSON.stringify(ev);
      const t = Math.floor(Date.now() / 1000);
      const sig = crypto.createHmac("sha256", env.STRIPE_WEBHOOK_SECRET).update(`${t}.${payload}`).digest("hex");
      const res = await fetch(TARGET, {
        method: "POST",
        headers: { "content-type": "application/json", "stripe-signature": `t=${t},v1=${sig}` },
        body: payload,
      });
      console.log(new Date().toISOString(), "-->", ev.type, ev.id, "<--", res.status);
    }
  } catch (err) {
    console.error("poll failed:", err.message);
  }
}

console.log(`Forwarding test-mode Stripe events to ${TARGET} (Ctrl+C to stop)`);
setInterval(tick, 3000);
tick();
