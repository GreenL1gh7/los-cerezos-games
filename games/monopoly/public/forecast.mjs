import { chanceGraphic } from "./capital-graphics.mjs";
import { board, rent, liquidationValue, money } from "./game.mjs";
import { portfolioValue } from "./portfolio.mjs";

const diceWeights = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
// A jailed pawn must pay bail before its next roll.
function nextRents(g, player, receive) {
  for (const [index, weight] of diceWeights.entries()) {
    const sum = index + 2,
      tile = (player.position + sum) % board.length;
    const owner = g.owned[tile];
    if (!owner || owner === player.id) continue;
    receive(owner, (rent(g, tile, sum) * weight) / 36);
  }
}
export function tableForecast(g) {
  const alive = g.players.filter((p) => !p.out);
  const byId = Object.fromEntries(
    g.players.map((p) => [
      p.id,
      { nearIncome: 0, nearExpense: 0, average: 0, score: 0, chance: 0 },
    ]),
  );
  for (const [key, owner] of Object.entries(g.owned)) {
    if (byId[owner])
      byId[owner].average +=
        (rent(g, Number(key), 7) * (alive.length - 1)) / board.length;
  }
  for (const p of alive)
    nextRents(g, p, (owner, amount) => {
      byId[owner].nearIncome += amount;
      byId[p.id].nearExpense += amount;
    });
  let sum = 0;
  for (const p of alive) {
    const v = portfolioValue(g, p),
      f = byId[p.id];
    const due = g.debt?.debtor === p.id ? g.debt.amount : p.jail ? 50 : 0;
    f.capital = v.total - v.redemption;
    f.liquid = liquidationValue(g, p);
    f.rent = 0.7 * f.average + 0.3 * f.nearIncome;
    const strength = Math.max(
      1,
      0.55 * f.capital +
        0.45 * f.liquid -
        due +
        18 * f.rent -
        2 * f.nearExpense,
    );
    f.score = strength ** 1.6;
    sum += f.score;
  }
  for (const p of g.players) {
    const f = byId[p.id];
    f.chance = p.out
      ? 0
      : alive.length === 1
        ? 100
        : 1 + ((100 - alive.length) * f.score) / sum;
    f.percent = f.chance.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
    f.waiting = g.phase === "lobby" && alive.length < 2;
  }
  return byId;
}
export function forecastDetails(f) {
  if (f.waiting) return "";
  return (
    '<details class="odds-details"><summary>' +
    chanceGraphic(f) +
    "</summary>" +
    (f.score
      ? "<dl><div><dt>Доступно с продажей и залогом</dt><dd>" +
        money(f.liquid) +
        " ₽</dd></div><div><dt>Ожидаемая аренда за круг ходов</dt><dd>" +
        money(Math.round(f.rent)) +
        " ₽</dd></div></dl>"
      : "") +
    "<p>Это оценка по текущему столу. Основа прогноза — 55% чистого капитала и 45% средств, доступных при продаже построек и залоге. Затем учитываются открытый счёт, доход от аренды и риск попасть на чужую клетку при следующем броске двух кубиков. Новые покупки и обмены меняют прогноз.</p></details>"
  );
}
