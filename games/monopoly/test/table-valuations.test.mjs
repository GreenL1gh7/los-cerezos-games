import test from "node:test";
import assert from "node:assert/strict";
import {
  act,
  board,
  boardCoordinates,
  buildCost,
  money,
  newGame,
  player,
  rent,
  streetRent,
  timeoutSalePlan,
  tradeContents,
} from "../public/game.mjs";
import {
  propertyGroups,
  portfolioValue,
  portfolioDetails,
} from "../public/portfolio.mjs";
import {
  capitalGraphic,
  capitalTotal,
  chanceGraphic,
} from "../public/capital-graphics.mjs";
import { constructionPreview } from "../public/construction-preview.mjs";
import { escapeHtml } from "../public/player-identity.mjs";
import { estateText } from "../public/estate-names.mjs";
import { receiptBody } from "../public/money-feedback.mjs";
import {
  tradeExchange,
  tradeSideValue,
  lotInfo,
} from "../public/trade-map.mjs";
import { logRow } from "../public/table-social.mjs";
function table() {
  const a = player("Алиса", 0),
    b = player("София", 1);
  return [newGame([a, b], true), a, b];
}
test("Общие активы учитывают номинал участков, все уровни и отдельно выкуп залогов", () => {
  const [g, a, b] = table();
  for (const i of [1, 3, 5, 12]) g.owned[i] = a.id;
  g.owned[39] = b.id;
  g.levels[1] = 5;
  g.levels[3] = 4;
  g.mortgaged[5] = true;
  assert.deepEqual(portfolioValue(g, a), {
    cash: 1500,
    land: 470,
    buildings: 450,
    redemption: 110,
    pledged: 100,
    total: 2420,
  });
  const groups = propertyGroups(g, a.id);
  assert.deepEqual(groups[0].tiles, [1, 3]);
  assert.equal(groups.filter((x) => x.monopoly).length, 1);
  const p = portfolioDetails(g, a);
  assert.match(p, /Монополия · 2 из 2/);
  assert.match(p, /Отель/);
  assert.match(p, /4 дома/);
  assert.match(p, /В залоге/);
  assert.match(p, /920 ₽/);
});
test("Карточка скрывает пустые сегменты, отделяет стоимость выкупа и показывает простой процент", () => {
  const v = {
    cash: 1,
    land: 200,
    buildings: 0,
    total: 201,
    pledged: 100,
    redemption: 110,
  };
  const card = capitalGraphic(v, { compact: true });
  assert.match(card, /class="balance-value">1<\/span>/);
  assert.match(card, /cg-segment cg-land/);
  assert.doesNotMatch(card, /Постройки/);
  assert.match(card, /cg-debt-track.+110 ₽/);
  const total = capitalTotal(v);
  assert.match(total, /Баланс<\/span><b><span class="balance-value">1<\/span>/);
  assert.ok(total.includes("Сумма активов: " + v.total + " ₽"));
  assert.match(total, /После выкупа: 91 ₽/);
  assert.doesNotMatch(
    capitalGraphic({ ...v, redemption: 0, pledged: 0 }),
    /Выкуп залогов/,
  );
  assert.equal(
    capitalGraphic(
      { cash: 0, land: 0, buildings: 0, redemption: 0, total: 0 },
      { compact: true },
    ),
    "",
  );
  const chance = chanceGraphic({ chance: 17.25 });
  assert.match(chance, /17,3 %/);
  assert.doesNotMatch(chance, /≈|cg-ring/);
});
test("В карточке улицы сразу доступны стоимость шага и аренда каждого уровня, как в игре", () => {
  const [g, a] = table();
  for (const [i, t] of board.entries()) {
    if (t.kind !== "street") continue;
    g.owned[i] = a.id;
    assert.equal(streetRent(i, 0, false), rent(g, i));
    for (const [j, other] of board.entries())
      if (other.group === t.group) g.owned[j] = a.id;
    for (let level = 0; level <= 5; level++) {
      g.levels[i] = level;
      assert.equal(streetRent(i, level, true), rent(g, i));
    }
    const card = constructionPreview(g, i);
    assert.equal((card.match(/<tr/g) || []).length, 8);
    assert.match(card, /aria-current="true"/);
    assert.ok(card.includes("<td>" + money(5 * buildCost(i)) + "</td>"));
    assert.doesNotMatch(card, /<details/);
    for (const [j, other] of board.entries())
      if (other.group === t.group) delete g.owned[j];
  }
});
test("Подтверждение сноса относится к конкретному уровню, расчёт по таймеру — к конкретной продаже", () => {
  const [g, a, b] = table();
  g.owned[1] = g.owned[3] = a.id;
  g.levels[1] = g.levels[3] = 1;
  a.balance = 0;
  assert.throws(() =>
    act(g, a.id, "sellBuilding", { index: 1, expectedLevel: 2 }),
  );
  assert.equal(g.levels[1], 1);
  g.phase = "payment";
  g.debt = {
    id: "test",
    debtor: a.id,
    creditor: b.id,
    amount: 20,
    reason: "Аренда",
    tile: 5,
  };
  g.updated = 0;
  const before = JSON.stringify(g),
    plan = timeoutSalePlan(g);
  assert.equal(before, JSON.stringify(g));
  assert.deepEqual(plan.sales, [{ index: 1, from: 1, to: 0 }]);
  assert.throws(() => act(g, b.id, "timeout"));
  assert.equal(JSON.stringify(g), before);
  act(g, b.id, "timeout", { approval: JSON.stringify(plan) });
  assert.equal(g.levels[1], 0);
  assert.equal(a.balance, 5);
  assert.equal(b.balance, 1520);
});
test("Карта обмена повторяет все координаты, детали и оценки обеих сторон", () => {
  const [g, a, b] = table();
  g.owned[1] = a.id;
  g.owned[39] = b.id;
  g.owned[12] = b.id;
  const give = { tiles: [1], cash: 30 },
    take = { tiles: [39, 12], cash: "10" };
  assert.deepEqual(tradeSideValue(take), {
    properties: 550,
    cash: 10,
    total: 560,
  });
  for (const edit of [false, true]) {
    const html = tradeExchange(g, {
      id: "test",
      giver: a.id,
      taker: b.id,
      side: "take",
      give,
      take,
      edit,
    });
    assert.equal((html.match(/class="map-square/g) || []).length, 80);
    assert.ok(html.includes("560 ₽") && html.includes("90 ₽"));
    assert.match(html, /aria-selected="true" aria-controls="test-take"/);
  }
  assert.equal(
    new Set(board.map((_, i) => boardCoordinates(i).join(","))).size,
    40,
  );
  assert.deepEqual([0, 10, 20, 30].map(boardCoordinates), [
    [10, 10],
    [0, 10],
    [0, 0],
    [10, 0],
  ]);
  assert.match(lotInfo(g, 39), /200 ₽ за шаг/);
  assert.match(lotInfo(g, 12), /4 × бросок/);
});
test("В чеке одна сумма, у каждой переданной улицы — свой цвет, имена игроков и сообщение безопасно экранируются", () => {
  const [g, a, b] = table();
  const flow = {
    from: a.id,
    to: b.id,
    payer: a.name,
    payee: b.name,
    amount: 133,
    reason: "Аренда · Улица Арбат",
  };
  const receipt = receiptBody(flow, g.players, "Оплачено", escapeHtml);
  assert.equal((receipt.match(/133 ₽/g) || []).length, 1);
  assert.ok(
    receipt.indexOf(a.name) < receipt.indexOf("→") &&
      receipt.indexOf("→") < receipt.indexOf(b.name),
  );
  assert.match(receipt, /--estate:#6688a5/);
  assert.equal(
    (
      estateText(
        "На Огарева и на Тверской, а Арбатский переулок <b>тут</b>",
      ).match(/class="estate-name"/g) || []
    ).length,
    2,
  );
  assert.match(estateText("Арбат<script>"), /&lt;script&gt;/);
  const text = "Алиса передаёт " + tradeContents({ tiles: [1, 39], cash: 10 });
  const journal = logRow(
    {
      text,
      icon: "exchange",
      mentions: [{ id: a.id, name: a.name, at: 0 }],
      time: 0,
      round: 1,
    },
    escapeHtml,
    g.players,
  );
  assert.match(journal, /--estate:#9f7052/);
  assert.match(journal, /--estate:#6688a5/);
  assert.match(journal, /class="participant"/);
});
