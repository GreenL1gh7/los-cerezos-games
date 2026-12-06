// Рисунки для карт (SVG, viewBox 0 0 100 100). Объём делают градиенты, блики и мягкие тени.
const INK = "#3a2414";
const FUR = "url(#bhFur)"; // шерсть с объёмом
const FUR_SOLID = "#e08a3e"; // для толстых линий (лапы), градиент на них не ложится
const BELLY = "url(#bhBelly)";
const PINK = "#f59aa6";
const S = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;

const DEFS = `<defs>
  <radialGradient id="bhFur" cx=".38" cy=".3" r=".78">
    <stop offset="0" stop-color="#ffc77e"/><stop offset=".5" stop-color="#e88b3c"/><stop offset="1" stop-color="#b0561c"/>
  </radialGradient>
  <radialGradient id="bhBelly" cx=".45" cy=".35" r=".75">
    <stop offset="0" stop-color="#fffaf0"/><stop offset=".7" stop-color="#fde3bd"/><stop offset="1" stop-color="#f0c48e"/>
  </radialGradient>
  <radialGradient id="bhBlush" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#ff7f95" stop-opacity=".75"/><stop offset="1" stop-color="#ff7f95" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="bhGloss" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="bhShade" x1="0" y1="0" x2="0" y2="1">
    <stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/>
  </linearGradient>
</defs>`;

const ears = (lx, ly, rx, ry, fur = FUR) =>
  `<circle cx="${lx}" cy="${ly}" r="7" fill="${fur}" ${S}/><ellipse cx="${lx}" cy="${ly + 0.5}" rx="3.6" ry="3.2" fill="${PINK}"/>
   <circle cx="${rx}" cy="${ry}" r="7" fill="${fur}" ${S}/><ellipse cx="${rx}" cy="${ry + 0.5}" rx="3.6" ry="3.2" fill="${PINK}"/>`;
// Глаз: зрачок с бликом и маленьким отражением снизу.
const eye = (x, y, r = 3.4) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#1c120b"/><circle cx="${x + r * 0.32}" cy="${y - r * 0.35}" r="${r * 0.38}" fill="#fff"/><circle cx="${x - r * 0.35}" cy="${y + r * 0.4}" r="${r * 0.16}" fill="#fff" opacity=".8"/>`;
const nose = (x, y) =>
  `<ellipse cx="${x}" cy="${y}" rx="2.8" ry="2" fill="#f07e93" stroke="${INK}" stroke-width="1.4"/><ellipse cx="${x - 0.8}" cy="${y - 0.6}" rx=".9" ry=".5" fill="#fff" opacity=".8"/>`;
