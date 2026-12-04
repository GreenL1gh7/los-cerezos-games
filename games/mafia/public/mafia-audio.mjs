// Процедурные нуарные звуки через Web Audio API (без внешних файлов).

let ctx = null;
let enabled = true;

try {
  enabled = localStorage.getItem("mafia:sound") !== "0";
} catch {}

export function isSoundOn() {
  return enabled;
}

export function toggleSound() {
  enabled = !enabled;
  try {
    localStorage.setItem("mafia:sound", enabled ? "1" : "0");
  } catch {}
  return enabled;
}

function getCtx() {
  if (!enabled) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function tone(c, freq, start, dur, { type = "sine", vol = 0.08, endFreq = null } = {}) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(vol, start + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(start);
  osc.stop(start + dur + 0.04);
}

export function playSound(kind) {
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;

  if (kind === "click") {
    tone(c, 520, t, 0.08, { type: "triangle", vol: 0.06, endFreq: 340 });
  } else if (kind === "night") {
    // Глубокий нуарный бас-гонг
    tone(c, 146.8, t, 0.9, { type: "sine", vol: 0.11, endFreq: 110 });
    tone(c, 220, t + 0.06, 0.75, { type: "triangle", vol: 0.045, endFreq: 164.8 });
  } else if (kind === "dawn") {
    // Тёплый джазовый аккорд рассвета
    [261.6, 329.6, 392, 493.9].forEach((f, i) =>
      tone(c, f, t + i * 0.06, 0.55, { type: "triangle", vol: 0.045 }),
    );
  } else if (kind === "vote") {
    tone(c, 330, t, 0.14, { type: "triangle", vol: 0.07 });
    tone(c, 440, t + 0.09, 0.18, { type: "triangle", vol: 0.06 });
  } else if (kind === "kill") {
    // Драматический низкий аккорд выбывания
    tone(c, 130.8, t, 0.7, { type: "sawtooth", vol: 0.055, endFreq: 82.4 });
    tone(c, 155.6, t + 0.05, 0.65, { type: "triangle", vol: 0.06, endFreq: 116.5 });
  } else if (kind === "win") {
    [293.7, 370, 440, 587.3].forEach((f, i) =>
      tone(c, f, t + i * 0.1, 0.6, { type: "triangle", vol: 0.065 }),
    );
  }
}
