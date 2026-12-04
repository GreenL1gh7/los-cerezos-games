import {
  colorNames,
  colorOf,
  hues,
  money,
  portraitPath,
  tokenNames,
  tokenOf,
} from "./game.mjs";
import { escapeHtml, playerLabel } from "./player-identity.mjs";

const metrics = [
  { id: "chance", label: "Шансы", name: "Шанс победы", unit: "%" },
  { id: "capital", label: "Капитал", name: "Чистый капитал", unit: "₽" },
  { id: "paid", label: "Выплаты", name: "Выплачено за партию", unit: "₽" },
  {
    id: "received",
    label: "Поступления",
    name: "Получено за партию",
    unit: "₽",
  },
];
const colorsOf = (p) => hues[colorOf(p)] || hues[0];
const plural = new Intl.PluralRules("ru");
const throwWord = (n) =>
  ({ one: "бросок", few: "броска", many: "бросков", other: "броска" })[
    plural.select(n)
  ];
const rub = (n) => money(n) + " ₽";
const amount = (v, metric) =>
  !Number.isFinite(v)
    ? "Нет данных"
    : metric.id === "chance"
      ? v.toLocaleString("ru-RU", { maximumFractionDigits: 1 }) + " %"
      : rub(v);

function records(g, report) {
  const stats = [
    ["rentReceived", "Доход от аренды", rub],
    ["paid", "Всего выплачено", rub],
    ["rolls", "Броски кубиков", (n) => money(n) + " " + throwWord(n)],
  ];
  const cards = stats
    .map(([key, title, format]) => {
      const values = g.players.map((p) => report.players?.[p.id]?.[key]);
      const max = Math.max(0, ...values.filter(Number.isFinite));
      const leaders = g.players.filter((p, i) => values[i] === max);
      if (!max || leaders.length === g.players.length) return "";
      return (
        '<div class="fc-record"><span>' +
        title +
        "</span><b>" +
        format(max) +
        "</b><div>" +
        leaders.map((p) => playerLabel(p)).join("") +
        "</div></div>"
      );
    })
    .join("");
  return cards
    ? '<section class="fc-records"><h3>' +
        (report.partial ? "Рекорды по журналу" : "Рекорды партии") +
        "</h3><div>" +
        cards +
        "</div></section>"
    : "";
}

export function finalHighlights(g, report) {
  const winner = g.players[g.turn];
  if (!winner) return "";
  const seat = colorOf(winner),
    token = tokenOf(winner);
  const paper = Array.from(
    { length: 16 },
    (_, i) =>
      '<i style="--x:' +
      ((i * 47 + 8) % 99) +
      "%;--y:" +
      ((i * 31 + 9) % 94) +
      "%;--turn:" +
      (-65 + ((i * 27) % 145)) +
      "deg;--delay:" +
      (i % 5) * 0.07 +
      's"></i>',
  ).join("");
  return (
    '<section class="fc-winner" style="--fc-seat:' +
    colorsOf(winner) +
    '">' +
    '<div class="fc-confetti" aria-hidden="true">' +
    paper +
    "</div>" +
    '<div class="fc-citation"><small>Победитель партии</small><h3>' +
    escapeHtml(winner.name) +
    "</h3>" +
    '<span><i aria-hidden="true"></i>' +
    escapeHtml(tokenNames[token]) +
    " · " +
    escapeHtml(colorNames[seat]) +
    "</span>" +
    "<b>Раунд " +
    escapeHtml(g.round) +
    "</b></div>" +
    '<div class="fc-medal"><img src="' +
    portraitPath(token, seat) +
    '" alt=""></div></section>' +
    records(g, report)
  );
}

const rowsOf = (report, metric) =>
  Array.isArray(report.series?.[metric.id]) ? report.series[metric.id] : [];
const finiteAt = (row, p) => Number.isFinite(row?.values?.[p.id]);
const available = (rows, players) =>
  rows.some((row) => players.some((p) => finiteAt(row, p)));
const makeState = (g, report) => {
  const metric =
    metrics.find(
      (m) =>
        rowsOf(report, m).filter((row) =>
          g.players.some((p) => finiteAt(row, p)),
        ).length > 1,
    ) || metrics.find((m) => available(rowsOf(report, m), g.players));
  const rows = metric ? rowsOf(report, metric) : [];
  return {
    metric,
    rows,
    index: Math.max(0, rows.length - 1),
    hidden: new Set(),
  };
};
const xAt = (i, n) => (n === 1 ? 50 : (100 * i) / (n - 1));
const yAt = (v, axis) => (100 * (axis.max - v)) / (axis.max - axis.min);
const fixed = (v) => +v.toFixed(3);
function limits(rows, players, metric) {
  if (metric.id === "chance") return { min: 0, max: 100 };
  let min = 0,
    max = 0;
  for (const row of rows)
    for (const p of players)
      if (finiteAt(row, p)) {
        min = Math.min(min, row.values[p.id]);
        max = Math.max(max, row.values[p.id]);
      }
  const half = Math.max((max - min) / 2, 1);
  const base = 10 ** Math.floor(Math.log10(half));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * base >= half) * base;
  return {
    min: Math.floor(min / step) * step,
    max: Math.ceil(max / step) * step || (min === 0 ? step * 2 : 0),
  };
}
const axisNumber = (v, metric) =>
  v.toLocaleString("ru-RU", {
    notation: Math.abs(v) >= 10000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }) + (metric.id === "chance" ? "%" : " ₽");