const blush = (x, y, r = 4) => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.3}" ry="${r}" fill="url(#bhBlush)"/>`;
// Блик на круглом теле.
const gloss = (x, y, rx = 9, ry = 6) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#bhGloss)" transform="rotate(-25 ${x} ${y})"/>`;
const feet = (y = 88) =>
  `<ellipse cx="39" cy="${y}" rx="7.5" ry="3.8" fill="${BELLY}" ${S}/><ellipse cx="61" cy="${y}" rx="7.5" ry="3.8" fill="${BELLY}" ${S}/>`;
const svg = (body) =>
  `<svg class="ham-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${DEFS}
    <ellipse cx="50" cy="94" rx="34" ry="4.5" fill="#000" opacity=".18"/>${body}</svg>`;
// Рубашка карт: красное поле в золотой резной рамке, по диагонали — «БАБАХ!» на золотой вспышке.
const swirl = `<path d="M15 34 Q15 15 34 15 Q44 15 44 24 Q44 31 37 31 Q31 31 31 26 Q31 22 35 22" fill="none" stroke="url(#bbGold)" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M15 34 Q15 15 34 15 Q44 15 44 24 Q44 31 37 31 Q31 31 31 26 Q31 22 35 22" fill="none" stroke="#5a3a0a" stroke-width=".7" stroke-linecap="round" opacity=".7"/>
  <circle cx="20" cy="40" r="1.6" fill="url(#bbGold)"/><circle cx="40" cy="20" r="1.6" fill="url(#bbGold)"/>`;
const medal = (y) => `<g transform="translate(50 ${y}) rotate(45)">
    <rect x="-8" y="-8" width="16" height="16" rx="2" fill="url(#bbGold)" stroke="#5a3a0a" stroke-width="1"/>
    <rect x="-4.5" y="-4.5" width="9" height="9" rx="1" fill="#b3241a" stroke="#5a3a0a" stroke-width=".8"/>
    <rect x="-1.8" y="-1.8" width="3.6" height="3.6" fill="url(#bbGold)"/>
  </g>`;
const burstPts = Array.from({ length: 24 }, (_, i) => {
  const a = (i * Math.PI) / 12;
  const r = i % 2 ? 22 : 40;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(70 + r * Math.sin(a) * 1.05).toFixed(1)}`;
}).join(" ");
export const CARD_BACK = `<svg class="back-svg" viewBox="0 0 100 140" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="bbGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff0a6"/><stop offset=".35" stop-color="#e9b43c"/>
      <stop offset=".6" stop-color="#a86f17"/><stop offset=".85" stop-color="#f3cf63"/><stop offset="1" stop-color="#b57d1f"/>
    </linearGradient>
    <radialGradient id="bbRed" cx=".5" cy=".5" r=".65">
      <stop offset="0" stop-color="#ea4a30"/><stop offset=".6" stop-color="#c0281b"/><stop offset="1" stop-color="#7d140d"/>
    </radialGradient>
    <radialGradient id="bbGlow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#fff4b0" stop-opacity=".9"/><stop offset="1" stop-color="#ffcf4a" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="0" y="0" width="100" height="140" fill="url(#bbGold)"/>
  <rect x="6" y="6" width="88" height="128" rx="5" fill="url(#bbRed)" stroke="#5a3a0a" stroke-width="1.2"/>
  <rect x="10.5" y="10.5" width="79" height="119" rx="3" fill="none" stroke="url(#bbGold)" stroke-width="2.2"/>
  <path d="M6 70 Q14 70 14 60 M6 70 Q14 70 14 80 M94 70 Q86 70 86 60 M94 70 Q86 70 86 80" fill="none" stroke="url(#bbGold)" stroke-width="2.4"/>
  ${swirl}
  <g transform="translate(100 0) scale(-1 1)">${swirl}</g>
  <g transform="translate(0 140) scale(1 -1)">${swirl}</g>
  <g transform="translate(100 140) scale(-1 -1)">${swirl}</g>
  ${medal(7)}${medal(133)}
  <ellipse cx="50" cy="70" rx="40" ry="42" fill="url(#bbGlow)"/>
  <polygon points="${burstPts}" fill="url(#bbGold)" stroke="#5a3a0a" stroke-width="1" stroke-linejoin="round"/>
  <polygon points="${burstPts}" fill="#c0281b" transform="translate(50 70) scale(.72) translate(-50 -70)" stroke="#5a3a0a" stroke-width="1"/>
  <g transform="translate(50 72) rotate(-32)">
    <path d="M-46 -11 H46 L40 0 L46 11 H-46 L-40 0 Z" fill="#5a3a0a" transform="translate(1 2)" opacity=".6"/>
    <path d="M-46 -11 H46 L40 0 L46 11 H-46 L-40 0 Z" fill="#7d140d" stroke="url(#bbGold)" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M-38 -7.5 H38 M-38 7.5 H38" stroke="#e9b43c" stroke-width=".6" opacity=".7"/>
    <text x="0" y="0" text-anchor="middle" dominant-baseline="middle" font-family="Trebuchet MS, Arial Black, sans-serif" font-weight="900" font-size="16.5"
      fill="#5a3a0a" transform="translate(1.2 1.6)">БАБАХ!</text>
    <text x="0" y="0" text-anchor="middle" dominant-baseline="middle" font-family="Trebuchet MS, Arial Black, sans-serif" font-weight="900" font-size="16.5"
      fill="url(#bbGold)" stroke="#5a3a0a" stroke-width=".9" paint-order="stroke">БАБАХ!</text>
  </g>
  <circle cx="24" cy="50" r="1.3" fill="#ffe27a"/><circle cx="78" cy="92" r="1.3" fill="#ffe27a"/><circle cx="74" cy="46" r=".9" fill="#ffe27a"/><circle cx="27" cy="96" r=".9" fill="#ffe27a"/>
</svg>`;
// ---------- Карты действий ----------
const base = ({ x = 50, y = 58, rx = 30, ry = 30, fur = FUR } = {}) =>
  ears(x - 18, y - ry + 3, x + 18, y - ry + 3, fur) +
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fur}" ${S}/>
   <ellipse cx="${x}" cy="${y + ry * 0.3}" rx="${rx * 0.6}" ry="${ry * 0.52}" fill="${BELLY}"/>
   <ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#bhShade)"/>
   ${gloss(x - rx * 0.45, y - ry * 0.55, rx * 0.3, ry * 0.18)}`;
const drop = (x, y, s = 1, fill = "#bfe8ff") =>
  `<path d="M${x} ${y - 6 * s} Q${x + 4.5 * s} ${y} ${x} ${y + 3 * s} Q${x - 4.5 * s} ${y} ${x} ${y - 6 * s} Z" fill="${fill}" stroke="${INK}" stroke-width="1.5"/>`;
const star = (x, y, r, fill, n = 8) =>
  `<polygon points="${Array.from({ length: n * 2 }, (_, i) => {
    const a = (i * Math.PI) / n - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`;
  }).join(" ")}" fill="${fill}" ${S}/>`;

