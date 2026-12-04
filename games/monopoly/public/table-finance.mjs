import { propertyGroups, groupHeader, buildingMark } from "./portfolio.mjs";
import { receiptBody } from "./money-feedback.mjs";
import {
  board,
  money,
  estateActions,
  groupsBuiltThisTurn,
  buildLimitMessage,
  buildCost,
  streetRent,
  rent,
  fullSet,
  mortgageValue,
  mortgageLabel,
  mortgageTerm,
  redemptionValue,
  canStartTrade,
  liquidationValue,
} from "./game.mjs";

const rub = (n) => money(n) + " ₽";
function actionLabel(g, i, op) {
  const level = g.levels[i] || 0;
  if (op === "build")
    return (
      (level === 4 ? "Построить отель" : "Построить дом") +
      " · " +
      rub(buildCost(i))
    );
  if (op === "sellBuilding")
    return (
      (level === 5 ? "Продать отель" : "Продать дом") +
      " · +" +
      rub(buildCost(i) / 2)
    );
  if (op === "redeem") return "Выкупить · " + rub(redemptionValue(i));
  return "Заложить · +" + rub(mortgageValue(i));
}
export function confirmEstate(g, i, op, openingClick) {
  const dlg = document.getElementById("estateConfirm");
  if (dlg.open) return Promise.resolve(false);
  const mortgaging = op === "mortgage",
    level = g.levels[i] || 0;
  const label = mortgaging
    ? "Заложить владение"
    : level === 5
      ? "Продать отель"
      : "Продать дом";
  const price = mortgaging ? mortgageValue(i) : buildCost(i) / 2;
  const remaining = [
    "Построек больше не останется.",
    "Останется один дом.",
    "Останутся два дома.",
    "Останутся три дома.",
    "Останутся четыре дома.",
  ];
  dlg.querySelector("h2").textContent = label + "?";
  dlg.querySelector(".confirm-deed").textContent = board[i].name;
  dlg.querySelector(".confirm-amount").textContent =
    "Вы получите " + rub(price);
  dlg.querySelector("p").textContent = mortgaging
    ? "Участок перестанет приносить аренду. Через " +
      mortgageTerm +
      " ваших следующих ходов без выкупа он вернётся банку. Выкуп стоит " +
      rub(redemptionValue(i)) +
      "."
    : remaining[level - 1] +
      " Аренда за посещение: " +
      rub(rent(g, i)) +
      " → " +
      rub(streetRent(i, level - 1, fullSet(g, i, g.owned[i]))) +
      ".";
  const accept = dlg.querySelector("[data-approve]");
  dlg.querySelector(".confirm-amount").classList.add("cash-plus");
  accept.textContent = mortgaging ? "Заложить" : label;
  return new Promise((resolve) => {
    const back = dlg.querySelector("[data-cancel]");
    dlg.returnValue = "";
    // The next tap can land on a decision button that just appeared under the finger.
    const choose = (e) => {
      if (openingClick?.detail > 0 && e.detail > 0 &&
          e.timeStamp - openingClick.timeStamp < 550 &&
          Math.hypot(e.clientX - openingClick.clientX, e.clientY - openingClick.clientY) < 12) return;
      dlg.close(e.currentTarget === accept ? "confirm" : "cancel");
    };
    back.onclick = choose;
    accept.onclick = choose;
    dlg.addEventListener(
      "close",
      () => {
        back.onclick = accept.onclick = null;
        resolve(dlg.returnValue === "confirm");
      },
      { once: true },
    );
    dlg.showModal();
    back.focus({ preventScroll: true });
  });
}
function estateButton(g, i, op, quick = false) {
  return (
    '<button class="outline-action" data-estate="' +
    op +
    '" data-index="' +
    i +
    '"' + (quick ? ' data-level="' + (g.levels[i] || 0) + '"' : "") + '>' +
    actionLabel(g, i, op).replace(/(\+?[\d\s]+ ₽)$/, (n) => {
      const positive = op === "mortgage" || op === "sellBuilding";
      return (
        '<b class="' +
        (positive ? "cash-plus" : "cash-minus") +
        '">' +
        (positive ? n.trim() : "−" + n.trim()) +
        "</b>"
      );
    }) +
    "</button>"
  );
}
function pledgeButton(g, p, i) {
  if (!canStartTrade(g, p) || !g.mortgaged?.[i] || !g.owned[i] || g.owned[i] === p.id) return "";
  return '<button type="button" class="outline-action" data-pledge="' + i + '">Предложить выкуп</button>';
}
function buildLimitHint(g, p, i) {
  if (!p || p !== g.players[g.turn] || p.out || g.owned[i] !== p.id ||
      (g.levels[i] || 0) >= 5 || ["won", "lobby", "auction"].includes(g.phase) ||
      !groupsBuiltThisTurn(g).includes(board[i]?.group)) return "";
  return '<p class="build-limit-hint">' + buildLimitMessage + '</p>';
}
export function quickEstatePanel(g, p, i) {
  if (!p || i == null || !board[i]?.price) return "";
  const actions = estateActions(g, p, i).filter((op) =>
    ["build", "sellBuilding", "redeem"].includes(op));
  const buttons = actions.map((op) => estateButton(g, i, op, true)).join("") + pledgeButton(g, p, i);
  const hint = buildLimitHint(g, p, i);
  if (!buttons && !hint) return "";
  return '<section class="visit-pop" aria-label="Управление участком"><h3>' + board[i].name +
    '</h3><div class="visit-buttons">' +
    buttons + "</div>" + hint + "</section>";
}
export function financeCard(g, i, you) {
  const t = board[i],
    owner = g.players.find((p) => p.id === g.owned[i]);
  if (!t.price) return "";
  const actions = owner?.id === you ? estateActions(g, owner, i) : [];
  const tag = g.mortgaged?.[i]
    ? mortgageLabel(g, i) + " · выкуп " + rub(redemptionValue(i))
    : "Залоговая стоимость · " + rub(mortgageValue(i));
  let html = '<p class="money-status">' + tag + "</p>";
  if (owner?.id === you)
    html +=
      '<div class="estate-actions">' +
      actions.map((op) => estateButton(g, i, op)).join("") +
      "</div>";
  return html + (owner?.id === you ? buildLimitHint(g, owner, i) : "") +
    pledgeButton(g, g.players.find((p) => p.id === you), i);
}
export function paymentBody(g, you, esc) {
  const d = g.debt,
    p = g.players.find((q) => q.id === d.debtor),
    owner = g.players.find((q) => q.id === d.creditor),
    mine = p.id === you,
    short = d.amount - p.balance;
  let html =
    '<div class="bill receipt-paper">' +
    receiptBody(
      {
        ...d,
        from: p.id,
        to: owner?.id || null,
        payer: p.name,
        payee: owner?.name || "Банк",
      },
      g.players,
      "К оплате",
      esc,
    ) +
    "</div>";
  if (d.jailLimit)
    html +=
      "<p>Три попытки без дубля. Это четвёртый ход под арестом. После выкупа можно бросить кубики.</p>";
  if (d.cleanup && d.left === 0)
    html +=
      "<p>Пятый ход заканчивается. Чтобы передать кубики, нужно оплатить уборку.</p>";
  if (!mine) return html + "<p>Игрок принимает решение об оплате.</p>";
  html +=
    '<div class="facts"><div><span>Ваш баланс</span><b>' +
    rub(p.balance) +
    "</b></div><div><span>" +
    (short > 0 ? "Не хватает" : "Останется после оплаты") +
    "</span><b>" +
    rub(Math.abs(short)) +
    "</b></div></div>";
  if (short <= 0)
    html +=
      '<button class="modal-primary" data-bill="payDebt" data-id="' +
      d.id +
      '">Оплатить ' +
      rub(d.amount) +
      "</button>";
  const rows = propertyGroups(g, you).map(
    (group) =>
      groupHeader(group) +
      group.tiles
        .map((i) => {
          const actions = estateActions(g, p, i).filter(
            (op) => op === "mortgage" || op === "sellBuilding",
          );
          const level = g.levels[i] || 0;
          const status = g.mortgaged?.[i]
            ? mortgageLabel(g, i)
            : level
              ? buildingMark(level)
              : board[i].kind === "street"
                ? "Без построек"
                : "";
          const unavailable = g.mortgaged?.[i]
            ? ""
            : level
              ? "Сначала продайте постройку на более высоком уровне этой группы."
              : "Сначала продайте постройки этой группы.";
          return (
            '<div class="finance-item"><span class="finance-deed"><strong>' +
            esc(board[i].name) +
            "</strong><small>" +
            status +
            "</small></span>" +
            (actions.length
              ? actions.map((op) => estateButton(g, i, op)).join("")
              : '<small class="estate-restriction">' +
                unavailable +
                "</small>") +
            "</div>"
          );
        })
        .join("") +
      "</section>",
  );
  html +=
    '<details class="bill-holdings" ' +
    (short > 0 ? "open" : "") +
    '><summary>Имущество для оплаты</summary><div class="finance-list">' +
    (rows.join("") || '<p class="muted-note">У вас пока нет владений.</p>') +
    '</div></details>';
  if (liquidationValue(g, p) < d.amount)
    html +=
      '<button class="modal-secondary" data-do="defaultPrompt">Объявить банкротство…</button>';
  return html;
}
