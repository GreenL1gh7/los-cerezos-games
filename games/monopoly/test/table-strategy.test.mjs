import test from "node:test";
import assert from "node:assert/strict";
import { act, botMove, incomingOffer, newGame, player } from "../public/game.mjs";
import { botBidLimit, clearLeader } from "../public/bot-strategy.mjs";
import { quickEstatePanel } from "../public/table-finance.mjs";
import { roomRequest } from "../lib/room-service.mjs";

const side = (cash, ...tiles) => ({ cash, tiles });
const table = () => newGame(["Алиса","София","Макс"].map((name, i) => player(name, i, i > 0)), true);

test("Бот оценивает монополию сразу по всему пакету и защищает свой комплект", () => {
  const g = table(), [a,b] = g.players;
  g.owned = { 6: a.id, 8: b.id, 9: b.id, 1: b.id, 3: b.id };
  act(g, a.id, "offer", { to:b.id, give:side(260), take:side(0,8,9) });
  botMove(g);
  assert.equal(g.trades[0].status, "declined");
  assert.match(g.trades[0].reason, /монополи/);
  act(g, a.id, "offer", { to:b.id, give:side(75), take:side(0,1) });
  botMove(g);
  assert.match(g.trades[0].reason, /своей монополии/);
  act(g, a.id, "offer", { to:b.id, give:side(700), take:side(0,1) });
  botMove(g);
  assert.equal(g.trades[0].status, "accepted");
});

test("Отстающие договариваются между собой; для лидера последняя улица дороже", () => {
  function fixture() {
    const g = table(), [leader,a,b] = g.players;
    leader.balance = 8000;
    g.owned = { 1: a.id, 3: b.id, 6: b.id, 8: b.id, 9: a.id };
    assert.equal(clearLeader(g), leader.id);
    return g;
  }
  const g = fixture(), [,a,b] = g.players;
  g.turn = 1; g.phase = "roll"; botMove(g);
  assert.equal(g.trades[0].from, a.id);
  assert.equal(g.trades[0].to, b.id);
  botMove(g);
  assert.equal(g.trades[0].status, "accepted");
  assert.equal(g.owned[1], g.owned[3]);
  for (const index of [0,1]) {
    const s = fixture(), [leader,ally,seller] = s.players;
    const bidder = s.players[index];
    s.owned = { 3: bidder.id, 1: seller.id };
    act(s, bidder.id, "offer", { to:seller.id, give:side(100), take:side(0,1) });
    botMove(s);
    assert.equal(s.trades[0].status, bidder === leader ? "declined" : "accepted");
    delete s.owned[1];
    if (bidder === leader) assert.ok(botBidLimit(s, ally, 1, leader.id) > 60);
  }
});

test("Бот предлагает обмен человеку и не повторяет отклонённую сделку на следующем ходу", () => {
  const g = table(), [a,b] = g.players;
  g.owned = { 1:a.id, 3:b.id };
  g.turn = 1; g.phase = "roll"; botMove(g);
  const first = g.trades[0];
  assert.equal(first.to, a.id); assert.equal(first.status, "pending");
  botMove(g);
  assert.equal(g.turn, 1);
  assert.equal(first.status, "pending");
  act(g, a.id, "declineOffer", { offerId: first.id });
  g.round++; g.turn = 1; g.phase = "roll"; botMove(g);
  assert.equal(g.trades.length, 1);
});

