import { board, money } from "./game.mjs";
import { estateEvents, ownerFigures } from "./estate-history.mjs";
import { escapeHtml, playerLabel } from "./player-identity.mjs";
const rub = (n) => money(n) + " ₽";
const titles = {
  purchase: "Покупка у банка",
  auction: "Покупка на аукционе",
  build: "Строительство",
  sale: "Продажа постройки",
  rent: "Аренда",
  mortgage: "Залог",
  expiry: "Возврат участка банку",
  upgradeWin: "Выигрыш в апгрейдере",
  upgradeLoss: "Проигрыш в апгрейдере",
  redeem: "Выкуп из залога",
  fee: "Комиссия за аукцион",
  exchange: "Обмен",
};
const ownerOf = (r) =>
  ["rent", "sale", "mortgage", "fee", "exchange"].includes(r.kind)
    ? r.to
    : r.from;
const asName = (id, players) =>
  players.find((p) => p.id === id)?.name ||
  (id?.startsWith("name:") ? id.slice(5) : "Участник");
const party = (id, ps) =>
  id
    ? playerLabel(
        ps.find((p) => p.id === id),
        asName(id, ps),
      )
    : "Банк";
export const reportShell =
  '<details class="deed-ledger"><summary>История участка <small data-estate-head>Вложения и аренда</small></summary><div data-estate-body></div></details>';
export function createPropertyReport(state) {
  let active = null;
  function paint(view) {
    if (active !== view || !view.root.isConnected) return;
    const { g, you } = state(),
      ps = g.players,
      i = view.tile,
      rows = view.rows;
    const panel = view.root.querySelector("[data-estate-body]"),
      head = view.root.querySelector("[data-estate-head]");
    const people = new Set(
      [
        g.owned[i],
        ...rows
          .filter((r) => r.kind !== "fee")
          .flatMap((r) =>
            r.kind === "exchange" ? [r.from, r.to] : [ownerOf(r)],
          ),
      ].filter(Boolean),
    );
    const id = people.has(view.owner)
      ? view.owner
      : people.has(you)
        ? you
        : g.owned[i] || [...people][0] || you;
    view.owner = id;
    const stats = ownerFigures(rows, id);
    const list = rows.filter(
      (r) => ownerOf(r) === id || (r.kind === "exchange" && r.from === id),
    );
    head.textContent =
      "Вложения " +
      rub(stats.purchase + stats.building) +
      " · Аренда " +
      rub(stats.income);
    const choose =
      people.size > 1
        ? '<label class="owner-select">Владелец <select data-owner>' +
          [...people]
            .map(
              (pid) =>
                '<option value="' +
                escapeHtml(pid) +
                '" ' +
                (pid === id ? "selected" : "") +
                ">" +
                escapeHtml(asName(pid, ps)) +
                (pid === you ? " · вы" : "") +
                "</option>",
            )
            .join("") +
          "</select></label>"
        : people.size
          ? '<p class="ledger-owner">Владелец · ' + party(id, ps) + "</p>"
          : "";
    const payers = stats.payers
      .map(
        ([pid, s]) =>
          "<li>" +
          party(pid, ps) +
          "<small>Платежей: " +
          s.count +
          "</small><b>" +
          rub(s.total) +
          "</b></li>",
      )
      .join("");
    panel.innerHTML =
      choose +
      '<dl class="investment-stats"><div><dt>Покупка</dt><dd>' +
      rub(stats.purchase) +
      "</dd></div><div><dt>Постройки</dt><dd>" +
      rub(stats.building) +
      "</dd></div><div><dt>Аренда получена</dt><dd>" +
      rub(stats.income) +
      "</dd></div></dl>" +
      "<h4>Кто платил аренду</h4>" +
      (payers
        ? '<ul class="rent-payers">' + payers + "</ul>"
        : "<p>Оплаченной аренды пока нет.</p>") +
      (list.length
        ? '<h4>Операции владельца</h4><ol class="property-timeline">' +
          list
            .slice(0, view.limit)
            .map(
              (r) =>
                "<li><small>Раунд " +
                r.round +
                " · " +
                new Date(r.time).toLocaleTimeString("ru-RU", {
                  hour: "2-digit",
                  minute: "2-digit",
                }) +
                "</small><span>" +
                (r.partial ? "Частичная оплата аренды" : titles[r.kind]) +
                " · " +
                party(r.from, ps) +
                (r.kind === "upgradeWin" ? "" : " → " + party(r.to, ps)) +
                "</span><b>" +
                (r.kind === "upgradeWin" ? (r.level === 4 ? "Отель" : "Уровень " + (r.level + 1)) :
                 r.kind === "upgradeLoss" ? "Клетка свободна" : r.kind === "expiry"
                  ? "Срок истёк"
                  : r.kind === "exchange"
                    ? r.bundle
                      ? "В составе сделки"
                      : r.amount
                        ? "Цена " + rub(r.amount)
                        : "Без доплаты"
                    : rub(r.amount)) +
                "</b></li>",
            )
            .join("") +
          "</ol>" +
          (list.length > view.limit
            ? '<button type="button" class="modal-secondary" data-more-estate>Показать ещё</button>'
            : "")
        : "");
    const select = panel.querySelector("[data-owner]");
    if (select)
      select.onchange = () => {
        view.owner = select.value;
        view.limit = 15;
        paint(view);
      };
    const more = panel.querySelector("[data-more-estate]");
    if (more)
      more.onclick = () => {
        view.limit += 15;
        paint(view);
      };
  }
  async function refresh(force = false) {
    const v = active;
    if (!v?.root.isConnected) return;
    const { g, key, room, online } = state(),
      marker = (g.logCount ?? g.log.length) + "/" + g.owned[v.tile];
    if (v.marker === marker && !force) return;
    v.marker = marker;
    const request = ++v.request;
    try {
      let rows;
      if (!online || g.log.length === (g.logCount ?? g.log.length))
        rows = estateEvents(g, v.tile);
      else {
        const res = await fetch(
          "/api/table?room=" +
            encodeURIComponent(room) +
            "&view=estate&tile=" +
            v.tile,
          { headers: { Authorization: "Bearer " + key }, cache: "no-store" },
        );
        if (!res.ok) throw Error();
        rows = (await res.json()).events;
      }
      if (v !== active || request !== v.request || !v.root.isConnected) return;
      v.rows = rows;
      paint(v);
    } catch {
      if (v !== active || request !== v.request || !v.root.isConnected) return;
      v.root.querySelector("[data-estate-head]").textContent =
        "История не загрузилась";
      const panel = v.root.querySelector("[data-estate-body]");
      panel.innerHTML =
        '<button type="button" class="modal-secondary">Повторить</button>';
      panel.firstElementChild.onclick = () => refresh(true);
    }
  }
  return {
    mount(root, tile) {
      if (!root) return;
      active = { root, tile, rows: [], limit: 15, request: 0 };
      refresh();
    },
    refresh,
  };
}
