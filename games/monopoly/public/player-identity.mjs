import { colorOf, hues, portraitPath, tokenOf } from "./game.mjs";
export const escapeHtml = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function playerLabel(p, label = p?.name || "Банк") {
  if (!p) return escapeHtml(label);
  const t = tokenOf(p),
    c = colorOf(p);
  return (
    '<span class="participant" style="--pc:' +
    hues[c] +
    '"><img src="' +
    portraitPath(t, c) +
    '" alt=""><span>' +
    escapeHtml(label) +
    "</span></span>"
  );
}
export function mentionedText(entry, players, plain = escapeHtml) {
  let refs = entry.mentions;
  if (!refs) {
    refs = [];
    // Older rooms stored only text. Match complete names whose owner is unambiguous.
    const names = players
      .filter(
        (p) =>
          p.name &&
          players.filter((q) => q.name === p.name).length === 1 &&
          p.name !== "Банк",
      )
      .sort((a, b) => b.name.length - a.name.length);
    const word = (c) => !!c && /[\p{L}\p{N}_]/u.test(c);
    for (let i = 0; i < entry.text.length; i++) {
      const p = names.find(
        (p) =>
          entry.text.startsWith(p.name, i) &&
          !word(entry.text[i - 1]) &&
          !word(entry.text[i + p.name.length]),
      );
      if (p) {
        refs.push({ ...p, at: i });
        i += p.name.length - 1;
      }
    }
  }
  let html = "",
    pos = 0;
  for (const ref of refs) {
    const p = players.find((q) => q.id === ref.id) || ref;
    html += plain(entry.text.slice(pos, ref.at)) + playerLabel(p, ref.name);
    pos = ref.at + ref.name.length;
  }
  return html + plain(entry.text.slice(pos));
}
