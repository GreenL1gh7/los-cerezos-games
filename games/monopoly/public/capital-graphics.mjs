import { icon } from "./icons.mjs";
import { money } from "./game.mjs";

const categories = [
  ["cash", "Деньги"],
  ["land", "Владения"],
  ["buildings", "Постройки"],
];
const rubles = (n) => money(n) + " ₽";

export function capitalTotal(v) {
  const details =
    "Сумма активов: " +
    rubles(v.total) +
    (v.redemption
      ? " · Выкуп залогов: " +
        rubles(v.redemption) +
        " · После выкупа: " +
        rubles(v.total - v.redemption)
      : "");
  return (
    '<button type="button" class="cg-total" data-asset-scale="total" aria-label="Баланс ' +
    rubles(v.cash) +
    ". " +
    details +
    '"><span>Баланс</span><b><span class="balance-value">' +
    money(v.cash) +
    '</span> ₽</b><span class="cg-legend" aria-hidden="true">' +
    details +
    "</span></button>"
  );
}

const marks = {
  cash: "wallet",
  land: "grid",
  buildings: "house",
  mortgage: "lock",
};
function symbol(key) {
  return icon(marks[key], 14);
}
function mortgageBar(v) {
  if (!v.redemption) return "";
  const share = Math.min(100, (100 * v.redemption) / Math.max(1, v.total));
  const detail =
    "Выкуп залогов " +
    rubles(v.redemption) +
    " · Получено под залог " +
    rubles(v.pledged);
  return (
    '<button type="button" class="cg-mortgage" data-asset-scale="mortgage" aria-label="' +
    detail +
    '"><span class="cg-debt-track"><b style="flex-basis:' +
    share +
    '%">' +
    symbol("mortgage") +
    rubles(v.redemption) +
    '</b></span><span class="cg-legend" aria-hidden="true">' +
    detail +
    "</span></button>"
  );
}

export function capitalGraphic(v, { compact = false } = {}) {
  const entries = categories.filter(([key]) => v[key] > 0);
  const segments = entries
    .map(([key]) => {
      const value =
        compact && key === "cash"
          ? '<span class="balance-value">' + money(v.cash) + "</span> ₽"
          : rubles(v[key]);
      return (
        '<span class="cg-segment cg-' +
        key +
        '" style="flex-grow:' +
        v[key] +
        '"><b class="cg-value">' +
        symbol(key) +
        "<span>" +
        value +
        "</span></b></span>"
      );
    })
    .join("");
  if (compact && !segments && !v.redemption) return "";
  const description = entries
    .map(([key, label]) => label + " " + rubles(v[key]))
    .join(", ");
  const legend = entries
    .map(
      ([key, label]) =>
        '<span class="cg-legend-item cg-' +
        key +
        '">' +
        symbol(key) +
        label +
        "</span>",
    )
    .join("");
  return (
    '<span class="cg-capital ' +
    (compact ? "cg-compact" : "cg-detailed") +
    '">' +
    (compact ? "" : capitalTotal(v)) +
    (segments
      ? '<button type="button" class="cg-bar" data-asset-scale="assets" aria-label="' +
        description +
        '">' +
        segments +
        '<span class="cg-legend" aria-hidden="true">' +
        legend +
        "</span></button>"
      : "") +
    mortgageBar(v) +
    "</span>"
  );
}

export function chanceGraphic(f, { compact = false } = {}) {
  if (f.waiting) return "";
  const percent = Math.max(0, Math.min(100, f.chance)).toLocaleString("ru-RU", {
    maximumFractionDigits: 1,
  });
  return (
    '<span class="cg-chance ' +
    (compact ? "cg-compact" : "cg-detailed") +
    '"><span>Шанс победы</span><b>' +
    percent +
    " %</b></span>"
  );
}
