// Пиксельная графика FLIP'ОПОПИИ: шрифт, значки карт и персонажи.
// Всё рисуется кодом в SVG — никаких картинок качать не нужно.
import { AVATAR_COLORS, COLORS } from "./flip-game.mjs";

const HEX = {
  red: "#d64533", yellow: "#e9ad1f", green: "#2f9a55", blue: "#2f6cc9",
  pink: "#e5468f", teal: "#17a7a3", orange: "#f07b28", violet: "#9358e6",
};

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return "#" + [n >> 16, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, "0")).join("");
}

// rows: массив строк одинаковой длины; palette: символ → цвет. «.» — пусто.
export function pixelSvg(rows, palette, cls = "px") {
  const h = rows.length;
  const w = rows[0].length;
  const byColor = {};
  rows.forEach((row, y) => {
    for (let x = 0; x < w; ) {
      const c = row[x];
      let end = x + 1;
      while (end < w && row[end] === c) end++;
      if (c !== "." && palette[c]) (byColor[palette[c]] ||= []).push(`M${x} ${y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });
  const paths = Object.entries(byColor).map(([fill, d]) => `<path fill="${fill}" d="${d.join("")}"/>`).join("");
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${paths}</svg>`;
}

function grid(w, h, fn) {
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => fn(x, y) || ".").join(""));
}

// ---------- Пиксельный шрифт 5×7 ----------
const FONT = {
  0: [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  1: ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  2: [".###.", "#...#", "....#", "..##.", ".#...", "#....", "#####"],
  3: [".###.", "#...#", "....#", "..##.", "....#", "#...#", ".###."],
  4: ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  5: ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  6: ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
  7: ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  8: [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  9: [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
};

export function textSvg(str, cls = "px txt") {
  const chars = [...String(str)];
  const underline = str === "6" || str === "9";
  const rows = Array.from({ length: underline ? 9 : 7 }, (_, y) =>
    chars.map((c) => (y < 7 ? FONT[c][y] : y === 8 ? "#####" : ".....")).join("."),
  );
  return pixelSvg(rows, { "#": "currentColor" }, cls);
}

// ---------- Значки действий ----------
const dist = (x, y, cx, cy) => Math.hypot(x - cx, y - cy);
const ICONS = {
  skip: grid(11, 11, (x, y) => {
    const d = dist(x, y, 5, 5);
    if (d >= 3.7 && d <= 5.3) return "#";
    if (Math.abs(x + y - 10) <= 0.6 && d < 4) return "#";
  }),
  skipall: grid(17, 9, (x, y) => {
    for (const cx of [4, 12]) {
      const d = dist(x, y, cx, 4);
      if (d >= 2.8 && d <= 4.3) return "#";
      if (Math.abs(x - cx + (y - 4)) <= 0.6 && d < 3) return "#";
    }
  }),
  rev: [
    "......#...", "......##..", ".########.", "......##..", "......#...",
    "...#......", "..##......", ".########.", "..##......", "...#......",
  ],
  flip: grid(11, 11, (x, y) => {
    const d = dist(x, y, 5, 5);
    if (d <= 5.3 && x <= 5) return "#"; // солнце — закрашенная половина
    if (d >= 3.8 && d <= 5.3) return "#"; // луна — контур
  }),
};

// Самоцвет из четырёх цветов стороны — значок карт «Любой цвет».
function gem(side) {
  const [a, b, c, d] = COLORS[side];
  const rows = grid(11, 11, (x, y) => {
    if (Math.abs(x - 5) + Math.abs(y - 5) > 5) return null;
    if (x === 3 && y === 3) return "w";
    if (Math.abs(x - 5) + Math.abs(y - 5) === 5) return "k";
    return y < 5 ? (x < 5 ? "a" : "b") : x < 5 ? "c" : "d";
  });
  return pixelSvg(rows, { a: HEX[a], b: HEX[b], c: HEX[c], d: HEX[d], w: "#ffffffcc", k: "#00000055" }, "px gem");
}

export function faceArt(f, side) {
  switch (f.k) {
    case "num": return { big: textSvg(String(f.n)), small: textSvg(String(f.n)) };
    case "draw1": return { big: textSvg("+1"), small: textSvg("+1") };
    case "draw5": return { big: textSvg("+5"), small: textSvg("+5") };
    case "wild": return { big: gem(side), small: gem(side) };
    case "wild2": return { big: gem(side) + textSvg("+2", "px txt sub"), small: textSvg("+2") };
    case "wildcolor": return { big: gem(side) + textSvg("+?", "px txt sub"), small: textSvg("+?") };
    default: {
      const icon = pixelSvg(ICONS[f.k], { "#": "currentColor" }, "px icon");
      return { big: icon, small: icon };
    }
  }
}

export const sideIcon = (side) =>
  side === "day"
    ? pixelSvg(grid(11, 11, (x, y) => {
        const d = dist(x, y, 5, 5);
        if (d <= 2.9) return "#";
        if ((x === 5 || y === 5 || x === y || x + y === 10) && d >= 4 && d <= 5.3) return "#";
      }), { "#": "currentColor" }, "px")
    : pixelSvg(grid(11, 11, (x, y) => (dist(x, y, 5, 5) <= 5 && dist(x, y, 7.5, 3.5) > 4 ? "#" : null)), { "#": "currentColor" }, "px");

// ---------- Персонажи ----------
// Свои блочные головы 12×12. P — цвет игрока (шапка, ошейник, шарф), остальное — свои цвета.
export const CHARACTERS = [
  { name: "Свинка", rows: [
    "............", ".qq......qq.", ".qqp....pqq.", ".pppppppppp.", ".pppppppppp.", ".ppKppppKpp.",
    ".pppppppppp.", ".pppqqqqqpp.", ".pppqKqKqpp.", ".pppqqqqqpp.", "..pppppppp..", "..PPPPPPPP.."] },
  { name: "Кот", rows: [
    "............", ".c........c.", ".cc......cc.", ".cRc....cRc.", ".cdcddddcdc.", ".cccccccccc.",
    ".cEKccccEKc.", ".cccccccccc.", "WccccRRccccW", ".ccccWWcccc.", "..PPPPPPPP..", "....PYYP...."] },
  { name: "Корова", rows: [
    "............", ".hh......hh.", "..hh....hh..", ".KWWWWWKKWK.", "KKWWWWWKKWKK", ".WWKWWWWKWW.",
    ".KKWWWWWWWW.", ".WWnnnnnnWW.", ".WWnKnnKnWW.", ".WWnnnnnnWW.", "..PPPPPPPP..", ".....YY....."] },
  { name: "Овечка", rows: [
    "...WWWWWW...", "..WWWWWWWW..", ".WWWWWWWWWW.", "tWWttttttWWt", ".WWttttttWW.", ".WWtKttKtWW.",
    "..WttttttW..", "...ttRRtt...", "....tttt....", "...PPPPPP...", "..PPPPPPPP..", "............"] },
  { name: "Курица", rows: [
    ".....RR.....", "....RRR.....", "...WWWWWW...", "..WWWWWWWW..", "..WKWWWWKW..", "..WWWYYWWW..",
    "..WWWYYWWW..", "..WWWRRWWW..", "..WWWWWWWW..", "...WWWWWW...", "...PPPPPP...", "............"] },
  { name: "Лис", rows: [
    "............", ".oo......oo.", ".oKo....oKo.", ".oooooooooo.", ".oooooooooo.", ".ooKKooKKoo.",
    ".oooooooooo.", ".WWWooooWWW.", "..WWWWWWWW..", "...WWKKWW...", "....WWWW....", "..PPPPPPPP.."] },
  { name: "Пёс", rows: [
    "............", "............", ".BB.bbbb.BB.", "BBBbbbbbbBBB", "BBbbbbbbbbBB", "BBbKbbbbKbBB",
    ".Bbbbbbbbbb.", "..bbwwwwbb..", "..bwwKKwwb..", "...wwRRww...", "..PPPPPPPP..", ".....YY....."] },
  { name: "Шахтёр", rows: [
    "....PPPP....", "..PPPYYPPP..", ".PPPPYYPPPP.", ".DDDDDDDDDD.", "..SSSSSSSS..", "..SKKSSKKS..",
    "..SSSSSSSS..", "..SSSssSSS..", "..SBBBBBBS..", "...SSSSSS...", "..PPPPPPPP..", ".PPPPPPPPPP."] },
  { name: "Рыцарь", rows: [
    ".....PP.....", "....PPP.....", "...GGGGGG...", "..GGGGGGGG..", "..GwGGGGGG..", "..KKKKKKKK..",
    "..GGKGGKGG..", "..GGGGGGGG..", "..gGGGGGGg..", "...gggggg...", "..PPPPPPPP..", ".PPPPYYPPPP."] },
  { name: "Маг", rows: [
    "......P.....", ".....PPP....", "....PPYPP...", "...PPPPPPP..", ".DDDDDDDDDD.", "..SSSSSSSS..",
    "..SKKSSKKS..", "..SSSSSSSS..", "..WWSSSSWW..", "..WWWWWWWW..", ".PPWWWWWWPP.", ".PPPWWWWPPP."] },
];

const FIXED = {
  S: "#e7b087", s: "#c98d62", K: "#2b2b33", W: "#f5f3ee", w: "#ffffff", Y: "#f2c94c",
  G: "#a3a8ae", g: "#6c7278", B: "#7b4f2c", R: "#e8657a", E: "#6ad06a",
  p: "#f2a6b3", q: "#d97a8c", c: "#f0a35a", d: "#c9772f", h: "#efe3c2", n: "#f2b8c0",
  t: "#d9b48c", o: "#e8833a", b: "#b07a46",
};

const avatarCache = new Map();
export function avatarSvg(avatar) {
  const ch = CHARACTERS[avatar?.ch] ? avatar.ch : 0;
  const color = AVATAR_COLORS[avatar?.color] ? avatar.color : 0;
  const key = ch + ":" + color;
  if (!avatarCache.has(key)) {
    const p = AVATAR_COLORS[color].hex;
    avatarCache.set(key, pixelSvg(CHARACTERS[ch].rows, { ...FIXED, P: p, D: shade(p, -0.35) }, "px avatar"));
  }
  return avatarCache.get(key);
}
