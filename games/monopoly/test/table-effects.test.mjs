import test from "node:test";
import assert from "node:assert/strict";
import {
  newGame,
  player,
  act,
  mortgageTurns,
  shakeTicket,
  botMove,
} from "../public/game.mjs";
import { estateEvents } from "../public/estate-history.mjs";
import { matchFigures } from "../public/match-results.mjs";
import { createScatter } from "../public/table-scatter.mjs";
import { createBuildings } from "../public/building-layout.mjs";
function table() {
  const a = player("Алиса", 0),
    b = player("София", 1);
  return { a, b, g: newGame([a, b], true) };
}
function payTax(g, a) {
  g.phase = "roll";
  a.position = 0;
  const dice = [0, 0.4];
  act(g, a.id, "roll", {}, () => dice.shift());
  act(g, a.id, "payDebt", { bill: g.debt.id });
}
function finish(g) {
  g.phase = "end";
  act(g, g.players[g.turn].id, "end");
}
test("Залог живёт двенадцать следующих ходов владельца, дополнительные броски и чужие ходы срок не расходуют", () => {
  const { g, a } = table();
  g.owned[1] = g.owned[3] = a.id;
  act(g, a.id, "mortgage", { index: 1 });
  act(g, a.id, "mortgage", { index: 3 });
  g.again = true;
  finish(g);
  assert.equal(mortgageTurns(g, 1), 12);
  finish(g);
  assert.equal(mortgageTurns(g, 1), 12);
  finish(g);
  for (let left = 11; left > 0; left--) {
    finish(g);
    assert.equal(mortgageTurns(g, 1), left);
    finish(g);
    assert.equal(mortgageTurns(g, 1), left);
  }
  act(g, a.id, "redeem", { index: 3 });
  finish(g);
  assert.equal(g.owned[3], a.id);
  assert.equal(mortgageTurns(g, 1), 0);
  assert.equal(g.owned[1], undefined);
  assert.ok(estateEvents(g, 1).some((r) => r.kind === "expiry"));
});
test("Старый залог, купленный до обновления, получает полный срок; освобождённый участок можно купить", () => {
  const { g, a, b } = table();
  g.owned[5] = a.id;
  g.mortgaged[5] = true;
  assert.equal(mortgageTurns(g, 5), 12);
  for (let i = 0; i < 23; i++) finish(g);
  assert.equal(g.owned[5], undefined);
  g.phase = "buy";
  b.position = 5;
  act(g, b.id, "buy");
  assert.equal(g.owned[5], b.id);
});
test("Проход даёт 200, остановка ровно на старте 400 одним переводом, тройной дубль не платит", () => {
  for (const [from, doubles, total, kind] of [
    [39, 0, 200, "pass"],
    [38, 0, 400, "land"],
    [39, 2, 0, null],
  ]) {
    const { g, a } = table();
    a.position = from;
    g.doubles = doubles;
    act(g, a.id, "roll", {}, () => 0);
    assert.equal(a.balance, 1500 + total);
    assert.equal(g.transactions?.length || 0, total ? 1 : 0);
    assert.equal(g.rolls[0].startRewards?.[0]?.kind || null, kind);
    assert.equal(matchFigures(g).players[a.id].laps, total ? 1 : 0);
  }
});
test("Удар доступен перед концом своего хода, извинение оплачивается ровно один раз каждому сопернику", () => {
  const { g, a, b } = table(),
    c = player("Макс", 2);
  g.players.push(c);
  g.owned[5] = a.id;
  payTax(g, a);
  const ticket = shakeTicket(g, a);
  assert.ok(ticket);
  assert.equal(shakeTicket(g, b), null);
  act(g, a.id, "shakeTable", { ticket });
  const shake = g.scattered.id;
  assert.throws(() => act(g, b.id, "collectTable", { shake }));
  assert.throws(() => act(g, a.id, "end"));
  assert.throws(() => act(g, a.id, "mortgage", { index: 5 }));
  act(g, a.id, "collectTable", { shake });
  assert.deepEqual(
    g.players.map((p) => p.balance),
    [1298, 1501, 1501],
  );
  assert.equal(g.owned[5], a.id);
  assert.equal(g.turn, 0);
  assert.equal(g.phase, "end");
  assert.equal(matchFigures(g).players[a.id].sources.paid.apology, 2);
  assert.equal(g.lastSlam.id, shake);
  assert.ok(g.lastSlam.gatheredAt);
  assert.throws(() => act(g, a.id, "collectTable", { shake }));
  assert.throws(() => act(g, a.id, "shakeTable", { ticket }));
  act(g, a.id, "end");
  assert.equal(g.turn, 1);
  assert.equal(shakeTicket(g, a), null);
});
test("Удар сгорает при передаче хода, выбывший и игрок без денег не могут ударить", () => {
  const { g, a, b } = table();
  a.balance = 200;
  payTax(g, a);
  const ticket = shakeTicket(g, a);
  assert.throws(() => act(g, a.id, "shakeTable", { ticket }), /1 ₽/);
  g.again = true;
  assert.equal(shakeTicket(g, a), null);
  act(g, a.id, "end");
  assert.equal(shakeTicket(g, a), null);
  g.phase = "end";
  act(g, a.id, "end");
  finish(g);
  g.phase = "end";
  assert.equal(shakeTicket(g, a), null);
  g.shakeTickets = { [a.id]: "p1" };
  assert.equal(shakeTicket(g, a), null);
  act(g, b.id, "leave");
  assert.equal(shakeTicket(g, b), null);
});
test("Таймер и уход ударившего закрывают плату и возвращают стол", () => {
  for (const action of ["timeout", "leave"]) {
    const { g, a, b } = table();
    payTax(g, a);
    act(g, a.id, "shakeTable", { ticket: shakeTicket(g, a) });
    g.updated = Date.now() - 181000;
    act(g, action === "timeout" ? b.id : a.id, action);
    assert.equal(g.scattered, null);
    assert.equal(b.balance, 1501);
    assert.equal(
      g.transactions.filter((f) => f.reason === "Извинение за удар по столу")
        .length,
      1,
    );
  }
});
test("Одинаковая расстановка рассыпанных моделей на всех экранах, возврат восстанавливает новые актуальные позиции", () => {
  const make = () => createScatter({ matches: false });
  const a = make(),
    b = make();
  const pawn = { x: 0.2, y: 0.6, lift: 0, yaw: 0, slot: 1 },
    frame = { pawns: [pawn], dice: [], buildings: [] };
  a.bind("party-47", 10);
  b.bind("party-47", 100, true);
  assert.ok(a.paint(frame, 120).pawns[0].lift > 0);
  assert.deepEqual(a.paint(frame, 3000), b.paint(frame, 3000));
  assert.notEqual(a.paint(frame, 3000).pawns[0].x, pawn.x);
  a.bind(null, 3100);
  assert.ok(a.moving(3200));
  const next = { ...frame, pawns: [{ ...pawn, x: 0.8 }] };
  assert.deepEqual(a.paint(next, 3500), next);
  const layout = createBuildings(() => [0.5, 0.5], { matches: true });
  layout.bind(
    { owned: { 1: "p", 3: "p" }, levels: {}, mortgaged: { 1: true, 3: true } },
    true,
  );
  assert.notEqual(...layout.frames(0).map((p) => p.yaw));
});
test("Бот оплачивает выход до броска; при неплатёжеспособности долг завершается", () => {
  const { g, a } = table();
  a.bot = true;
  a.jail = 3;
  a.position = 10;
  botMove(g);
  assert.equal(a.jail, 0);
  assert.equal(a.balance, 1450);
  assert.equal(g.dice, null);
  a.jail = 3;
  a.balance = 0;
  a.jailFailures = 3;
  botMove(g);
  assert.equal(g.phase, "payment");
  botMove(g);
  assert.equal(a.out, true);
  assert.equal(g.phase, "won");
});

