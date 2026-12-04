import {
  board,
  boardCoordinates,
  buildCost,
  money,
  mortgageLabel,
  rent,
  redemptionValue,
  tradable,
} from "./game.mjs";
import { estateColor } from "./estate-names.mjs";
import { escapeHtml } from "./player-identity.mjs";
import { piece } from "./icons.mjs";
const rub = (n) => money(n) + " ₽";
const sides = ["give", "take"];
const titles = { give: "Вы даёте", take: "Вы получаете" };
const tileColor = (t) => (t.price ? estateColor(t) : "#d3d1c2");
export function tradeSideValue(side) {
  const properties = side.tiles.reduce(
    (sum, i) => sum + (board[i]?.price || 0),
    0,
  );
  const cash = Math.max(0, Number(side.cash) || 0);
  return { properties, cash, total: properties + cash };
}
function totalLine(side) {
  const v = tradeSideValue(side);
  return (
    "<strong>" +
    rub(v.total) +
    "</strong><small><span>Имущество <b>" +
    rub(v.properties) +
    "</b></span><span>Деньги <b>" +
    rub(v.cash) +
    "</b></span></small>"
  );
}
export function lotInfo(g, i) {
  const t = board[i];
  if (!t?.price) return "";
  const rate =
    t.kind === "utility" && !g.mortgaged?.[i]
      ? rent(g, i, 1) + " × бросок"
      : rub(rent(g, i));
  const fact = (key, value) =>
    "<div><dt>" + key + "</dt><dd>" + value + "</dd></div>";
  return (
    '<h4><i style="--lot:' +
    tileColor(t) +
    '"></i>' +
    escapeHtml(t.name) +
    "</h4><dl>" +
    fact("Цена покупки", rub(t.price)) +
    (t.kind === "street"
      ? fact("Дом / отель", rub(buildCost(i)) + " за шаг")
      : "") +
    fact("За посещение", rate) +
    (g.mortgaged?.[i] ? fact("Выкуп залога", rub(redemptionValue(i))) : "") +
    "</dl>" +
    (g.mortgaged?.[i]
      ? '<p class="trade-mortgage">' + escapeHtml(mortgageLabel(g, i)) + "</p>"
      : "")
  );
}
function mapGrid(g, ids, selected, initial, edit, mapId) {
  return (
    '<div class="trade-map" role="group" aria-label="Владения на игровом поле"><div class="trade-map-center"><img src="/monopoly/moscow.webp" alt=""><div class="trade-lot-info" id="' +
    mapId +
    '-info" data-lot-info' +
    (initial !== undefined ? ' data-default="' + initial + '"' : "") +
    "></div></div>" +
    board
      .map((t, i) => {
        const [x, y] = boardCoordinates(i),
          active = ids.includes(i),
          locked = !!g.owned[i] && !!g.mortgaged?.[i],
          toggle = active && edit && tradable(g, i),
          reason = locked
            ? mortgageLabel(g, i)
            : active && edit && !toggle
              ? "Застроена группа"
              : "",
          name = t.name + (reason ? " · " + reason : ""),
          tag = active ? "button" : "span";
        return (
          "<" +
          tag +
          (active
            ? ` type="button" id="${mapId}-lot-${i}" aria-controls="${mapId}-info" data-map-lot="${i}"` +
              (toggle ? ` data-map-toggle aria-pressed="${selected.includes(i)}"` : "") +
              ` aria-label="${toggle ? "Включить в обмен: " : "Подробнее: "}${escapeHtml(name)}"`
            : ' aria-hidden="true"') +
          ' class="map-square' +
          (active ? " available" : "") +
          '" style="grid-column:' +
          (x + 1) +
          ";grid-row:" +
          (y + 1) +
          ";--lot:" +
          tileColor(t) +
          '" title="' +
          escapeHtml(name) +
          '"' +
          (selected.includes(i) ? " data-picked" : "") +
          ">" +
          (locked
            ? '<img class="map-lock" src="/monopoly/miniatures/lock.webp" alt="">'
            : i === 0
              ? "<em>СТАРТ</em>"
              : i % 10 === 0
                ? piece(t.icon, 12)
                : t.kind === "station"
                  ? piece("train", 10)
                  : t.kind === "utility"
                    ? piece(t.icon, 10)
                    : "") +
          "</" +
          tag +
          ">"
        );
      })
      .join("") +
    "</div>"
  );
}
function row(g, i, side, entry, edit) {
  const t = board[i],
    disabled = !tradable(g, i),
    checked = entry.tiles.includes(i);
  const blocked =
    !edit || !disabled
      ? ""
      : g.mortgaged?.[i]
        ? mortgageLabel(g, i)
        : "Застроена группа";
  return (
    (edit
      ? '<label class="trade-lot" data-list-lot="' +
        i +
        '"' +
        (disabled ? ' tabindex="0"' : "") +
        '><input type="checkbox" id="trade-' +
        side +
        "-tile-" +
        i +
        '" name="' +
        side +
        'Tile" value="' +
        i +
        '" ' +
        (disabled ? "disabled" : checked ? "checked" : "") +
        ">"
      : '<button type="button" class="trade-lot" data-list-lot="' + i + '">') +
    '<i style="--lot:' +
    tileColor(t) +
    '"></i><span>' +
    escapeHtml(t.name) +
    (blocked ? "<small>" + escapeHtml(blocked) + "</small>" : "") +
    "</span><b>" +
    rub(t.price) +
    "</b>" +
    (edit ? "</label>" : "</button>")
  );
}
function panel(g, cfg, side) {
  const entry = cfg[side],
    id = side === "give" ? cfg.giver : cfg.taker,
    owner = g.players.find((p) => p.id === id);
  const ids = cfg.edit
    ? board.flatMap((t, i) => (g.owned[i] === id ? [i] : []))
    : entry.tiles;
  const requested = cfg.focus?.[side] ?? cfg.tile;
  const initial = ids.includes(requested)
    ? requested
    : (entry.tiles.find((i) => ids.includes(i)) ?? ids[0]);
  return (
    '<section role="tabpanel" class="trade-panel" id="' +
    cfg.id +
    "-" +
    side +
    '" aria-labelledby="' +
    cfg.id +
    "-tab-" +
    side +
    '" data-side="' +
    side +
    '"' +
    (cfg.side === side ? "" : " hidden") +
    '><div class="trade-map-column">' +
    mapGrid(g, ids, entry.tiles, initial, cfg.edit, cfg.id + "-" + side) +
    '</div><div class="trade-picks"><div class="trade-lots">' +
    (ids.length
      ? ids.map((i) => row(g, i, side, entry, cfg.edit)).join("")
      : '<p class="muted-note">' +
        (cfg.edit ? "Нет владений" : "Только деньги") +
        "</p>") +
    "</div>" +
    (cfg.edit
      ? '<label class="money-label" for="' +
        side +
        'Cash">Доплата, ₽ <small>Баланс ' +
        rub(owner.balance) +
        '</small></label><input id="' +
        side +
        'Cash" name="' +
        side +
        'Cash" type="number" inputmode="numeric" step="1" min="0" max="' +
        owner.balance +
        '" placeholder="0" value="' +
        escapeHtml(entry.cash) +
        '">'
      : '<p class="trade-cash">Деньги · ' + rub(entry.cash) + "</p>") +
    "</div></section>"
  );
}
export function tradeExchange(g, cfg) {
  return (
    '<div class="trade-exchange" id="' +
    cfg.id +
    '"><div class="trade-tabs" role="tablist" aria-label="Сторона обмена">' +
    sides
      .map(
        (s) =>
          '<button id="' +
          cfg.id +
          "-tab-" +
          s +
          '" type="button" role="tab" data-switch="' +
          s +
          '" aria-selected="' +
          (cfg.side === s) +
          '" aria-controls="' +
          cfg.id +
          "-" +
          s +
          '" tabindex="' +
          (cfg.side === s ? 0 : -1) +
          '">' +
          titles[s] +
          "</button>",
      )
      .join("") +
    "</div>" +
    sides.map((s) => panel(g, cfg, s)).join("") +
    '<div class="trade-totals" aria-live="polite">' +
    sides
      .map(
        (s) =>
          "<div><span>" +
          titles[s] +
          '</span><div data-total="' +
          s +
          '">' +
          totalLine(cfg[s]) +
          "</div></div>",
      )
      .join("") +
    "</div></div>"
  );
}
export function tradeReview(g, offer) {
  const section = (key, title, side) => {
    const value = tradeSideValue(side);
    const fee = offer.pledge && key === "give" && !side.tiles.includes(offer.pledge.tile)
      ? offer.pledge.fee : 0;
    return `<section class="review-side review-${key}"><h3>${title}</h3>
      <div class="review-cash"><span>Деньги</span><b>${rub(value.cash)}</b></div>
      <div class="review-lots">${side.tiles.map(i => row(g, i, key, side, false)).join("")}</div>
      ${fee ? '<div class="review-cash"><span>Выкуп у банка</span><b>' + rub(fee) + '</b></div>' : ""}
      <div class="review-total"><span>Итого</span><b>${rub(value.total + fee)}</b></div></section>`;
  };
  const ids = [...offer.give.tiles, ...offer.take.tiles];
  return `<div class="offer-review"><div class="review-layout" data-side="review">
    ${section("take", "Вы получаете", offer.give)}
    ${section("give", "Вы отдаёте", offer.take)}
    ${mapGrid(g, ids, [], ids[0], false, "review-map")}</div></div>`;
}

