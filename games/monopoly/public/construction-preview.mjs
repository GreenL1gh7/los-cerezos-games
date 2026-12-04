import { board, buildCost, fullSet, money, streetRent } from "./game.mjs";
import { buildingMark } from "./portfolio.mjs";
export function constructionPreview(g, i, mode = "deed") {
  const tile = board[i];
  if (tile?.kind !== "street") return "";
  const level = g.levels[i] || 0,
    owner = g.owned[i],
    complete = !!owner && fullSet(g, i, owner);
  const current = level ? level + 1 : complete ? 1 : 0,
    cost = buildCost(i),
    reviewing = mode === "build" && level < 5;
  const rows = Array.from({ length: 7 }, (_, k) => {
    const n = Math.max(0, k - 1),
      active = k === current,
      next = reviewing && k === level + 2;
    const name = n ? buildingMark(n) : k ? "Монополия" : "Без монополии";
    return (
      "<tr" +
      (active
        ? ' aria-current="true" class="current"'
        : next
          ? ' class="next"'
          : "") +
      '><th scope="row">' +
      name +
      (active
        ? "<small>Сейчас</small>"
        : next
          ? "<small>После покупки</small>"
          : "") +
      "</th><td>" +
      (n ? money(cost) : "—") +
      "</td><td>" +
      (n ? money(n * cost) : "—") +
      "</td><td>" +
      money(streetRent(i, n, k > 0)) +
      "</td></tr>"
    );
  }).join("");
  return (
    '<section class="tariff"><h3>Строительство и аренда</h3><table aria-label="Цена за уровень, вложения в постройки и аренда за посещение в рублях"><thead><tr><th scope="col">Уровень</th><th scope="col">Цена шага</th><th scope="col">Вложено</th><th scope="col">Аренда</th></tr></thead><tbody>' +
    rows +
    "</tbody></table><p>Суммы в рублях. Отель заменяет четыре дома." +
    (g.mortgaged?.[i] ? " Сейчас участок в залоге, аренда 0 ₽." : "") +
    "</p>" +
    (reviewing
      ? '<button class="modal-primary" type="button" data-estate="build" data-index="' +
        i +
        '" data-level="' +
        level +
        '">Построить ' +
        (level === 4 ? "отель" : "дом") +
        " за " +
        money(cost) +
        " ₽</button>"
      : "") +
    "</section>"
  );
}