export const ACTION_ART = {
  // Петарда: жёлтая с красными полосами, злая рожица, горящий фитиль.
  bomb: svg(`
    ${star(50, 56, 46, "#ffd54a", 12).replace(S, `stroke="none" opacity=".35"`)}
    <path d="M50 30 Q52 18 62 15 Q70 12 73 8" fill="none" stroke="#5a3a0a" stroke-width="3" stroke-linecap="round"/>
    ${star(74, 8, 9, "#ffef7a", 8)}
    <circle cx="74" cy="8" r="3" fill="#fff"/>
    <circle cx="86" cy="16" r="1.6" fill="#ffef7a"/><circle cx="82" cy="2" r="1.3" fill="#ffef7a"/><circle cx="64" cy="4" r="1.2" fill="#ffef7a"/>
    <rect x="30" y="30" width="40" height="58" rx="7" fill="#ffcf3a" ${S}/><rect x="30" y="30" width="40" height="58" rx="7" fill="url(#bhShade)"/><rect x="62" y="33" width="6" height="52" rx="3" fill="#000" opacity=".12"/>
    <ellipse cx="50" cy="31" rx="20" ry="5" fill="#ffe27a" ${S}/>
    <rect x="30.5" y="39" width="39" height="7" fill="#c0281b"/>
    <rect x="30.5" y="76" width="39" height="7" fill="#c0281b"/>
    <rect x="35" y="47" width="4" height="27" rx="2" fill="#fff" opacity=".55"/>
    <path d="M38 52 L47 56 M62 52 L53 56" fill="none" ${S}/>
    ${eye(43, 59, 3)}${eye(57, 59, 3)}
    <path d="M41 67 Q50 64 59 67 L57 72 Q50 70 43 72 Z" fill="#fff" ${S}/>
    <path d="M46 66 V71 M50 65.5 V70.5 M54 66 V71" stroke="${INK}" stroke-width="1.2"/>
    <path d="M14 40 L22 44 M10 56 L20 56 M86 44 L78 48 M90 60 L80 60" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
  `),

  // Ведро воды: железное ведро, вода выплёскивается.
  defuse: svg(`
    <path d="M25 42 Q50 4 75 42" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    <path d="M25 42 Q50 4 75 42" fill="none" stroke="#9aa3b0" stroke-width="2.5" stroke-linecap="round"/>
    ${drop(36, 26, 1.3)}${drop(52, 18, 1.6)}${drop(66, 27, 1.2)}${drop(44, 10, 1)}
    <path d="M26 44 L74 44 L67 88 L33 88 Z" fill="#c9cfd8" ${S}/><path d="M26 44 L74 44 L67 88 L33 88 Z" fill="url(#bhShade)"/><path d="M60 46 L71 46 L65 86 L58 86 Z" fill="#000" opacity=".1"/>
    <path d="M29 58 H71 M31 75 H69" stroke="#8a93a2" stroke-width="3"/>
    <path d="M37 50 L35 82" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>
    <ellipse cx="50" cy="44" rx="24" ry="6.5" fill="#9aa3b0" ${S}/>
    <ellipse cx="50" cy="44.5" rx="19" ry="4" fill="#5cc3f5"/>
    <path d="M36 43 Q42 36 48 42 Q54 34 62 42" fill="#bfe8ff" ${S}/>
    <circle cx="25" cy="44" r="3" fill="#8a93a2" ${S}/><circle cx="75" cy="44" r="3" fill="#8a93a2" ${S}/>
    <path d="M12 86 Q20 80 28 86 M72 86 Q80 80 88 86" fill="none" stroke="#bfe8ff" stroke-width="3" stroke-linecap="round"/>
  `),

  // Встряска: три карты кружатся, круговые стрелки.
  shuffle: svg(`
    <path d="M20 38 A33 33 0 0 1 76 26" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M20 38 A33 33 0 0 1 76 26" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M70 16 L82 28 L66 32 Z" fill="#fff" ${S}/>
    <path d="M80 62 A33 33 0 0 1 24 74" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M80 62 A33 33 0 0 1 24 74" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M30 84 L18 72 L34 68 Z" fill="#fff" ${S}/>
    <g transform="translate(-9 2) rotate(-24 50 52)"><rect x="37" y="34" width="26" height="36" rx="4" fill="#c0281b" stroke="${INK}" stroke-width="2.5"/><rect x="40" y="37" width="20" height="30" rx="2" fill="none" stroke="#f3cf63" stroke-width="1.6"/></g>
    <g transform="translate(9 2) rotate(22 50 52)"><rect x="37" y="34" width="26" height="36" rx="4" fill="#f7d046" stroke="${INK}" stroke-width="2.5"/><circle cx="50" cy="52" r="7" fill="${FUR}" stroke="${INK}" stroke-width="1.6"/><circle cx="47.5" cy="51" r="1.2" fill="${INK}"/><circle cx="52.5" cy="51" r="1.2" fill="${INK}"/></g>
    <g transform="rotate(-2 50 52)"><rect x="37" y="34" width="26" height="36" rx="4" fill="#c0281b" stroke="${INK}" stroke-width="2.5"/><rect x="40" y="37" width="20" height="30" rx="2" fill="none" stroke="#f3cf63" stroke-width="1.6"/>${star(50, 52, 8, "#f3cf63", 6).replace(S, `stroke="${INK}" stroke-width="1.2"`)}</g>
  `),

};

// ---------- Персонажи: один «живой» хомяк, из которого собраны все герои карт ----------
const LINE = `stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"`;
const THIN = `stroke="${INK}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"`;
const SKIN = "#f7c4b4";
// Силуэт: голова переходит в пухлое тело, по бокам — набитые защёчные мешки.
const BODY_D =
  "M50 18 C61 18 70 24 72 34 C73 39 72 42 75 45 C80 49 84 55 84 64 C85 75 80 85 70 89 C63 92 37 92 30 89 C20 85 15 75 16 64 C16 55 20 49 25 45 C28 42 27 39 28 34 C30 24 39 18 50 18 Z";
