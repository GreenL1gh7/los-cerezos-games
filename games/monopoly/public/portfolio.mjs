import {
  board,
  buildCost,
  colors,
  fullSet,
  money,
  redemptionValue,
  mortgageValue,
  mortgageLabel,
} from "./game.mjs";
import { capitalGraphic } from "./capital-graphics.mjs";
import { escapeHtml } from "./player-identity.mjs";

const names = [
  "Коричневые улицы",
  "Голубые улицы",
  "Розовые улицы",
  "Оранжевые улицы",
  "Красные улицы",
  "Жёлтые улицы",
  "Зелёные улицы",
  "Синие улицы",
];
const rub = (n) => money(n) + " ₽";
export function propertyGroups(g, id) {
  const groups = new Map();
  board.forEach((t, i) => {
    if (!t.price || g.owned[i] !== id) return;
    if (!groups.has(t.group))
      groups.set(t.group, {
        title:
          names[t.group] ?? (t.kind === "station" ? "Вокзалы" : "Предприятия"),
        color:
          colors[t.group] ?? (t.kind === "station" ? "#455e58" : "#899da4"),
        total: board.filter((other) => other.group === t.group).length,
        monopoly: fullSet(g, i, id),
        tiles: [],
      });
    groups.get(t.group).tiles.push(i);
  });
  return [...groups.values()].sort(
    (a, b) => Number(b.monopoly) - Number(a.monopoly),
  );
}
export function portfolioValue(g, p, groups = propertyGroups(g, p.id)) {
  let land = 0,
    buildings = 0,
    redemption = 0,
    pledged = 0;
  for (const { tiles } of groups)
    for (const i of tiles) {
      land += board[i].price;
      if (board[i].kind === "street")
        buildings += (g.levels[i] || 0) * buildCost(i);
      if (g.mortgaged?.[i]) {
        pledged += mortgageValue(i);
        redemption += redemptionValue(i);
      }
    }
  return {
    cash: p.balance,
    land,
    buildings,
    redemption,
    pledged,
    total: p.balance + land + buildings,
  };
}
export function buildingMark(level) {
  if (!level) return "";
  const name = level === 5 ? "Отель" : level === 1 ? "1 дом" : level + " дома";
  return (
    '<span class="building-mark"><img src="/monopoly/miniatures/' +
    (level === 5 ? "hotel" : "house") +
    '.webp" alt="">' +
    name +
    "</span>"
  );
}
export function groupHeader(group) {
  return (
    '<section class="portfolio-group" style="--group:' +
    group.color +
    '"><header><h3>' +
    group.title +
    "</h3><small>" +
    (group.monopoly ? "Монополия · " : "") +
    group.tiles.length +
    " из " +
    group.total +
    "</small></header>"
  );
}
export function portfolioDetails(g, p) {
  const groups = propertyGroups(g, p.id),
    v = portfolioValue(g, p, groups);
  const summary =
    capitalGraphic(v) +
    (v.land
      ? '<p class="property-subtotal">Имущество по номиналу с постройками <b>' +
        rub(v.land + v.buildings) +
        "</b></p>"
      : "");
  return (
    summary +
    groups
      .map(
        (group) =>
          groupHeader(group) +
          group.tiles
            .map(
              (i) =>
                '<button data-tile="' +
                i +
                '"><span>' +
                escapeHtml(board[i].name) +
                '</span><span class="property-state">' +
                (g.mortgaged?.[i]
                  ? mortgageLabel(g, i)
                  : buildingMark(g.levels[i]) ||
                    (board[i].kind === "street" ? "Без построек" : "")) +
                "</span><b>" +
                rub(board[i].price) +
                "</b></button>",
            )
            .join("") +
          "</section>",
      )
      .join("") +
    (groups.length
      ? ""
      : '<p class="muted-note">У игрока пока нет недвижимости.</p>')
  );
}
