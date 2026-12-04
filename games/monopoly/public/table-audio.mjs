const visitSounds = new Set(["puddle", "pile", "slippers", "mess-landing"]);
const files = new Set([
  ...visitSounds,
  "dice",
  "dice-short",
  "invoice",
  "credit",
  "debit",
  "transfer",
  "build",
  "table-slam",
  "table-gather",
]);
const buffers = new Map();
function load(ctx, name) {
  if (!buffers.has(name))
    buffers.set(
      name,
      fetch("/monopoly/audio/" + name + ".wav" + (name === "build" ? "" : "?v=2"))
        .then((r) => {
          if (!r.ok) throw Error("audio");
          return r.arrayBuffer();
        })
        .then((bytes) => ctx.decodeAudioData(bytes))
        .catch(() => {
          buffers.delete(name);
          return null;
        }),
    );
  return buffers.get(name);
}
export function warmSounds(ctx) {
  for (const name of files) load(ctx, name);
}
export async function playTurnChime(ctx, enabled) {
  if (!ctx || !enabled()) return;
  if (ctx.state === "suspended" && navigator.userActivation?.hasBeenActive === false) return;
  const requested = performance.now();
  try {
    if (ctx.state !== "running") await ctx.resume();
    // A suspended tab may only regain audio permission much later in the game.
    if (!enabled() || ctx.state !== "running" || performance.now() - requested > 1800) return;
    const now = ctx.currentTime;
    for (const [frequency, delay] of [[440, 0], [587.33, 0.16]]) {
      const note = ctx.createOscillator(), gain = ctx.createGain();
      const start = now + delay;
      note.type = "sine";
      note.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.027, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.31);
      note.connect(gain);
      gain.connect(ctx.destination);
      note.start(start);
      note.stop(start + 0.32);
    }
  } catch { /* The browser can suspend audio when the device locks. */ }
}
let lastNotice = -Infinity;
export function tableSound(ctx, name, enabled) {
  if (!files.has(name)) return false;
  const start = ctx.currentTime;
  if (["invoice", "credit", "debit", "transfer"].includes(name)) {
    if (start - lastNotice < 0.28) return true;
    lastNotice = start;
  }
  load(ctx, name).then((buffer) => {
    if (!buffer || !enabled() || document.hidden || ctx.state !== "running")
      return;
    // Short visit cues need their attack even on the first, uncached play.
    const elapsed = visitSounds.has(name) ? 0 : ctx.currentTime - start;
    if (elapsed >= buffer.duration) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0, elapsed);
  });
  return true;
}