const PUFF_D = // надутые щёки обжоры
  "M50 18 C61 18 70 24 72 34 C80 34 90 42 88 54 C87 62 84 66 82 68 C84 76 80 85 70 89 C63 92 37 92 30 89 C20 85 16 76 18 68 C16 66 13 62 12 54 C10 42 20 34 28 34 C30 24 39 18 50 18 Z";
// Белая мордочка и грудка.
const MASK_D =
  "M40 42 C43 44.5 46 45.5 50 45.5 C54 45.5 57 44.5 60 42 C65 46 68 51 68 60 C68 75 61 87 50 87 C39 87 32 75 32 60 C32 51 35 46 40 42 Z";
const EAR_L = `<path d="M29 31 C22 23 23 12 31 11 C38 10 41 18 40 25" fill="${FUR}" ${LINE}/>
  <path d="M30.5 27 C26.5 21 27.5 15 31.5 14.5 C35.5 14 37.5 19 36.8 23.5" fill="url(#bhEar)"/>`;
const EAR_R = `<path d="M71 31 C78 23 77 12 69 11 C62 10 59 18 60 25" fill="${FUR}" ${LINE}/>
  <path d="M69.5 27 C73.5 21 72.5 15 68.5 14.5 C64.5 14 62.5 19 63.2 23.5" fill="url(#bhEar)"/>`;
const FUR_STROKES = `<g stroke="#a85a22" stroke-width=".9" stroke-linecap="round" fill="none" opacity=".55">
  <path d="M45 22 l.8 3 M50 20.5 v3.2 M55 22 l-.8 3 M41 25 l1.5 2.5 M59 25 l-1.5 2.5"/>
  <path d="M19 62 l3 1.5 M18 70 l3 .5 M20 78 l3 -.5 M81 62 l-3 1.5 M82 70 l-3 .5 M80 78 l-3 -.5"/>
  <path d="M24 47 l2.5 2 M76 47 l-2.5 2"/>
</g>`;
const WHISKERS = `<g stroke="#7a5638" stroke-width=".55" stroke-linecap="round" opacity=".75" fill="none">
  <path d="M43 47 Q36 45 28 45.5 M43 48.8 Q36 49 29 51 M43.5 50.5 Q37 52.5 31 56"/>
  <path d="M57 47 Q64 45 72 45.5 M57 48.8 Q64 49 71 51 M56.5 50.5 Q63 52.5 69 56"/>
</g>`;
const fingers = (dx = 0) =>
  [-2.6, -0.9, 0.9, 2.6].map((x, i) => `<ellipse cx="${x + dx}" cy="${i % 3 ? -3.3 : -2.6}" rx="1.25" ry="1.5" fill="${SKIN}" ${THIN}/>`).join("");