function pledged() {
  const g = table(), [seller,buyer] = g.players;
  buyer.bot = false;
  g.owned[5] = seller.id;
  act(g, seller.id, "mortgage", { index:5 });
  return { g, seller, buyer, send: () => act(g, buyer.id, "offer", {
    to:seller.id, give:side(90), take:side(0,5), pledgeTile:5,
  }) };
}
test("Выкуп чужого залога требует согласия, платит 90 владельцу и 110 банку ровно один раз", () => {
  const {g,seller,buyer,send} = pledged();
  assert.match(quickEstatePanel(g,seller,5), /data-estate="redeem"/);
  assert.match(quickEstatePanel(g,buyer,5), /data-pledge="5"/);
  const cash = seller.balance;
  send();
  assert.equal(buyer.balance,1500); assert.equal(g.owned[5],seller.id);
  const offerId = g.trades[0].id;
  assert.throws(() => act(g,buyer.id,"acceptOffer",{offerId}));
  act(g,seller.id,"acceptOffer",{offerId});
  assert.equal(g.owned[5],buyer.id); assert.equal(buyer.balance,1300);
  assert.equal(seller.balance,cash+90);
  assert.equal(g.mortgaged[5],undefined); assert.equal(g.mortgageClock[5],undefined);
  assert.throws(() => act(g,seller.id,"acceptOffer",{offerId}));
});
test("Попытка выкупа без денег и закрытие залога не оставляют частичных переводов", () => {
  const {g,seller,buyer,send} = pledged();
  buyer.balance = 199;
  assert.throws(send); assert.equal(g.mortgaged[5],true);
  buyer.balance = 200; send(); const id = g.trades[0].id;
  assert.throws(() => act(g,seller.id,"redeem",{index:5}), /ответьте/);
  act(g,seller.id,"declineOffer",{offerId:id});
  act(g,seller.id,"redeem",{index:5});
  assert.equal(g.trades[0].status,"declined");
  assert.throws(() => act(g,seller.id,"acceptOffer",{offerId:id}));
  assert.equal(buyer.balance,200);
});

test("Бот спасает истекающий залог со скромным балансом и сохраняет на него деньги на торгах", () => {
  const g = table(), [,b] = g.players;
  g.turn = 1; g.phase = "roll"; g.owned = { 5:b.id, 1:b.id, 3:b.id };
  act(g,b.id,"mortgage",{index:5}); g.mortgageClock[5].left = 1;
  b.balance = 120;
  assert.equal(botBidLimit(g,b,8,null),0);
  botMove(g);
  assert.equal(b.balance,10); assert.equal(g.owned[5],b.id);
  assert.equal(g.mortgaged[5],undefined); assert.equal(g.levels[1],undefined);
});
test("Бот восстанавливает группу для строительства и сохраняет деньги на обязательный выкуп из тюрьмы", () => {
  const g = table(), [,b] = g.players;
  g.turn = 1; g.phase = "roll"; g.owned = { 1:b.id, 3:b.id, 5:b.id };
  act(g,b.id,"mortgage",{index:1}); act(g,b.id,"mortgage",{index:5});
  b.balance = 155; botMove(g);
  assert.equal(g.mortgaged[1],undefined); assert.equal(g.mortgaged[5],true);
  g.mortgageClock[5].left = 1; g.phase = "roll"; b.jail = 1; b.jailFailures = 3;
  b.balance = 135; botMove(g);
  assert.equal(g.mortgaged[5],true); assert.equal(b.jail,0); assert.equal(b.balance,85);
});
test("Два клиента видят один выкуп чужого залога даже при повторной отправке согласия", async () => {
  const { g, seller, buyer } = pledged();
  const a = "a".repeat(32), b = "b".repeat(32);
  let row = { revision: 1, data: JSON.stringify({ game: g, keys: { [a]: seller.id, [b]: buyer.id } }) };
  const store = {
    read: async () => row,
    update: async (_room, revision, data) => {
      if (revision !== row.revision) return false;
      row = { revision: revision + 1, data };
      return true;
    },
  };
  const call = (key, move) => roomRequest(new Request("https://example.test/api/table?room=PLEDGE", {
    method: move ? "POST" : "GET", headers: { Authorization: "Bearer " + key },
    ...(move && { body: JSON.stringify({ ...move, revision: row.revision }) }),
  }), store);
  const offer = await call(b, { action: "offer", to: seller.id, pledgeTile: 5,
    give: side(90), take: side(0,5) });
  assert.equal(offer.status,200);
  const offerId = (await offer.json()).game.trades[0].id;
  const replies = await Promise.all([1,2].map(() => call(a, { action: "acceptOffer", offerId })));
  assert.equal(replies.filter((r) => r.ok).length,1);
  for (const key of [a,b]) {
    const state = (await (await call(key)).json()).game;
    assert.equal(state.owned[5],buyer.id); assert.equal(state.players[1].balance,1300);
    assert.equal(state.trades[0].status,"accepted");
    assert.equal(state.transactions.filter((t) => t.estate?.kind === "redeem").length,1);
  }
});