// Each segment joins adjacent recorded observations only. Concentric strokes
// reveal coincident paths without moving either player's data vertically.
function plot(rows, players, metric, index) {
  const axis = limits(rows, players, metric);
  const series = new Map();
  const single = new Map();
  for (let i = 0; i < rows.length; i++) {
    const shared = new Map();
    for (const p of players) {
      if (!finiteAt(rows[i], p)) continue;
      const v = rows[i].values[p.id];
      if (i && finiteAt(rows[i - 1], p)) {
        const start = rows[i - 1].values[p.id],
          key = start + "|" + v;
        let s = shared.get(key);
        if (!s) shared.set(key, (s = { start, end: v, players: [] }));
        s.players.push(p);
      } else if (!finiteAt(rows[i + 1], p)) {
        const key = i + "|" + v;
        if (!single.has(key)) single.set(key, { i, v, inks: [] });
        single.get(key).inks.push(colorsOf(p));
      }
    }
    for (const { start, end, players: group } of shared.values()) {
      const d =
        "M" +
        fixed(xAt(i - 1, rows.length)) +
        " " +
        fixed(yAt(start, axis)) +
        "L" +
        fixed(xAt(i, rows.length)) +
        " " +
        fixed(yAt(end, axis));
      group.forEach((p, j) => {
        const width = 2.5 + (group.length - j - 1) * 2.1,
          key = p.id + "|" + width;
        let stroke = series.get(key);
        if (!stroke)
          series.set(key, (stroke = { width, color: colorsOf(p), parts: [] }));
        stroke.parts.push(d);
      });
    }
  }
  const paths = [...series.values()]
    .sort((a, b) => b.width - a.width)
    .map(
      (s) =>
        '<path d="' +
        s.parts.join("") +
        '" fill="none" stroke="' +
        s.color +
        '" stroke-width="' +
        s.width +
        '" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>',
    )
    .join("");
  const isolated = [...single.values()]
    .map(
      ({ i, v, inks }) =>
        '<i class="fc-isolated" style="--x:' +
        fixed(xAt(i, rows.length)) +
        "%;--y:" +
        fixed(yAt(v, axis)) +
        "%;background:" +
        pointColor(inks) +
        '"></i>',
    )
    .join("");
  const grid = [0, 1, 2]
    .map(
      (k) =>
        "<span>" +
        axisNumber(axis.max - (k * (axis.max - axis.min)) / 2, metric) +
        "</span>",
    )
    .join("");
  const hasDisplay = players.length && available(rows, players);
  return (
    '<div class="fc-axis" aria-hidden="true">' +
    grid +
    '</div><div class="fc-plot" data-fc-plot aria-hidden="true">' +
    '<div class="fc-grid"></div><svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">' +
    paths +
    "</svg>" +
    isolated +
    "<div data-fc-cursor>" +
    cursor(rows, index, players, axis) +
    "</div>" +
    (hasDisplay
      ? ""
      : '<small class="fc-no-series">' +
        (players.length
          ? "Нет данных для выбранных игроков"
          : "Выберите игрока под графиком") +
        "</small>") +
    '</div><div class="fc-ends" aria-hidden="true">' +
    (rows.length > 1
      ? "<span>" +
        escapeHtml(rows[0].label) +
        "</span><span>" +
        escapeHtml(rows.at(-1).label) +
        "</span>"
      : "<span>" + escapeHtml(rows[0].label) + "</span>") +
    "</div>"
  );
}
function pointColor(inks) {
  if (inks.length === 1) return inks[0];
  const slices = inks.map(
    (color, k) =>
      color +
      " " +
      (100 * k) / inks.length +
      "% " +
      (100 * (k + 1)) / inks.length +
      "%",
  );
  return "conic-gradient(" + slices.join(",") + ")";
}
function cursor(rows, index, players, axis) {
  const points = new Map();
  for (const p of players)
    if (finiteAt(rows[index], p)) {
      const v = rows[index].values[p.id];
      if (!points.has(v)) points.set(v, []);
      points.get(v).push(colorsOf(p));
    }
  const dots = [...points]
    .map(([v, inks]) => {
      return (
        '<i class="fc-mark" style="top:' +
        fixed(yAt(v, axis)) +
        "%;background:" +
        pointColor(inks) +
        '"></i>'
      );
    })
    .join("");
  return (
    '<span class="fc-hair" style="left:' +
    fixed(xAt(index, rows.length)) +
    '%">' +
    dots +
    "</span>"
  );
}
function legend(g, state) {
  const row = state.rows[state.index];
  return g.players
    .map(
      (p, i) =>
        '<button type="button" class="fc-key" data-fc-player="' +
        i +
        '" aria-pressed="' +
        !state.hidden.has(p.id) +
        '" style="--fc-ink:' +
        colorsOf(p) +
        '"><span class="fc-key-name">' +
        '<i aria-hidden="true"></i>' +
        escapeHtml(p.name) +
        '</span><b data-fc-value="' +
        i +
        '">' +
        amount(row?.values?.[p.id], state.metric) +
        "</b></button>",
    )
    .join("");
}
function pane(g, state) {
  const players = g.players.filter((p) => !state.hidden.has(p.id));
  return (
    '<div class="fc-graph" data-fc-graph>' +
    plot(state.rows, players, state.metric, state.index) +
    "</div>" +
    '<div class="fc-period"><label>Момент партии <select data-fc-period>' +
    state.rows
      .map(
        (r, i) =>
          '<option value="' +
          i +
          '"' +
          (i === state.index ? " selected" : "") +
          ">" +
          escapeHtml(r.label) +
          "</option>",
      )
      .join("") +
    '</select></label></div><div class="fc-keys" aria-label="Игроки на графике">' +
    legend(g, state) +
    "</div>"
  );
}