test("Покупки, стройка, аукцион и выкуп залога не дают права ударить, арест и тяжёлая карта дают", () => {
  const { g, a, b } = table();
  a.position = 39;
  g.phase = "buy";
  act(g, a.id, "buy");
  assert.equal(shakeTicket(g, a), null);
  g.owned[37] = a.id;
  g.phase = "roll";
  act(g, a.id, "build", { index: 39 });
  assert.equal(shakeTicket(g, a), null);
  g.mortgaged[37] = true;
  act(g, a.id, "redeem", { index: 37 });
  assert.equal(shakeTicket(g, a), null);
  g.phase = "buy";
  a.position = 35;
  act(g, a.id, "pass");
  act(g, b.id, "auctionPass", { auction: g.auction.id });
  act(g, a.id, "bid", { auction: g.auction.id, amount: 210 });
  assert.equal(shakeTicket(g, a), null);
  const legacy = { actor: a.id, turn: g.turnSerial || 0, ticket: "p1" };
  g.slamOffer = legacy;
  assert.equal(shakeTicket(g, a), null);
  a.position = 25;
  g.phase = "roll";
  let faces = [0.2, 0.36];
  act(g, a.id, "roll", {}, () => faces.shift());
  assert.ok(shakeTicket(g, a));
  for (const [balance, eligible] of [
    [1500, false],
    [100, true],
  ]) {
    const { g, a } = table();
    a.balance = balance;
    a.position = 4;
    const rolls = [0, 0.2, 0.18];
    act(g, a.id, "roll", {}, () => rolls.shift());
    act(g, a.id, "payDebt", { bill: g.debt.id });
    assert.equal(Boolean(shakeTicket(g, a)), eligible);
  }
});

test("Доплата в обмене не даёт удар, дорогая аренда у другого игрока даёт", () => {
  const { g, a, b } = table();
  g.owned[39] = b.id;
  act(g, a.id, "offer", {
    to: b.id,
    give: { cash: 240, tiles: [] },
    take: { cash: 0, tiles: [39] },
  });
  act(g, b.id, "acceptOffer", { offerId: g.trades[0].id });
  assert.equal(shakeTicket(g, a), null);
  g.owned[39] = b.id;
  g.levels[39] = 2;
  g.phase = "roll";
  a.position = 36;
  const dice = [0, 0.2];
  act(g, a.id, "roll", {}, () => dice.shift());
  assert.equal(shakeTicket(g, a), null);
  act(g, a.id, "payDebt", { bill: g.debt.id });
  assert.ok(shakeTicket(g, a));
});