test("Обмен останавливает весь стол. Встречное передаёт право ответа", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000000 });
  const g = newGame(["Алиса", "София", "Макс"].map((name, i) => player(name, i)), true);
  const [a, b, c] = g.players;
  g.owned = { 1: a.id, 3: b.id, 5: c.id };
  t.mock.timers.tick(5000);
  act(g, b.id, "offer", { to: a.id, give: side(40, 3), take: side(10, 1) });
  const first = g.trades[0];
  assert.throws(() => act(g, c.id, "offer", { to: a.id, give: side(0, 5), take: side(90) }));
  t.mock.timers.tick(240000);
  assert.throws(() => act(g, c.id, "timeout"));
  assert.throws(() => act(g, b.id, "acceptOffer", { offerId: first.id }));
  assert.throws(() => act(g, c.id, "declineOffer", { offerId: first.id }));
  act(g, c.id, "chat", { message: "Жду ответа" });
  assert.equal(incomingOffer(g, a.id), first);
  assert.throws(() => act(g, a.id, "roll"), /ответьте/);
  const counter = { to: b.id, counterTo: first.id, give: side(25, 1), take: side(40, 3) };
  assert.throws(() => act(g, a.id, "offer", { ...counter, give: side(99999, 1) }));
  assert.equal(first.status, "pending");
  act(g, a.id, "offer", counter);
  const replacement = g.trades[0];
  assert.equal(first.status, "countered");
  assert.equal(incomingOffer(g, b.id), replacement);
  assert.equal(incomingOffer(g, a.id), null);
  assert.throws(() => act(g, a.id, "offer", counter));
  assert.throws(() => act(g, a.id, "roll"));
  t.mock.timers.tick(60000);
  act(g, b.id, "acceptOffer", { offerId: replacement.id });
  assert.equal(Date.now() - g.updated, 5000);
  assert.throws(() => act(g, c.id, "timeout"), /не истекло/);
  assert.equal(g.owned[3], a.id);
  assert.equal(a.balance, 1515);
  act(g, a.id, "roll");
});

test("При встречной цене за залог банк получает комиссию с покупателя", () => {
  const { g, buyer, seller, send } = pledged();
  send();
  const first = g.trades[0];
  act(g, seller.id, "offer", { to: buyer.id, counterTo: first.id, give: side(0, 5), take: side(125) });
  const counter = g.trades[0], cash = seller.balance;
  act(g, buyer.id, "acceptOffer", { offerId: counter.id });
  assert.equal(buyer.balance, 1500 - 125 - 110);
  assert.equal(seller.balance, cash + 125);
  assert.equal(g.owned[5], buyer.id);
  assert.equal(g.mortgaged[5], undefined);
});

test("Старая очередь обменов сохраняется при встречном предложении и выходе игрока", () => {
  const g = newGame(["Алиса", "София", "Макс"].map((name, i) => player(name, i)), true);
  const [a, b, c] = g.players;
  g.owned = { 1: a.id, 3: b.id, 5: c.id };
  act(g, a.id, "offer", { to: b.id, give: side(0, 1), take: side(120) });
  const original = g.trades[0];
  delete g.tradePause;
  const oldOffer = { ...original, id: original.id + "-old", from: c.id, to: a.id,
    give: { cash: 0, tiles: [5], levels: [0] }, take: { cash: 110, tiles: [], levels: [] } };
  g.trades.unshift(oldOffer);
  assert.equal(incomingOffer(g, b.id), original);
  act(g, b.id, "offer", { to: a.id, counterTo: original.id, give: side(100), take: side(0, 1) });
  const counter = g.trades[0];
  assert.equal(incomingOffer(g, a.id), counter);
  act(g, b.id, "leave");
  assert.equal(counter.status, "expired");
  assert.equal(incomingOffer(g, a.id), oldOffer);
  act(g, a.id, "declineOffer", { offerId: oldOffer.id });
  assert.equal(g.tradePause, undefined);
  act(g, a.id, "roll");
});