export function finalCharts(g, report) {
  const state = makeState(g, report);
  if (!state.metric)
    return '<section class="fc-history"><h3>Ход партии</h3><p class="fc-empty">Для этой партии история по раундам не сохранилась.</p></section>';
  return (
    '<section class="fc-history" data-fc-history><h3>Ход партии</h3><div class="fc-tabs" role="group" aria-label="Показатель графика">' +
    metrics
      .map(
        (m) =>
          '<button type="button" data-fc-metric="' +
          m.id +
          '" aria-pressed="' +
          (m === state.metric) +
          '" ' +
          (available(rowsOf(report, m), g.players) ? "" : "disabled") +
          ">" +
          m.label +
          "</button>",
      )
      .join("") +
    '</div><div class="fc-pane" data-fc-pane>' +
    pane(g, state) +
    "</div></section>"
  );
}

const attached = new WeakMap();
export function bindFinalCharts(root, g, report) {
  const el = root?.matches?.("[data-fc-history]")
    ? root
    : root?.querySelector("[data-fc-history]");
  if (!el) return;
  attached.get(el)?.abort();
  const life = new AbortController(),
    opts = { signal: life.signal };
  attached.set(el, life);
  const state = makeState(g, report);
  if (!state.metric) return;
  function choose(n) {
    if (
      !Number.isInteger(n) ||
      n < 0 ||
      n >= state.rows.length ||
      n === state.index
    )
      return;
    state.index = n;
    const players = g.players.filter((p) => !state.hidden.has(p.id));
    el.querySelector("[data-fc-period]").value = String(n);
    el.querySelector("[data-fc-cursor]").innerHTML = cursor(
      state.rows,
      n,
      players,
      limits(state.rows, players, state.metric),
    );
    for (const b of el.querySelectorAll("[data-fc-value]")) {
      const p = g.players[Number(b.dataset.fcValue)];
      b.textContent = amount(state.rows[n]?.values?.[p.id], state.metric);
    }
  }
  el.addEventListener(
    "click",
    (e) => {
      const metricButton = e.target.closest("[data-fc-metric]"),
        playerButton = e.target.closest("[data-fc-player]");
      if (metricButton) {
        const metric = metrics.find(
          (m) => m.id === metricButton.dataset.fcMetric,
        );
        if (metric === state.metric || !metric || metricButton.disabled) return;
        const label = state.rows[state.index].label,
          wasLast = state.index === state.rows.length - 1;
        state.rows = rowsOf(report, metric);
        const match = state.rows.findIndex((r) => r.label === label);
        state.index = wasLast
          ? state.rows.length - 1
          : match >= 0
            ? match
            : Math.min(state.index, state.rows.length - 1);
        state.metric = metric;
        for (const b of el.querySelectorAll("[data-fc-metric]"))
          b.setAttribute("aria-pressed", String(b === metricButton));
        el.querySelector("[data-fc-pane]").innerHTML = pane(g, state);
      } else if (playerButton) {
        const p = g.players[Number(playerButton.dataset.fcPlayer)];
        if (state.hidden.has(p.id)) state.hidden.delete(p.id);
        else state.hidden.add(p.id);
        playerButton.setAttribute(
          "aria-pressed",
          String(!state.hidden.has(p.id)),
        );
        el.querySelector("[data-fc-graph]").innerHTML = plot(
          state.rows,
          g.players.filter((q) => !state.hidden.has(q.id)),
          state.metric,
          state.index,
        );
      } else {
        const target = e.target.closest("[data-fc-plot]");
        if (target) {
          const box = target.getBoundingClientRect();
          choose(
            Math.max(
              0,
              Math.min(
                state.rows.length - 1,
                Math.round(
                  ((e.clientX - box.left) / box.width) *
                    (state.rows.length - 1),
                ),
              ),
            ),
          );
        }
      }
    },
    opts,
  );
  el.addEventListener(
    "change",
    (e) => {
      if (e.target.matches("[data-fc-period]")) choose(Number(e.target.value));
    },
    opts,
  );
}
