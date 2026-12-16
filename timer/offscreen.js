import { playChime } from "./chimes.js";

async function play({ chime, volume }) {
  const ctx = new AudioContext();
  try {
    await ctx.resume();
    const dur = playChime(ctx, { chime, volume });
    setTimeout(() => ctx.close().catch(() => {}), Math.ceil((dur + 0.4) * 1000));
  } catch (err) {
    await ctx.close().catch(() => {});
    throw err;
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || msg?.target !== "offscreen" || msg.type !== "beep") return false;
  play(msg).then(() => reply({ ok: true }), () => reply({ ok: false }));
  return true;
});
