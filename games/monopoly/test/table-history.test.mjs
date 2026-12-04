import test from "node:test";
import assert from "node:assert/strict";
import { act, newGame, player, note, board, botMove } from "../public/game.mjs";
import {
  estateEvents,
  ownerFigures,
  journalPage,
  journalParticipants,
} from "../public/estate-history.mjs";
import { auctionCard } from "../public/auction-card.mjs";
import { roomRequest } from "../lib/room-service.mjs";
const table = () => {
  const ps = ["Алиса", "София", "Макс"].map((n, i) => player(n, i));
  return [newGame(ps, true), ...ps];
};
function buy(g, p, i) {
  g.turn = g.players.indexOf(p);
  g.phase = "buy";
  p.position = i;
  act(g, p.id, "buy");
}
function pay(g, p, owner, amount, i) {
  g.turn = g.players.indexOf(p);
  g.phase = "payment";
  g.debt = {
    id: "bill",
    tile: i,
    debtor: p.id,
    creditor: owner.id,
    amount,
    reason: "Аренда · " + board[i].name,
  };
  act(g, p.id, "payDebt", { bill: "bill" });
}
test("Участок хранит покупку, постройки и реально оплаченную аренду по плательщикам и владельцам", () => {
  const [g, a, b, c] = table();
  buy(g, a, 1);
  buy(g, a, 3);
  g.phase = "roll";
  act(g, a.id, "build", { index: 1 });
  pay(g, b, a, 10, 1);
  pay(g, c, a, 10, 1);
  note(g, "Счёт", "coins", {
    pending: true,
    amount: 700,
    payer: b.name,
    payee: a.name,
    reason: "Аренда · Житная улица",
  });
  g.owned[1] = c.id;
  pay(g, b, c, 10, 1);
  const rows = estateEvents(g, 1);
  assert.equal(rows.length, 5);
  const v = ownerFigures(rows, a.id);
  assert.equal(v.purchase, 60);
  assert.equal(v.building, 50);
  assert.equal(v.income, 20);
  assert.deepEqual(
    v.payers.map(([, s]) => s),
    [
      { count: 1, total: 10 },
      { count: 1, total: 10 },
    ],
  );
  assert.equal(ownerFigures(rows, c.id).income, 10);
});
test("Старые текстовые квитанции, покупки и обмен читаются без повторного учёта", () => {
  const [g, a, b] = table();
  g.log = [
    {
      text: "Обмен заключён. Алиса передаёт Житная, София — 90 ₽.",
      icon: "exchange",
      time: 5,
      round: 3,
    },
    {
      text: "Оплачено · София → Алиса · 10 ₽ · Аренда · Житная улица.",
      time: 4,
      round: 3,
    },
    {
      text: "К оплате · София → Алиса · 10 ₽ · Аренда · Житная улица.",
      time: 3,
      round: 3,
    },
    { text: "Алиса строит дом · Житная улица · −50 ₽.", time: 2, round: 2 },
    { text: "Алиса покупает «Житная улица» за 60 ₽.", time: 1, round: 1 },
  ];
  const rows = estateEvents(g, 1);
  assert.deepEqual(
    rows.map((r) => r.kind),
    ["exchange", "rent", "build", "purchase"],
  );
  assert.equal(ownerFigures(rows, a.id).income, 10);
  assert.equal(ownerFigures(rows, b.id).purchase, 90);
});
test("Доплата за несколько улиц не приписывается каждому участку", () => {
  const [g, a, b] = table();
  g.owned[1] = g.owned[3] = a.id;
  act(g, a.id, "offer", {
    to: b.id,
    give: { tiles: [1, 3], cash: 0 },
    take: { tiles: [], cash: 100 },
  });
  act(g, b.id, "acceptOffer", { offerId: g.trades[0].id });
  for (const i of [1, 3]) {
    const [r] = estateEvents(g, i);
    assert.equal(r.kind, "exchange");
    assert.equal(r.bundle, true);
    assert.equal(ownerFigures([r], b.id).purchase, 0);
  }
});
test("Фильтр находит события игрока за пределами первых 60 и в совместном переводе", async () => {
  const [g, a, b, c] = table();
  buy(g, a, 1);
  pay(g, b, a, 2, 1);
  for (let n = 0; n < 90; n++) note(g, [c, " бросает кубики."], "dice");
  const matches = journalPage(g, g.log.length + 1, b.id);
  assert.equal(matches.entries.length, 1);
  assert.ok(journalParticipants(matches.entries[0], g.players).includes(a.id));
  const key = "a".repeat(32);
  const db = {
    read: () => ({
      revision: 5,
      data: JSON.stringify({ game: g, keys: { [key]: b.id } }),
    }),
  };
  const call = async (q, k = key) =>
    (
      await roomRequest(
        new Request("https://table.test/api/table?room=ABCDEFGH&" + q, {
          headers: { Authorization: "Bearer " + k },
        }),
        db,
      )
    ).json();
  assert.equal((await call("view=history&player=" + b.id)).entries.length, 1);
  assert.equal((await call("view=estate&tile=1")).events.length, 2);
  assert.equal((await call("view=estate&tile=1", "")).events, undefined);
});
test("Лента торгов фиксирует каждую ставку, пас, таймер и результат с комиссией", () => {
  const [g, a, b, c] = table();
  g.phase = "buy";
  a.position = 1;
  act(g, a.id, "pass");
  const auction = g.auction.id;
  act(g, b.id, "bid", { auction, amount: 100 });
  act(g, c.id, "bid", { auction, amount: 200 });
  act(g, a.id, "auctionPass", { auction });
  g.auction.since = 0;
  act(g, c.id, "auctionTimeout", { auction });
  assert.deepEqual(
    g.lastAuction.events.map((e) => e.kind),
    ["open", "bid", "bid", "pass", "timeout", "won"],
  );
  assert.equal(g.lastAuction.commission, 20);
  assert.equal(g.lastAuction.leader, c.id);
  assert.match(auctionCard(g, a.id, g.lastAuction), /Вернуться к столу/);
  assert.match(auctionCard(g, c.id, g.lastAuction), /выигрывает участок/);
});