// Лапка (ладошка с пальчиками). rot — поворот, s — размер.
const hand = (x, y, rot = 0, s = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${fingers()}<ellipse rx="4" ry="3.3" fill="${SKIN}" ${THIN}/><ellipse cx="0" cy=".6" rx="1.6" ry="1.1" fill="#ee9f95"/></g>`;
// Кулак: подогнутые пальцы спереди.
const fist = (x, y, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="5" ry="4.4" fill="${SKIN}" ${THIN}/>
   <path d="M-3.6 -1 q1 -1.6 2.4 0 q1 -1.6 2.4 0 q1 -1.6 2.4 0" fill="none" ${THIN}/></g>`;
const foot = (x, y) =>
  `<g transform="translate(${x} ${y})">${[-3, -1, 1, 3].map((t) => `<circle cx="${t}" cy="-1.6" r="1.1" fill="${SKIN}" ${THIN}/>`).join("")}<ellipse rx="5.6" ry="2.6" fill="${SKIN}" ${THIN}/></g>`;

const EYES = {
  open: (r = 1) =>
    [40.5, 59.5].map((x) => `<ellipse cx="${x}" cy="37" rx="${3.5 * r}" ry="${4 * r}" fill="#160d07"/>
      <ellipse cx="${x + 1.2 * r}" cy="${37 - 1.5 * r}" rx="${1.35 * r}" ry="${1.55 * r}" fill="#fff"/>
      <circle cx="${x - 1.3 * r}" cy="${37 + 1.8 * r}" r="${0.55 * r}" fill="#fff" opacity=".85"/>
      <path d="M${x - 3.6 * r} ${37 - 2.4 * r} Q${x} ${37 - 5.2 * r} ${x + 3.6 * r} ${37 - 2.4 * r}" fill="none" stroke="${INK}" stroke-width="1" stroke-linecap="round"/>`).join(""),
  happy: () => `<path d="M36.5 38 Q40.5 33.5 44.5 38 M55.5 38 Q59.5 33.5 63.5 38" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`,
  closed: () => `<path d="M36.5 36.5 Q40.5 40 44.5 36.5 M55.5 36.5 Q59.5 40 63.5 36.5" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M37 38.6 l-1 1.4 M40.5 39.4 v1.6 M44 38.6 l1 1.4 M56 38.6 l-1 1.4 M59.5 39.4 v1.6 M63 38.6 l1 1.4" stroke="${INK}" stroke-width=".8" stroke-linecap="round"/>`,
};
const BROWS = {
  angry: `<path d="M34.5 30.5 Q40 31 45.5 34 M65.5 30.5 Q60 31 54.5 34" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`,
  stern: `<path d="M35 31.5 Q40 30.5 45.5 32.5 M65 31.5 Q60 30.5 54.5 32.5" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`,
  worried: `<path d="M35 31.5 Q40 29 45 29.5 M65 31.5 Q60 29 55 29.5" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,
};
const NOSE = `<path d="M47.4 45.4 C48.6 44.3 51.4 44.3 52.6 45.4 C52.2 47 51 47.9 50 47.9 C49 47.9 47.8 47 47.4 45.4 Z" fill="#ef8195" stroke="${INK}" stroke-width="1"/>
  <ellipse cx="49.2" cy="45.4" rx=".9" ry=".45" fill="#fff" opacity=".85"/>`;
const MOUTHS = {
  smile: `<path d="M50 47.9 V49.6 M45.6 49.4 Q47.8 52 50 49.6 Q52.2 52 54.4 49.4" fill="none" ${THIN}/>`,
  teeth: `<path d="M50 47.9 V49.6 M45.6 49.4 Q47.8 52 50 49.6 Q52.2 52 54.4 49.4" fill="none" ${THIN}/>
    <path d="M48.6 50.4 h2.8 v2.6 q-1.4 .8 -2.8 0 Z" fill="#fff" stroke="${INK}" stroke-width=".9"/><path d="M50 50.4 v2.9" stroke="${INK}" stroke-width=".6"/>`,
  open: `<path d="M50 47.9 V49.4 M45.5 49.6 Q50 57.5 54.5 49.6 Q50 51.5 45.5 49.6 Z" fill="#7b2a24" ${THIN}/><path d="M47.6 52.8 Q50 51.6 52.4 52.8 Q50 54.8 47.6 52.8 Z" fill="#ef8195"/>`,
  grit: `<path d="M50 47.9 V49" ${THIN}/><rect x="44" y="49.2" width="12" height="4.6" rx="1.8" fill="#fff" stroke="${INK}" stroke-width="1.2"/>
    <path d="M47 49.2 v4.6 M50 49.2 v4.6 M53 49.2 v4.6 M44 51.5 h12" stroke="${INK}" stroke-width=".6"/>`,
  flat: `<path d="M50 47.9 V49.6 M46 50.6 Q50 49.6 54 50.6" fill="none" ${THIN}/>`,
  sleepy: `<path d="M50 47.9 V49.4" ${THIN}/><ellipse cx="50" cy="51.2" rx="1.6" ry="1.3" fill="#7b2a24" ${THIN}/>`,
};

// Хомяк целиком. Опции: eyes, brows, mouth, puff (надутые щёки), paws ("down" | "none"), fur (цвет шерсти), feet.
function ham(o = {}) {
  const body = o.puff ? PUFF_D : BODY_D;
  const fur = o.fur || FUR;
  const eyes = o.eyes === "none" ? "" : (EYES[o.eyes || "open"] || EYES.open)(o.eyeSize || 1);
  return `
    ${EAR_L.replaceAll(FUR, fur)}${EAR_R.replaceAll(FUR, fur)}
    <path d="${body}" fill="${fur}" ${LINE}/>
    <path d="${MASK_D}" fill="${BELLY}"/>
    <path d="M46.5 18.6 C47.5 26 49 30 50 31 C51 30 52.5 26 53.5 18.6 C51.5 18.2 48.5 18.2 46.5 18.6 Z" fill="#b8642a" opacity=".45"/>
    <path d="${body}" fill="url(#bhShade)"/>
    ${o.fur ? "" : FUR_STROKES}
    ${gloss(36, 25, 8, 4.5)}
    ${blush(33, 46, 3.6)}${blush(67, 46, 3.6)}
    ${eyes}${o.brows ? BROWS[o.brows] : ""}
    ${WHISKERS}${NOSE}${MOUTHS[o.mouth || "smile"]}
    ${o.feet === false ? "" : foot(38, 90.5) + foot(62, 90.5)}
    ${o.paws === "none" ? "" : hand(39, 68, 8) + hand(61, 68, -8)}`;
}
const art = (body) => svg(body.replace("<defs>", "<defs>"));
const EAR_GRAD = `<radialGradient id="bhEar" cx=".5" cy=".6" r=".6"><stop offset="0" stop-color="#ffc2c9"/><stop offset="1" stop-color="#e98b9a"/></radialGradient>`;
const withEar = (s) => s.replace("</defs>", `${EAR_GRAD}</defs>`);

export const REAL_ART = {
  // Обжора: щёки набиты, глаза зажмурены от счастья, в лапах бургер.
  h1: withEar(art(`
    ${ham({ puff: true, eyes: "happy", mouth: "open", paws: "none" })}
    <g transform="translate(50 70)">
      <path d="M-17 -1 C-16 -11 16 -11 17 -1 Z" fill="#f0a640" ${LINE}/>
      <path d="M-9 -6.5 l1 -.6 M-2 -8 l1 -.4 M5 -7 l1 -.5 M10 -4.5 l.9 -.6" stroke="#fff5d6" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M-18 0 l3 -2 l3 2.4 l3 -2.4 l3 2.4 l3 -2.4 l3 2.4 l3 -2.4 l3 2.4 l3 -2.4 l3 2.4 l2 -1.6" fill="none" stroke="#5aa83a" stroke-width="2.8" stroke-linejoin="round"/>
      <rect x="-17" y="1" width="34" height="3" rx="1" fill="#f5c542" ${THIN}/>
      <rect x="-17.5" y="3.5" width="35" height="5.5" rx="2.6" fill="#6b3518" ${LINE}/>
      <path d="M-17 9 H17 Q17 14 10 14 H-10 Q-17 14 -17 9 Z" fill="#e89a3a" ${LINE}/>
    </g>
    ${hand(31, 72, 70)}${hand(69, 72, -70)}
    <circle cx="80" cy="84" r="1.2" fill="#e89a3a"/><circle cx="84" cy="79" r=".9" fill="#e89a3a"/><circle cx="18" cy="83" r="1.1" fill="#e89a3a"/>
  `)),

  // Качок: мощные лапы-бицепсы, повязка на лбу, злой азарт, гантели.
  h2: withEar(art(`
    <g>
      <rect x="4" y="22" width="5" height="16" rx="1.5" fill="#4a4f5c" ${THIN}/><rect x="91" y="22" width="5" height="16" rx="1.5" fill="#4a4f5c" ${THIN}/>
    </g>
    ${ham({ eyes: "open", brows: "angry", mouth: "teeth", paws: "none" })}
    <path d="M24 56 C14 54 9 46 10 36 C11 30 18 29 20 34 C21 40 22 44 28 48" fill="${FUR}" ${LINE}/>
    <path d="M13 44 C13 39 19 37 21 42" fill="none" stroke="#b8642a" stroke-width="1.2" opacity=".6"/>
    <path d="M76 56 C86 54 91 46 90 36 C89 30 82 29 80 34 C79 40 78 44 72 48" fill="${FUR}" ${LINE}/>
    <path d="M87 44 C87 39 81 37 79 42" fill="none" stroke="#b8642a" stroke-width="1.2" opacity=".6"/>
    <rect x="2" y="28" width="20" height="4" rx="2" fill="#7d8496" ${THIN}/><rect x="78" y="28" width="20" height="4" rx="2" fill="#7d8496" ${THIN}/>
    ${fist(16, 30, 0.9)}${fist(84, 30, 0.9)}
    <path d="M28.5 27.5 Q50 22 71.5 27.5 L71 32 Q50 26.5 29 32 Z" fill="#e5483a" ${THIN}/>
    <path d="M71 29 Q78 25 82 28 M71 31 Q77 33 80 37" fill="none" stroke="#e5483a" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M42 62 Q50 60 58 62 M42 69 Q50 67 58 69 M50 58 V76" fill="none" stroke="#e2b98c" stroke-width="1.4" stroke-linecap="round"/>
  `)),

  // Соня: спит в колпаке, обнимает подушку.
  h3: withEar(art(`
    <g transform="rotate(-8 50 60)">
      ${ham({ eyes: "closed", mouth: "sleepy", paws: "none" })}
      <path d="M29 31 C30 20 40 14 52 16 C62 17 70 10 76 4 C79 10 74 20 72 30 C62 26 40 26 29 31 Z" fill="#5c6bd6" ${LINE}/>
      <path d="M30 31 C40 26 62 26 72 30 L72.5 34 C62 30 40 30 29.5 35 Z" fill="#fff" ${THIN}/>
      <circle cx="77" cy="5" r="4.5" fill="#fff" ${THIN}/>
      <path d="M44 22 l1 1 M56 19 l1 1 M64 14 l1 1" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>
    </g>
    <path d="M22 64 C20 56 30 54 50 56 C70 54 80 56 78 64 C80 74 70 78 50 76 C30 78 20 74 22 64 Z" fill="#dbeaf8" ${LINE}/>
    <path d="M30 63 Q50 60 70 63" fill="none" stroke="#a9c6e4" stroke-width="1.4"/>
    ${hand(28, 62, 60)}${hand(72, 62, -60)}
    <circle cx="57" cy="48" r="2.4" fill="#cdeeff" stroke="${INK}" stroke-width=".8" opacity=".9"/>
    <text x="80" y="40" font-family="Trebuchet MS, sans-serif" font-weight="900" font-size="11" fill="#fff" stroke="${INK}" stroke-width=".8">Z</text>
    <text x="88" y="31" font-family="Trebuchet MS, sans-serif" font-weight="900" font-size="8" fill="#fff" stroke="${INK}" stroke-width=".7">z</text>
  `)),

  // Ниндзя: тёмный костюм и маска, видна полоска с глазами, повязка, сюрикен.
  h4: withEar(art(`
    <path d="M70 30 Q84 24 94 30 M70 33 Q83 38 90 46" fill="none" stroke="#e5483a" stroke-width="3.2" stroke-linecap="round"/>
    ${ham({ fur: "#30313f", eyes: "open", brows: "stern", mouth: "flat", paws: "none" })}
    <path d="M31 47 C38 52 62 52 69 47 C74 54 74 64 70 72 C62 80 38 80 30 72 C26 64 26 54 31 47 Z" fill="#30313f"/>
    <path d="M27 31 Q50 25 73 31 L74 41 Q50 46 26 41 Z" fill="${FUR}" ${THIN}/>
    <path d="M26 29 Q50 22 74 29 L74 32.5 Q50 26 26 32.5 Z" fill="#e5483a" ${THIN}/>
    ${EYES.open(0.95)}${BROWS.stern}
    <path d="M30 76 Q50 82 70 76" fill="none" stroke="#4b4d63" stroke-width="3"/>
    ${hand(32, 68, 20).replaceAll(SKIN, "#30313f").replace('fill="#ee9f95"', 'fill="#4b4d63"')}
    <g transform="translate(72 66) rotate(20)">
      <path d="M0 -10 L2.6 -2.6 L10 0 L2.6 2.6 L0 10 L-2.6 2.6 L-10 0 L-2.6 -2.6 Z" fill="#d4d9e1" ${THIN}/>
      <path d="M0 -10 L2.6 -2.6 L10 0 L2.6 2.6 Z" fill="#aab2bf" opacity=".7"/>
      <circle r="2" fill="#30313f"/>
    </g>
    ${hand(66, 70, -30).replaceAll(SKIN, "#30313f").replace('fill="#ee9f95"', 'fill="#4b4d63"')}
    <path d="M8 20 L16 16 M5 28 L13 26" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>
  `)),

  // Диджей: большие наушники, тёмные очки, пульт с пластинкой.
  h5: withEar(art(`
    ${ham({ eyes: "none", mouth: "smile", paws: "none" })}
    <path d="M23 42 C20 14 80 14 77 42" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <path d="M23 42 C20 14 80 14 77 42" fill="none" stroke="#3a3d4a" stroke-width="3.4" stroke-linecap="round"/>
    <rect x="15" y="34" width="12" height="19" rx="5.5" fill="#e5483a" ${LINE}/><rect x="17.5" y="37" width="3" height="12" rx="1.5" fill="#fff" opacity=".35"/>
    <rect x="73" y="34" width="12" height="19" rx="5.5" fill="#e5483a" ${LINE}/><rect x="75.5" y="37" width="3" height="12" rx="1.5" fill="#fff" opacity=".35"/>
    <path d="M33 33 H47 Q48 41 41 42 Q34 42 33 33 Z M53 33 H67 Q66 42 59 42 Q52 41 53 33 Z" fill="#141519" ${THIN}/>
    <path d="M47 34.5 H53" ${THIN}/>
    <path d="M36 35 l4 0 M56 35 l4 0" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>
    <rect x="14" y="68" width="72" height="22" rx="4" fill="#4a4f5c" ${LINE}/>
    <rect x="14" y="68" width="72" height="4" rx="2" fill="#6b7180"/>
    <circle cx="34" cy="80" r="8.5" fill="#141519" ${THIN}/><circle cx="34" cy="80" r="5.5" fill="none" stroke="#2f323c" stroke-width="1"/>
    <circle cx="34" cy="80" r="2.3" fill="#e5483a"/>
    <rect x="50" y="74" width="3.5" height="12" rx="1" fill="#141519"/><rect x="48" y="78" width="7.5" height="3" rx="1" fill="#f2b51b" stroke="${INK}" stroke-width=".6"/>
    <circle cx="65" cy="76" r="2.1" fill="#2fa95a"/><circle cx="73" cy="76" r="2.1" fill="#f2b51b"/><circle cx="65" cy="84" r="2.1" fill="#3a7be0"/><circle cx="73" cy="84" r="2.1" fill="#ec4f98"/>
    ${hand(28, 69, 0)}${hand(72, 69, 0)}
    <text x="4" y="22" font-size="12" font-weight="900" fill="#fff" stroke="${INK}" stroke-width=".8">♪</text>
    <text x="86" y="16" font-size="10" font-weight="900" fill="#fff" stroke="${INK}" stroke-width=".8">♫</text>
  `)),

  // Наезд: злой хомяк сжал кулаки, из ушей пар, на лбу «венка».
  attack: withEar(art(`
    <path d="M18 18 q-5 -4 -1 -9 q6 -1 5 4 M82 18 q5 -4 1 -9 q-6 -1 -5 4" fill="#fff" ${THIN}/>
    ${ham({ eyes: "open", brows: "angry", mouth: "grit", paws: "none" })}
    <path d="M63 21 q2 -3 4 0 q3 -2 3 1.5 q3 2 0 4 q-2 3 -4 0 q-3 2 -3 -1.5 q-3 -2 0 -4 Z" fill="none" stroke="#e5483a" stroke-width="1.8" stroke-linejoin="round"/>
    ${fist(33, 70, 1.15)}${fist(67, 70, 1.15)}
  `)),

  // Смыться: хомяк удирает, оглядываясь, — пыль и линии скорости.
  skip: withEar(art(`
    <path d="M2 40 H18 M0 52 H14 M4 64 H18" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    <g fill="#f3ead8" ${THIN}><circle cx="14" cy="86" r="6.5"/><circle cx="23" cy="90" r="4.5"/><circle cx="6" cy="90" r="4"/></g>
    <path d="M40 84 Q34 92 28 92 M60 84 Q70 86 78 82" fill="none" stroke="${INK}" stroke-width="7.5" stroke-linecap="round"/>
    <path d="M40 84 Q34 92 28 92 M60 84 Q70 86 78 82" fill="none" stroke="${FUR_SOLID}" stroke-width="4.5" stroke-linecap="round"/>
    ${foot(27, 92.5)}${foot(80, 82.5)}
    <g transform="translate(6 -2) rotate(12 50 55) scale(.92)">
      ${ham({ eyes: "open", brows: "worried", mouth: "open", paws: "none", feet: false })}
    </g>
    <path d="M30 58 Q20 54 14 46" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M30 58 Q20 54 14 46" fill="none" stroke="${FUR_SOLID}" stroke-width="4" stroke-linecap="round"/>
    <path d="M74 60 Q84 58 90 50" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M74 60 Q84 58 90 50" fill="none" stroke="${FUR_SOLID}" stroke-width="4" stroke-linecap="round"/>
    ${hand(13, 44, -50, 0.9)}${hand(91, 48, 40, 0.9)}
    ${drop(30, 22, 1.1)}${drop(24, 30, 0.7)}
  `)),

  // Дай-ка: огромные умоляющие глаза, лапки сложены лодочкой.
  favor: withEar(art(`
    <path d="M50 10 C46 3 36 6 40 13 L50 21 L60 13 C64 6 54 3 50 10 Z" fill="#ff6f91" ${THIN}/>
    <path d="M43 8 q2 -2 4 0" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    ${ham({ eyes: "open", eyeSize: 1.35, brows: "worried", mouth: "smile", paws: "none" })}
    <path d="M36 72 C36 66 48 66 49 72 C48 77 37 77 36 72 Z M51 72 C52 66 64 66 64 72 C63 77 52 77 51 72 Z" fill="${SKIN}" ${THIN}/>
    <ellipse cx="42.5" cy="72" rx="3" ry="1.8" fill="#ee9f95"/><ellipse cx="57.5" cy="72" rx="3" ry="1.8" fill="#ee9f95"/>
    <circle cx="35.5" cy="44" r="1" fill="#cdeeff"/>
  `)),

  // Подглядеть: смотрит в бинокль, держит его лапками.
  future: withEar(art(`
    <path d="M82 14 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" fill="#fff" ${THIN}/>
    <path d="M14 22 l1.4 3.4 l3.4 1.4 l-3.4 1.4 l-1.4 3.4 l-1.4 -3.4 l-3.4 -1.4 l3.4 -1.4 Z" fill="#fff" ${THIN}/>
    ${ham({ eyes: "none", mouth: "open", paws: "none" })}
    <rect x="44" y="32" width="12" height="8" rx="2" fill="#2c2f3a" ${THIN}/>
    <path d="M28 30 h14 v14 h-14 Z" fill="none"/>
    <circle cx="38" cy="36" r="9.5" fill="#2c2f3a" ${LINE}/><circle cx="62" cy="36" r="9.5" fill="#2c2f3a" ${LINE}/>
    <circle cx="38" cy="36" r="6.2" fill="url(#bhLens)" stroke="#8a93a2" stroke-width="1.4"/><circle cx="62" cy="36" r="6.2" fill="url(#bhLens)" stroke="#8a93a2" stroke-width="1.4"/>
    <path d="M34.5 33 Q36 31 38.5 31.5 M58.5 33 Q60 31 62.5 31.5" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    ${hand(29, 41, 40)}${hand(71, 41, -40)}
  `).replace("</defs>", `<radialGradient id="bhLens" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#bfe8ff"/><stop offset="1" stop-color="#3a8fd0"/></radialGradient></defs>`)),

  // Ни фига!: строгий хомяк выставил вперёд раскрытую лапу.
  nope: withEar(art(`
    <path d="M8 12 L22 26 M22 12 L8 26" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>
    ${ham({ eyes: "open", brows: "stern", mouth: "flat", paws: "none" })}
    ${hand(38, 69, 10)}
    <path d="M62 66 Q70 58 74 48" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M62 66 Q70 58 74 48" fill="none" stroke="${FUR_SOLID}" stroke-width="5" stroke-linecap="round"/>
    <g transform="translate(77 38) rotate(8) scale(2.1)">${fingers()}<ellipse rx="4" ry="3.3" fill="${SKIN}" ${THIN}/><ellipse cx="0" cy=".6" rx="1.6" ry="1.1" fill="#ee9f95"/></g>
    <path d="M90 22 L94 16 M95 30 L100 27 M86 18 L87 12" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
  `)),
};

export const CARD_ART = { ...ACTION_ART, ...REAL_ART };
