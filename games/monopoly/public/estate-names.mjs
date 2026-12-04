import { board, colors } from "./game.mjs";
import { escapeHtml } from "./player-identity.mjs";
export const estateColor = (t) =>
  colors[t.group] || (t.kind === "station" ? "#455e58" : "#91a5aa");
const normalize = (s) =>
  s.replace(/[А-ЯЁё]/g, (c) =>
    c === "Ё" || c === "ё" ? "е" : c.toLowerCase(),
  );
const aliases = new Map();
for (const [i, t] of board.entries()) {
  if (!t.price) continue;
  const variants = [t.name, t.short];
  if (t.kind === "street") {
    variants.push(t.name.replace(/^улица\s+|\s+улица$/gi, ""));
    if (t.short.endsWith("ая"))
      for (const suffix of ["ую", "ой"])
        variants.push(t.short.slice(0, -2) + suffix);
    if (t.short === "Арбат")
      variants.push("Арбата", "Арбате", "Арбатом", "Арбату");
  }
  for (const v of variants) {
    const key = normalize(v);
    if (aliases.has(key) && aliases.get(key) !== i) aliases.set(key, null);
    else aliases.set(key, i);
  }
}
const options = [...aliases]
  .filter(([, i]) => i !== null)
  .map(([key]) => key)
  .sort((a, b) => b.length - a.length);
const quote = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pattern = new RegExp(
  "(?<![\\p{L}\\p{N}_])(?:" +
    options.map(quote).join("|") +
    ")(?![\\p{L}\\p{N}_])",
  "gu",
);
export function estateText(text, plain = escapeHtml) {
  const input = String(text ?? ""),
    normalized = normalize(input);
  let html = "",
    end = 0;
  for (const match of normalized.matchAll(pattern)) {
    const start = match.index,
      i = aliases.get(match[0]),
      finish = start + match[0].length;
    html +=
      plain(input.slice(end, start)) +
      '<span class="estate-name" style="--estate:' +
      estateColor(board[i]) +
      '" title="' +
      escapeHtml(board[i].name) +
      '">' +
      escapeHtml(input.slice(start, finish)) +
      "</span>";
    end = finish;
  }
  return html + plain(input.slice(end));
}