export function updateExchangeTotals(root, draft) {
  if (!root) return;
  for (const side of sides) {
    const box = root.querySelector('[data-total="' + side + '"]'),
      html = totalLine(draft[side]);
    if (box.innerHTML !== html) box.innerHTML = html;
    root
      .querySelectorAll('[data-side="' + side + '"] [data-map-lot]')
      .forEach((cell) => {
        const picked = draft[side].tiles.includes(Number(cell.dataset.mapLot));
        cell.toggleAttribute("data-picked", picked);
        if (cell.hasAttribute("data-map-toggle"))
          cell.setAttribute("aria-pressed", String(picked));
      });
  }
}
export function wireExchange(root, g, remember) {
  const tabs = [...root.querySelectorAll("[data-switch]")];
  function switchTo(tab, focus) {
    for (const item of tabs) {
      const active = item === tab;
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
      root.querySelector('[data-side="' + item.dataset.switch + '"]').hidden =
        !active;
    }
    if (focus) tab.focus();
    remember?.(tab.dataset.switch);
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => switchTo(tab, false);
    tab.onkeydown = (e) => {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        switchTo(
          tabs[e.key === "Home" ? 0 : e.key === "End" ? 1 : 1 - i],
          true,
        );
      }
    };
  });
  for (const panel of root.querySelectorAll("[data-side]")) {
    const info = panel.querySelector("[data-lot-info]");
    function locate(i) {
      if (info.dataset.showing === String(i)) return;
      info.dataset.showing = String(i);
      info.innerHTML = lotInfo(g, i);
      for (const el of panel.querySelectorAll(
        "[data-map-lot],[data-list-lot]",
      )) {
        const active = Number(el.dataset.mapLot ?? el.dataset.listLot) === i;
        el.classList.toggle("located", active);
        if (el.hasAttribute("data-map-lot")) {
          if (active) el.setAttribute("aria-current", "location");
          else el.removeAttribute("aria-current");
        }
      }
    }
    if (info.hasAttribute("data-default")) locate(Number(info.dataset.default));
    const find = (e) => {
      const el = e.target.closest("[data-list-lot],[data-map-lot]");
      if (el) {
        const i = Number(el.dataset.mapLot ?? el.dataset.listLot);
        locate(i);
        remember?.(panel.dataset.side, i);
        if (e.type === "click" && el.hasAttribute("data-map-toggle"))
          panel
            .querySelector('[data-list-lot="' + i + '"] input:not(:disabled)')
            ?.click();
      }
    };
    for (const type of ["pointerover", "focusin", "click"])
      panel.addEventListener(type, find);
  }
}
