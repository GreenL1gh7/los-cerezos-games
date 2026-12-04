import {
  board,
  cleaningFees,
  cleaningTerm,
  colorOf,
  guestRent,
  money,
  visitDiscounts,
  visitOptions,
  visitStamp,
} from "./game.mjs";
import { playerLabel } from "./player-identity.mjs";

const slippersPortrait = (p) =>
  '<img class="slippers-portrait" width="34" height="34" src="/monopoly/miniatures/slippers-' +
  colorOf(p) +
  '.webp" alt="">';
const messIcon = (kind) =>
  '<img class="mess-portrait" alt="" width="30" height="30" src="/monopoly/miniatures/' +
  (kind === "puddle" ? "puddle" : "pile") +
  '.webp">';
const getPlayer = (g, id) => g.players.find((p) => p.id === id);
const shoesFor = (g, i) => (g.slippers || []).filter((s) => s.tile === i);
export function slipperNotice(field, g, p) {
  const notice = field.querySelector(".slipper-notice");
  if (!p || !visitOptions(g, p, p.position).slippers) {
    notice?.remove();
    return;
  }
  const key = [g.host, p.id, p.position, visitStamp(g)].join("/");
  if (field.dataset.slipperVisit === key) return;
  field.dataset.slipperVisit = key;
  notice?.remove();
  const node = document.createElement("div");
  node.className = "start-celebration slipper-notice";
  node.setAttribute("role", "status");
  node.innerHTML = "<strong>" + slippersPortrait(p) +
    "<span>Пора прописаться!<small>" + board[p.position].name +
    " · Вы здесь второй раз подряд. Оставьте тапочки и платите на 4% меньше со следующего визита.</small></span></strong>";
  field.append(node);
  setTimeout(() => node.remove(), 6200);
}
export function visitPanel(g, p, i, compact = false) {
  const o = visitOptions(g, p, i);
  const shoes = compact ? [] : shoesFor(g, i);
  const bills = compact
    ? []
    : (g.cleaningBills || []).filter((bill) => bill.tile === i);
  if (!o.slippers && !o.prank && !shoes.length && !bills.length) return "";
  const attr =
    ' data-visit="' +
    visitStamp(g) +
    '" data-place="' +
    i +
    '" data-host="' +
    (g.owned[i] || "") +
    '"';
  const btn = (op, text, extras = "") =>
    '<button type="button" data-visit-action="' +
    op +
    '"' +
    attr +
    extras +
    ">" +
    text +
    "</button>";
  const residents = shoes
    .map((s) => {
      const guest = getPlayer(g, s.guest),
        host = getPlayer(g, s.host),
        record = guestRent(g, i, s.guest, s.host);
      return (
        '<div class="resident">' +
        slippersPortrait(guest) +
        "<div>" +
        playerLabel(guest) +
        "<small>Скидка гостя −" + visitDiscounts.slippers + "% · Выплачено " +
        money(record.total) +
        " ₽ → " +
        playerLabel(host) +
        "</small></div></div>"
      );
    })
    .join("");
  const prankButtons = o.prank
    ? Object.entries(cleaningFees)
        .map(([kind, fee]) =>
          btn(
            "prank",
            messIcon(kind) +
              "<span>" +
              (kind === "puddle" ? "Нассать" : "Насрать") +
              "<small>" +
              fee +
              " ₽ · −" + visitDiscounts[kind] + "%</small></span>",
            ' data-kind="' + kind + '"',
          ),
        )
        .join("")
    : "";
  if (compact)
    return (
      '<section class="visit-pop" aria-label="Действия на клетке ' +
      board[i].name +
      '"><h3>' +
      board[i].name +
      '</h3><div class="visit-buttons">' +
      prankButtons +
      "</div>" +
      (o.slippers
        ? btn("leaveSlippers", slippersPortrait(p) + "Оставить тапочки · −4%")
        : "") +
      "</section>"
    );
  return (
    '<section class="visit-sheet">' +
    residents +
    (o.slippers
      ? '<div class="visit-section"><h3>Пора прописаться</h3>' +
        "<p>Вы второй раз подряд в гостях. Оставьте тапочки, чтобы до конца партии платить на 4% меньше за каждый следующий визит.</p>" +
        btn("leaveSlippers", slippersPortrait(p) + "Оставить тапочки") +
        "</div>"
      : "") +
    (o.prank
      ? '<div class="visit-section"><h3>Напакостить</h3><p>Пока след на клетке, все гости платят меньше. На оплату уборки у вас пять своих ходов.</p><div class="visit-buttons">' +
        prankButtons +
        "</div></div>"
      : "") +
    bills
      .map(
        (bill) =>
          '<p class="cleaning-note">' +
          messIcon(bill.cleanup) +
          playerLabel(getPlayer(g, bill.debtor)) +
          " · Аренда −" + visitDiscounts[bill.cleanup] + "% · Уборка " +
          money(bill.amount) +
          " ₽ · " +
          cleaningTime(bill.left) +
          "</p>",
      )
      .join("") +
    "</section>"
  );
}
function cleaningTime(left) {
  if (!left) return "пора оплатить";
  return left === 1
    ? "последний ход"
    : "осталось ходов: " + left + " из " + cleaningTerm;
}
export function cleaningWallet(g, p, enabled) {
  if (!p || g.phase === "won") return "";
  const bills = (g.cleaningBills || []).filter(
    (bill) => bill.debtor === p.id && bill.id !== g.debt?.id,
  );
  if (!bills.length) return "";
  const mayPay =
    enabled &&
    p === g.players[g.turn] &&
    !g.debt &&
    !g.scattered?.at &&
    ["roll", "end", "buy"].includes(g.phase);
  return (
    '<div class="cleaning-wallet"><h3>Уборка</h3>' +
    bills
      .map(
        (bill) =>
          "<div>" +
          messIcon(bill.cleanup) +
          "<span>" +
          board[bill.tile].name +
          "<small>" +
          cleaningTime(bill.left) +
          '</small></span><button type="button" data-cleaning-pay="' +
          bill.id +
          '"' +
          (mayPay && bill.amount <= p.balance ? "" : " disabled") +
          ">Оплатить " +
          bill.amount +
          " ₽</button></div>",
      )
      .join("") +
    "</div>"
  );
}
export function placeVisitMenu(dock) {
  if (dock.hidden) return;
  const field = dock.parentElement;
  const tile = field.querySelector(
    '#board [data-tile="' + dock.dataset.tile + '"]',
  );
  if (!tile) return;
  const box = field.getBoundingClientRect(),
    cell = tile.getBoundingClientRect();
  const sx = field.clientWidth / box.width,
    sy = field.clientHeight / box.height;
  const center = (cell.left + cell.width / 2 - box.left) * sx;
  const width = dock.offsetWidth,
    height = dock.offsetHeight;
  const left = Math.max(
    3,
    Math.min(center - width / 2, field.clientWidth - width - 3),
  );
  const top = (cell.top - box.top) * sy - height - 7;
  dock.classList.toggle("opens-below", top < 2);
  dock.style.left = left + "px";
  dock.style.top = (top < 2 ? (cell.bottom - box.top) * sy + 7 : top) + "px";
  dock.style.setProperty(
    "--tip-x",
    Math.max(10, Math.min(width - 10, center - left)) + "px",
  );
}
