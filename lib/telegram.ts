import "server-only";

/**
 * Sends a plain-text message to the owner's Telegram chat. Optional: does
 * nothing without TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID. Never throws and
 * gives up after 4 seconds, so it can't hold up a webhook.
 */
export async function sendTelegram(text: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) console.error("[telegram]", res.status);
    return res.ok;
  } catch (err) {
    console.error("[telegram]", err instanceof Error ? err.message : err);
    return false;
  }
}
