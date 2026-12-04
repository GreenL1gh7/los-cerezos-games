import { cashBookView, cashCategory } from "./cash-book.mjs";
import { snapshotSeries } from "./match-snapshots.mjs";
import { finalHighlights, finalCharts } from "./final-charts.mjs";
import { board, money } from "./game.mjs";
import { legacyFlow, oldDeal } from "./estate-history.mjs";
import { escapeHtml, playerLabel } from "./player-identity.mjs";
import { estateColor } from "./estate-names.mjs";

const rollForm = new Intl.PluralRules("ru");
const rollWords = {
  one: "бросок",
  few: "броска",
  many: "бросков",
  other: "бросков",
};
const rub = (n) => money(n) + " ₽";
const amount = (value) => Number(value.replace(/\s/g, ""));
const byTitle = new Map();
board.forEach((t, i) =>
  byTitle.set(t.name, [...(byTitle.get(t.name) || []), i]),
);
const cardNames = {
  chance: "Шанс",
  chest: "Казна",
  street: "Улицы",
  station: "Вокзалы",
  utility: "Предприятия",
  tax: "Налоги",
  luxury: "Налоги",
  jail: "Тюрьма",
  arrest: "Под арест",
  start: "Старт",
  park: "Парковка",
};
function ledgerRow(e, actor, resolve, g, next, pending) {
  if (e.flow) return e.flow;
  const txt = e.text;
  if (txt.startsWith("К оплате")) return null;
  let m = txt.match(/^Оплачено · (.+?) → (.+?) · ([\d\s]+) ₽ · (.+)\.$/u);
  if (m)
    return {
      from: resolve(m[1]),
      to: resolve(m[2]),
      amount: amount(m[3]),
      reason: m[4],
    };
  m = txt.match(
    /^(.+?) объявляет банкротство\. Получатель — (.+?), остаток ([\d\s]+) ₽ и владения\.$/u,
  );
  if (m && !next?.flow && amount(m[3]))
    return {
      from: resolve(m[1]),
      to: resolve(m[2]),
      amount: amount(m[3]),
      reason: pending?.reason,
    };
  if (e.icon === "exchange" && txt.startsWith("Обмен заключён.")) {
    const d = e.deal || oldDeal(e, g);
    if (d) {
      const cash = d.give.cash - d.take.cash;
      return {
        from: cash > 0 ? d.from : d.to,
        to: cash > 0 ? d.to : d.from,
        amount: Math.abs(cash),
      };
    }
  }
  m = txt.match(/^(.+?) проходит старт: \+200 ₽\.$/u);
  if (m)
    return { to: resolve(m[1]), amount: 200, reason: "Проход через старт" };
  if (txt === "Билет до старта! Получено 200 ₽.")
    return { to: actor, amount: 200, reason: "Билет до старта" };
  if (
    (e.icon === "chest" || e.icon === "chance") &&
    (m = txt.match(/ · \+([\d\s]+) ₽\.$/u))
  )
    return { to: actor, amount: amount(m[1]) };
  m = txt.match(/^(.+?) платит банку ([\d\s]+) ₽ и выходит из тюрьмы\.$/u);
  if (m)
    return {
      from: resolve(m[1]),
      amount: amount(m[2]),
      reason: "Выкуп из тюрьмы",
    };
  if (/ покупает «| · [^·]+ · [−+][\d\s]+ ₽\.$/u.test(txt)) {
    for (const [i, t] of board.entries())
      if (t.price && txt.includes(t.name)) {
        const row = legacyFlow(e, i, g.players);
        if (row) return row;
      }
  }
  return null;
}
export function matchFigures(g, { withSeries = true } = {}) {
  const players = Object.fromEntries(
    g.players.map((p) => [
      p.id,
      {
        sources: { received: {}, paid: {} },
        rolls: 0,
        doubles: 0,
        laps: 0,
        arrests: 0,
        paid: 0,
        received: 0,
        rentPaid: 0,
        rentReceived: 0,
        visits: Array(board.length).fill(0),
      },
    ]),
  );
  const nameIds = new Map();
  function remember(name, id) {
    if (name && id)
      nameIds.set(
        name,
        nameIds.has(name) && nameIds.get(name) !== id ? null : id,
      );
  }
  for (const p of g.players) remember(p.name, p.id);
  const events = g.log.slice().reverse();
  const series = withSeries ? snapshotSeries(g) : null,
    checkpoints = withSeries
      ? new Map((g.graphHistory || []).map((s) => [s.upto, s.label]))
      : null;
  const openingComplete = events.some((e) =>
    e.text.startsWith("Партия началась."),
  );
  const cashPoint = (label) => {
    for (const kind of ["paid", "received"])
      series[kind].push({
        label,
        values: Object.fromEntries(
          Object.entries(players).map(([id, p]) => [id, p[kind]]),
        ),
      });
  };
  if (series && openingComplete) cashPoint("Старт");
  for (const e of events) {
    for (const m of e.mentions || []) remember(m.name, m.id);
    if (e.flow) {
      remember(e.flow.payer, e.flow.from);
      remember(e.flow.payee, e.flow.to);
    }
  }
  const resolve = (name) => nameIds.get(name) || null;
  const positions = new Map(),
    receipts = new Set();
  let partial = !events.some((e) => e.text.startsWith("Партия началась.")),
    actor = null,
    pending = null,
    expected = -1;
  // Logged arrivals include both the square that triggers a move and its destination.
  const visit = (id, i) => {
    if (players[id] && board[i]) {
      players[id].visits[i]++;
      positions.set(id, i);
    }
  };
  function apply(flow, entry) {
    if (
      !flow ||
      flow.pending ||
      !flow.amount ||
      (flow.seq && receipts.has(flow.seq))
    )
      return;
    if (flow.seq) receipts.add(flow.seq);
    const category = cashCategory(flow, entry, pending);
    const rent =
      flow.estate?.kind === "rent" ||
      flow.reason?.startsWith("Аренда ·") ||
      (flow.reason === "Банкротство" &&
        pending &&
        pending.from === flow.from &&
        pending.to === flow.to &&
        pending.reason?.startsWith("Аренда ·"));
    const payer = players[flow.from],
      payee = players[flow.to];
    if (payer) {
      payer.paid += flow.amount;
      payer.sources.paid[category] =
        (payer.sources.paid[category] || 0) + flow.amount;
      if (rent) payer.rentPaid += flow.amount;
    }
    if (payee) {
      payee.received += flow.amount;
      payee.sources.received[category] =
        (payee.sources.received[category] || 0) + flow.amount;
      if (rent) payee.rentReceived += flow.amount;
    }
  }
  for (const [n, e] of events.entries()) {
    if (series && n > 0) {
      const recorded = checkpoints.get(n);
      if (recorded && recorded !== "Старт") cashPoint(recorded);
      else if (
        !recorded &&
        (!g.graphHistory?.length || n < g.graphHistory[0].upto) &&
        events[n - 1].round !== e.round
      )
        cashPoint("Раунд " + events[n - 1].round);
    }
    const txt = e.text;
    const throwMatch =
      e.icon === "dice" &&
      txt.match(/^(.+?) бросает кубики: ([1-6]) \+ ([1-6])\.$/u);
    if (throwMatch) {
      actor = e.mentions?.[0]?.id || resolve(throwMatch[1]);
      const dice = e.dice || [Number(throwMatch[2]), Number(throwMatch[3])],
        s = players[actor];
      expected =
        ((positions.get(actor) ?? 0) + dice[0] + dice[1]) % board.length;
      if (s) {
        s.rolls++;
        if (dice[0] === dice[1]) s.doubles++;
      } else partial = true;
    }
    const stop = txt.match(/^(.+?) — (.+)\.$/u),
      spots = stop && byTitle.get(stop[2]);
    if (Number.isInteger(e.landing) || spots) {
      const id = e.mentions?.[0]?.id || resolve(stop?.[1]) || actor;
      const i =
        e.landing ??
        (spots.includes(expected)
          ? expected
          : spots.length === 1
            ? spots[0]
            : -1);
      if (id && i >= 0) visit(id, i);
      else partial = true;
    }
    const arrest = txt.endsWith(" отправляется в тюрьму.");
    if (arrest || e.arrival === 10) {
      const id =
        e.mentions?.[0]?.id ||
        resolve(txt.slice(0, -" отправляется в тюрьму.".length)) ||
        actor;
      if (players[id]) {
        players[id].arrests++;
        visit(id, 10);
      } else partial = true;
    }
    if (e.arrival === 0 || txt === "Билет до старта! Получено 200 ₽.")
      visit(e.flow?.to || actor, 0);
    if (e.flow?.pending) {
      pending = e.flow;
      continue;
    }
    if (txt.startsWith("К оплате · ")) {
      const m = txt.match(/^К оплате · (.+?) → (.+?) · [\d\s]+ ₽ · (.+)\.$/u);
      if (m) pending = { from: resolve(m[1]), to: resolve(m[2]), reason: m[3] };
      continue;
    }
    const flow = ledgerRow(e, actor, resolve, g, events[n + 1], pending);
    apply(flow, e);
    if (
      ["Проход через старт", "Остановка на старте"].includes(flow?.reason) &&
      players[flow.to]
    )
      players[flow.to].laps++;
    if (
      txt.startsWith("Оплачено · ") ||
      txt.endsWith(" выбывает из игры.") ||
      txt.startsWith("Аренда отменена.")
    )
      pending = null;
  }
  for (const p of g.players) {
    const s = players[p.id];
    if (1500 + s.received - s.paid !== p.balance) partial = true;
  }
  if (series) cashPoint(g.phase === "won" ? "Финиш" : "Сейчас");
  return { players, partial, series };
}
function stat(label, value, tone = "") {
  return (
    "<div><dt>" +
    label +
    '</dt><dd class="' +
    tone +
    '">' +
    value +
    "</dd></div>"
  );
}
function playerBreakdown(p, s, open) {
  const ranked = s.visits
    .map((count, i) => ({ i, count }))
    .filter((r) => r.count)
    .sort((a, b) => b.count - a.count || a.i - b.i);
  const kinds = new Map();
  for (const { i, count } of ranked) {
    const name = cardNames[board[i].kind];
    kinds.set(name, (kinds.get(name) || 0) + count);
  }
  return (
    '<details class="final-player" ' +
    (open ? "open" : "") +
    "><summary>" +
    playerLabel(p) +
    "<small>" +
    s.rolls +
    " " +
    rollWords[rollForm.select(s.rolls)] +
    '</small></summary><div class="final-player-body"><h3>Деньги за партию</h3><dl class="final-metrics">' +
    stat("Заплатил всего", rub(s.paid), "cash-minus") +
    stat("Получил всего", rub(s.received), "cash-plus") +
    stat("Аренда уплачена", rub(s.rentPaid), "cash-minus") +
    stat("Аренда получена", rub(s.rentReceived), "cash-plus") +
    "</dl>" +
    cashBookView(s.sources) +
    '<h3>Движение по полю</h3><dl class="final-metrics movement-stats">' +
    stat("Броски", s.rolls) +
    stat("Дубли", s.doubles) +
    stat("Круги через старт", s.laps) +
    stat("Аресты", s.arrests) +
    "</dl>" +
    (ranked.length
      ? "<h3>Посещённые клетки <small>" +
        ranked.length +
        " из " +
        board.length +
        '</small></h3><p class="visit-types">' +
        [...kinds]
          .sort((a, b) => b[1] - a[1])
          .map(([name, n]) => "<span>" + name + " <b>" + n + "</b></span>")
          .join("") +
        '</p><ol class="visit-ranking">' +
        ranked
          .map(
            ({ i, count }) =>
              '<li style="--group:' +
              estateColor(board[i]) +
              ";--share:" +
              (100 * count) / ranked[0].count +
              '%"><span>' +
              escapeHtml(board[i].name) +
              (byTitle.get(board[i].name).length > 1
                ? " · кл. " + (i + 1)
                : "") +
              "</span><b>" +
              count +
              " ×</b></li>",
          )
          .join("") +
        "</ol>"
      : "<p>Посещений пока нет.</p>") +
    "</div></details>"
  );
}
export function resultsView(g, report, you) {
  const winner = g.players[g.turn];
  const order = [winner, ...g.players.filter((p) => p.id !== winner.id)];
  return (
    finalHighlights(g, report) +
    finalCharts(g, report) +
    (report.partial
      ? '<p class="muted-note">Для этой партии сохранилась неполная история. Ниже — подтверждённые журналом показатели.</p>'
      : "") +
    order
      .map((p) =>
        playerBreakdown(p, report.players[p.id], p.id === (you || winner.id)),
      )
      .join("")
  );
}
