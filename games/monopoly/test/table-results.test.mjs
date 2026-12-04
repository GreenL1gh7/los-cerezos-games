import test from "node:test";
import assert from "node:assert/strict";
import { act, newGame, note, player } from "../public/game.mjs";
import { matchFigures, resultsView } from "../public/match-results.mjs";
import { cashCategory, cashBookView } from "../public/cash-book.mjs";
import { tableForecast } from "../public/forecast.mjs";
import { paymentBody } from "../public/table-finance.mjs";
import { escapeHtml } from "../public/player-identity.mjs";
import { roomRequest } from "../lib/room-service.mjs";

function game() {
  const a = player("Алиса", 0),
    b = player("София", 1);
  return { a, b, g: newGame([a, b], true) };
}
function roll(g, p, values) {
  g.phase = "roll";
  const seq = [...values];
  act(g, p.id, "roll", {}, () => seq.shift());
}

test("Шансы учитывают активы, долг, ренту и позиции; выбывшие имеют нулевой шанс", () => {
  const { g, a, b } = game(),
    chance = () => tableForecast(g)[a.id].chance;
  assert.equal(chance(), 50);
  g.owned[1] = g.owned[3] = a.id;
  g.levels[1] = 2;
  g.levels[3] = 2;
  const developed = chance();
  assert.ok(developed > 50);
  b.position = 36;
  assert.ok(chance() > developed);
  g.levels = {};
  g.mortgaged[1] = true;
  const pledged = chance();
  assert.ok(pledged < developed);
  g.debt = { debtor: a.id, amount: 600 };
  assert.ok(chance() < pledged);
  assert.ok(
    Math.abs(
      Object.values(tableForecast(g)).reduce((n, f) => n + f.chance, 0) - 100,
    ) < 1e-9,
  );
  b.out = true;
  g.phase = "won";
  assert.equal(chance(), 100);
  assert.equal(tableForecast(g)[b.id].chance, 0);
});
test("Круг, перенос картой, тройной дубль и неудачная тюремная попытка считаются по событиям", () => {
  const { g, a } = game();
  a.position = 39;
  roll(g, a, [0.5, 0.5, 0.55]); // 4+4, chance 7, ticket to Start
  roll(g, a, [0, 0, 0]); // treasury, 1+1
  roll(g, a, [0, 0]); // third double, go straight to jail
  roll(g, a, [0, 0.18]); // First unsuccessful attempt under arrest.
  const s = matchFigures(g);
  assert.equal(s.partial, false);
  const r = s.players[a.id];
  assert.deepEqual([r.rolls, r.doubles, r.laps, r.arrests], [4, 3, 1, 1]);
  assert.equal(r.visits[0], 1);
  assert.equal(r.visits[7], 1);
  assert.equal(r.visits[2], 1);
  assert.equal(r.visits[10], 1);
  assert.equal(
    r.visits.reduce((a, b) => a + b),
    4,
  );
  assert.equal(r.received, 675);
  assert.deepEqual(r.sources.received, { start: 600, chest: 75 });
});
test("Денежная статистика исключает открытый счёт и засчитывает реальную частичную оплату", () => {
  const { g, a, b } = game();
  g.owned[39] = g.owned[37] = b.id;
  g.levels[39] = 5;
  a.position = 37;
  roll(g, a, [0, 0]);
  assert.equal(g.debt.amount, 2500);
  assert.equal(matchFigures(g).players[a.id].paid, 0);
  act(g, a.id, "declareBankruptcy", { bill: g.debt.id });
  const s = matchFigures(g);
  assert.equal(s.partial, false);
  assert.equal(s.players[a.id].paid, 1500);
  assert.equal(s.players[a.id].rentPaid, 1500);
  assert.equal(s.players[b.id].received, 1500);
  assert.equal(s.players[b.id].rentReceived, 1500);
  assert.deepEqual(s.players[a.id].sources.paid, { rent: 1500 });
  assert.deepEqual(s.players[b.id].sources.received, { rent: 1500 });
  assert.match(resultsView(g, s, a.id), /Малая Бронная улица/);
});
test("Итоги старой онлайн-партии включают архив до последних 60 записей, участникам без ключа отчёт недоступен", async () => {
  const { g, a, b } = game();
  roll(g, a, [0, 0.18]);
  act(g, a.id, "buy");
  for (let n = 0; n < 90; n++) note(g, "Обычная запись");
  act(g, b.id, "leave");
  const key = "f".repeat(32),
    stored = {
      data: JSON.stringify({ game: g, keys: { [key]: a.id } }),
      revision: 1,
    };
  const store = { read: async () => stored };
  const req = (token) =>
    new Request("https://example.test/api/table?room=TEST", {
      headers: { Authorization: "Bearer " + token },
    });
  const data = await (await roomRequest(req(key), store)).json();
  assert.equal(data.game.log.length, 60);
  assert.equal(data.game.results.players[a.id].rolls, 1);
  assert.equal(data.game.results.players[a.id].paid, 60);
  assert.equal(
    (await (await roomRequest(req(""), store)).json()).game,
    undefined,
  );
});
test("Счёт показывает группы, уровни, действительные кнопки и свёрнутый список при достаточном балансе", () => {
  const { g, a, b } = game();
  g.owned[1] = g.owned[3] = g.owned[5] = a.id;
  g.owned[6] = b.id;
  g.mortgaged[5] = true;
  g.levels[1] = 1;
  g.phase = "payment";
  g.debt = {
    id: "d",
    debtor: a.id,
    creditor: b.id,
    amount: 1700,
    reason: "Аренда",
  };
  const html = paymentBody(g, a.id, escapeHtml);
  for (const label of [
    "Коричневые улицы",
    "Монополия · 2 из 2",
    "Вокзалы",
    "В залоге",
    "1 дом",
    "Продать дом",
  ])
    assert.ok(html.includes(label));
  assert.ok(html.includes('class="bill-holdings" open'));
  assert.ok(!html.includes('data-estate="mortgage"'));
  g.debt.amount = 20;
  assert.ok(
    !paymentBody(g, a.id, escapeHtml).includes('class="bill-holdings" open'),
  );
  assert.ok(!paymentBody(g, b.id, escapeHtml).includes("Имущество для оплаты"));
});

