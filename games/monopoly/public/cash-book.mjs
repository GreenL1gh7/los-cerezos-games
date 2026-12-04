import { board, cardDeckFor, money } from "./game.mjs";

import { estateKindForReason } from "./estate-history.mjs";

const labels = {
  rent: "Аренда",
  start: "Награды за старт",
  chance: "Карты «Шанс»",
  chest: "Общественная казна",
  purchase: "Покупка владений",
  auction: "Покупки на торгах",
  fee: "Комиссии с торгов",
  build: "Строительство",
  sale: "Продажа построек",
  mortgage: "Получено под залог",
  redeem: "Выкуп из залога",
  trade: "Доплаты при обмене",
  tax: "Налоги",
  jail: "Выход из тюрьмы",
  exit: "Расчёт при выбытии",
  apology: "Извинения за столом",
  cleanup: "Уборка клеток",
  casino: "Апгрейдер",
  other: "Прочие платежи",
};

export function cashCategory(flow, entry, bill) {
  const kind =
    flow.estate?.kind || flow.kind || estateKindForReason(flow.reason);
  if (Object.hasOwn(labels, kind)) return kind;
  let reason = flow.reason || "";
  if (
    reason === "Банкротство" &&
    bill &&
    bill.from === flow.from &&
    bill.to === flow.to
  )
    reason = bill.reason || reason;
  if (reason.startsWith("Уборка ")) return "cleanup";
  if (reason === "Денежная ставка в апгрейдере" || reason === "Выплата апгрейдера") return "casino";
  if (reason.startsWith("Аренда")) return "rent";
  if (
    ["Проход через старт", "Остановка на старте", "Билет до старта"].includes(
      reason,
    )
  )
    return "start";
  if (reason === "Извинение за удар по столу") return "apology";
  if (reason === "Выкуп из тюрьмы") return "jail";
  if (
    entry.deal ||
    reason === "Доплата при обмене" ||
    entry.icon === "exchange"
  )
    return "trade";
  if (
    board.some(
      (tile) =>
        (tile.kind === "tax" || tile.kind === "luxury") && tile.name === reason,
    )
  )
    return "tax";
  const deck = cardDeckFor(reason);
  if (deck) return deck;
  if (entry.icon === "chance" || entry.icon === "chest") return entry.icon;
  if (reason === "Банкротство") return "exit";
  return "other";
}

const rub = (n) => money(n) + " ₽";
function column(entries, income) {
  const rows = Object.entries(entries)
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = rows.reduce((s, [, value]) => s + value, 0);
  return (
    '<section class="cashbook-column ' +
    (income ? "income" : "spend") +
    '"><h4><span>' +
    (income ? "Поступления" : "Расходы") +
    "</span><b>" +
    rub(total) +
    "</b></h4>" +
    (rows.length
      ? "<ul>" +
        rows
          .map(([kind, value]) => {
            const share = (value * 100) / total;
            return (
              "<li><span>" +
              (labels[kind] || labels.other) +
              "</span><strong>" +
              (income ? "+" : "−") +
              rub(value) +
              '</strong><span class="cashbook-bar" aria-hidden="true"><i style="width:' +
              share +
              '%"></i></span><small>' +
              share.toLocaleString("ru-RU", { maximumFractionDigits: 1 }) +
              "%</small></li>"
            );
          })
          .join("") +
        "</ul>"
      : "<p>" +
        (income ? "Поступлений пока нет" : "Расходов пока нет") +
        "</p>") +
    "</section>"
  );
}
export function cashBookView(sources, partial = false) {
  const { received, paid } = sources;
  return (
    '<section class="cashbook" aria-label="Источники и расходы"><div class="cashbook-heading"><h3>Доходы и расходы</h3><small>Стартовый капитал · 1 500 ₽</small></div><div class="cashbook-columns">' +
    column(received, true) +
    column(paid, false) +
    "</div>" +
    (partial
      ? '<small class="cashbook-note">Суммы по сохранившимся записям журнала.</small>'
      : "") +
    "</section>"
  );
}

export async function refreshCashBook(root, g, playerId, room, key, compute) {
  if (!root) return;
  const marker = [
    room,
    playerId,
    g.logCount ?? g.log.length,
    g.transactions?.at(-1)?.seq ?? 0,
  ].join("/");
  if (root.dataset.snapshot === marker) return;
  root.dataset.snapshot = marker;
  const current = () => root.isConnected && root.dataset.snapshot === marker;
  try {
    let sources, partial;
    if (!room || (g.logCount ?? g.log.length) === g.log.length) {
      const report = compute(g, { withSeries: false });
      sources = report.players[playerId].sources;
      partial = report.partial;
    } else {
      const params = new URLSearchParams({
        room,
        view: "cashbook",
        player: playerId,
      });
      const response = await fetch("/api/table?" + params, {
        headers: { Authorization: "Bearer " + key },
        cache: "no-store",
      });
      if (!response.ok) throw Error();
      const report = await response.json();
      sources = report.sources;
      partial = report.partial;
    }
    if (current()) root.innerHTML = cashBookView(sources, partial);
  } catch {
    if (!current()) return;
    root.innerHTML =
      '<p>Движение денег не загрузилось.</p><button class="modal-secondary" type="button">Повторить</button>';
    root.querySelector("button").onclick = () => {
      delete root.dataset.snapshot;
      refreshCashBook(root, g, playerId, room, key, compute);
    };
  }
}