test("В профиле и финале используются проведённые суммы за всю партию, включая архив", async () => {
  const { g, a, b } = game();
  roll(g, a, [0, 0.18]);
  act(g, a.id, "buy");
  act(g, a.id, "end");
  assert.notDeepEqual(
    g.graphHistory[0].values[a.id],
    g.graphHistory[1].values[a.id],
  );
  roll(g, b, [0, 0.18]);
  assert.deepEqual(matchFigures(g).players[b.id].sources.paid, {});
  act(g, b.id, "payDebt", { bill: g.debt.id });
  for (let i = 0; i < 85; i++) note(g, "Запись");
  const token = "e".repeat(32);
  const store = {
    read: async () => ({
      revision: 8,
      data: JSON.stringify({ game: g, keys: { [token]: a.id } }),
    }),
  };
  const view = async (id, key) => {
    const request = new Request(
      "https://example.test/api/table?room=TEST&view=cashbook&player=" + id,
      { headers: { Authorization: "Bearer " + key } },
    );
    return (await roomRequest(request, store)).json();
  };
  const landlord = await view(a.id, token),
    guest = await view(b.id, token);
  assert.deepEqual(landlord, {
    sources: { received: { rent: 4 }, paid: { purchase: 60 } },
    partial: false,
  });
  assert.deepEqual(guest.sources, { received: {}, paid: { rent: 4 } });
  assert.equal((await view(a.id, "")).sources, undefined);
  assert.match(cashBookView(landlord.sources), /Покупка владений/);
  act(g, b.id, "leave");
  const { series, players } = matchFigures(g);
  assert.equal(series.chance[0].values[a.id], 50);
  assert.equal(series.chance.at(-1).values[a.id], 100);
  assert.equal(series.chance.at(-1).values[b.id], 0);
  assert.equal(series.capital.at(-1).values[a.id], 1504);
  assert.equal(series.paid.at(-1).values[a.id], 60);
  assert.equal(series.received.at(-1).values[a.id], 4);
  assert.deepEqual(players[a.id].sources, landlord.sources);
  assert.deepEqual(players[b.id].sources.paid, { rent: 4, exit: 1496 });
  delete g.graphHistory;
  const historical = matchFigures(g);
  assert.equal(historical.series.capital.length, 1);
  assert.equal(historical.series.capital[0].label, "Финиш");
  assert.equal(historical.series.received.at(-1).values[a.id], 4);
});

test("Статьи разделяют торги, обмен, недвижимость, карты, налоги и выкуп", () => {
  for (const [reason, expected] of Object.entries({
    "Аренда · Житная улица": "rent",
    "Покупка на аукционе · Рижский вокзал": "auction",
    "Комиссия 10% за аукцион · Рижский вокзал": "fee",
    "Доплата при обмене": "trade",
    "Подоходный налог": "tax",
    "Налог на роскошь": "tax",
    "Билет до старта": "start",
    "Штраф за парковку": "chance",
    "Возврат налога": "chest",
    "Выкуп из тюрьмы": "jail",
    "Залог · Житная улица": "mortgage",
    "Выкуп из залога · Житная улица": "redeem",
    "Строительство отеля · Житная улица": "build",
    "Продажа дома · Житная улица": "sale",
  })) {
    assert.equal(cashCategory({ reason }, {}, null), expected, reason);
  }
  assert.equal(
    cashCategory(
      { from: "p", to: null, reason: "Банкротство" },
      {},
      { from: "p", to: null, reason: "Подоходный налог" },
    ),
    "tax",
  );
});
