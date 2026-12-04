import test from "node:test";
import assert from "node:assert/strict";
import { act, board, canImproveStreet, estateActions, newGame, player, rent, upgradeShowMs } from "../public/game.mjs";
import { liveStreetUpgrade } from "../public/street-upgrader.mjs";
import { matchFigures } from "../public/match-results.mjs";
import { estateEvents } from "../public/estate-history.mjs";
import { roomRequest } from "../lib/room-service.mjs";
import { localStore } from "../lib/local-store.mjs";

function table() {
  const a = player("Алиса", 0), b = player("София", 1), g = newGame([a,b], true);
  g.owned = { 1: a.id, 3: a.id, 6: a.id, 8: a.id, 9: a.id };
  return { g, a, b };
}
const bet = (g, index) => ({ index, turn: g.turnSerial || 0, roll: g.lastRoll || null, expectedLevel: g.levels[index] || 0 });
const cash = (g, amount) => ({ amount, turn: g.turnSerial || 0, roll: g.lastRoll || null, previousBet: g.lastCashBet?.id || null });

test("Деньги можно поставить без улиц. Банк учитывает ставку и двойную выплату в отчёте", () => {
  for (const won of [true, false]) {
    const { g, a } = table();
    g.owned = {};
    const amount = a.balance, payload = cash(g, amount);
    act(g, a.id, "stakeCash", payload, () => won ? .499 : .5);
    const event = g.lastCashBet;
    assert.equal(a.balance, won ? 2 * amount : 0);
    assert.equal(event.won, won);
    assert.equal(event.amount, amount);
    assert.deepEqual(liveStreetUpgrade(g, event.startsAt), event);
    assert.deepEqual(g.log.filter(e => e.cashBet).map(e => e.cashBet.id), [event.id]);
    const ledger = matchFigures(g).players[a.id].sources;
    assert.equal(ledger.paid.casino, amount);
    assert.equal(ledger.received.casino || 0, won ? 2 * amount : 0);
    assert.throws(() => act(g, a.id, "stakeCash", payload));
  }
});

test("Неверная сумма, чужой ход и устаревшее подтверждение не меняют баланс", () => {
  const { g, a, b } = table(), before = a.balance;
  let draws = 0;
  const reject = (payload, actor = a.id) =>
    assert.throws(() => act(g, actor, "stakeCash", payload, () => { draws++; return 0; }));
  for (const amount of [0, -2, 1.5, "5", NaN, Infinity, before + 1, Number.MAX_SAFE_INTEGER])
    reject(cash(g, amount));
  for (const stale of [{ turn: 7 }, { roll: "old" }, { previousBet: "old" }]) reject({ ...cash(g, 10), ...stale });
  reject(cash(g, 1), b.id);
  a.jail = 1;
  reject(cash(g, 10));
  a.jail = 0;
  g.phase = "end";
  reject(cash(g, 10));
  g.phase = "roll";
  g.trades = [{ id: "waiting", status: "pending", from: a.id, to: b.id }];
  reject(cash(g, 10));
  assert.equal(draws, 0);
  assert.equal(a.balance, before);
  assert.equal(g.lastCashBet, undefined);
});

test("Денежные и уличные ставки используют одни барабаны и отдельные лимиты", () => {
  const { g, a } = table();
  act(g, a.id, "stakeCash", cash(g, 50), () => .2);
  const first = g.lastCashBet;
  act(g, a.id, "stakeStreet", bet(g, 3), () => .8);
  const street = g.lastStreetUpgrade;
  act(g, a.id, "stakeCash", cash(g, 35), () => .6);
  const last = g.lastCashBet;
  assert.equal(street.startsAt, first.startsAt + upgradeShowMs);
  assert.equal(last.startsAt, street.startsAt + upgradeShowMs);
  for (const event of [first, street, last]) assert.deepEqual(liveStreetUpgrade(g, event.startsAt + 1), event);
  assert.equal(g.owned[3], undefined);
});

test("Две ставки показываются всему столу по очереди, а завершённые и старые ставки не всплывают", () => {
  const { g, a } = table();
  act(g, a.id, "stakeStreet", bet(g, 3), () => 0);
  const first = g.lastStreetUpgrade;
  act(g, a.id, "stakeStreet", bet(g, 6), () => 0.9);
  const second = g.lastStreetUpgrade;
  const snapshot = JSON.parse(JSON.stringify(g));
  assert.equal(second.startsAt, first.startsAt + upgradeShowMs);
  assert.equal(liveStreetUpgrade(snapshot, first.startsAt - 1), null);
  assert.deepEqual(liveStreetUpgrade(snapshot, first.startsAt), first);
  assert.deepEqual(liveStreetUpgrade(snapshot, second.startsAt - 1), first);
  assert.deepEqual(liveStreetUpgrade(snapshot, second.startsAt), second);
  assert.equal(liveStreetUpgrade(snapshot, second.startsAt + upgradeShowMs), null);
  delete snapshot.lastStreetUpgrade.startsAt;
  assert.equal(liveStreetUpgrade(snapshot, Date.now()), null);
});

test("Выигрыш улучшает улицу бесплатно вплоть до отеля. Проигрыш освобождает только поставленную улицу", () => {
  for (const won of [true, false]) {
    const { g, a } = table();
    g.levels = { 1: 4, 3: 4 };
    a.balance = 0;
    const offer = bet(g, 1);
    act(g, a.id, "stakeStreet", offer, () => won ? 0.4999 : 0.5);
    assert.equal(g.lastStreetUpgrade.won, won);
    assert.equal(g.owned[1], won ? a.id : undefined);
    assert.equal(g.levels[1], won ? 5 : undefined);
    assert.equal(rent(g, 1), won ? 50 * board[1].rent : board[1].rent);
    assert.equal(g.levels[3], 4);
    assert.equal(a.balance, 0);
    assert.equal(g.transactions?.length || 0, 0);
    assert.equal(estateEvents(g, 1)[0].kind, won ? "upgradeWin" : "upgradeLoss");
    assert.deepEqual(g.builtGroups, [0]);
    assert.ok(canImproveStreet(g, a, 6));
    assert.throws(() => act(g, a.id, "stakeStreet", offer));
    if (!won) {
      g.players[1].position = 1;
      g.turn = 1;
      g.phase = "buy";
      act(g, g.players[1].id, "buy");
      assert.equal(g.owned[1], g.players[1].id);
      assert.equal(g.levels[1], undefined);
    }
  }
});

test("Обычная стройка и апгрейдер делят лимит. Старая ставка, чужая улица, залог и пауза отклоняются до розыгрыша", () => {
  const { g, a, b } = table();
  function invalid(payload) {
    let draws = 0;
    assert.throws(() => act(g, a.id, "stakeStreet", payload, () => { draws++; return 0; }));
    assert.equal(draws, 0);
  }
  for (const changed of [{ expectedLevel: 3 }, { turn: 12 }, { roll: "old" }, { index: 0 }, { index: "1" }])
    invalid({ ...bet(g, 1), ...changed });
  g.mortgaged[3] = true;
  assert.ok(!canImproveStreet(g, a, 1));
  delete g.mortgaged[3];
  g.owned[3] = b.id;
  assert.ok(!canImproveStreet(g, a, 1));
  g.owned[3] = a.id;
  g.levels[1] = 1;
  assert.ok(!canImproveStreet(g, a, 1));
  assert.ok(!canImproveStreet(g, b, 3));
  a.jail = 1;
  invalid(bet(g, 3));
  a.jail = 0;
  g.phase = "end";
  invalid(bet(g, 3));
  g.phase = "roll";
  g.trades = [{ id: "pending", to: a.id, from: b.id, status: "pending" }];
  invalid(bet(g, 3));
  delete g.trades;
  act(g, a.id, "build", { index: 3 });
  invalid(bet(g, 3));
  act(g, a.id, "stakeStreet", bet(g, 6), () => 0);
  assert.ok(!estateActions(g, a, 8).includes("build"));
  g.again = true;
  g.phase = "end";
  act(g, a.id, "end");
  assert.ok(canImproveStreet(g, a, 8));
});

test("Повторный сетевой запрос не разыгрывает ставку дважды; оба места видят один результат", async t => {
  const { g, a, b } = table(), store = localStore(":memory:");
  t.after(() => store.close());
  const keys = ["a".repeat(48), "b".repeat(48)];
  await store.insert("SLOTMOSC", JSON.stringify({ game: g, keys: { [keys[0]]: a.id, [keys[1]]: b.id } }));
  const call = (key, body) => roomRequest(new Request("https://table.test/api/table?room=SLOTMOSC", {
    method: body ? "POST" : "GET", headers: { Authorization: "Bearer " + key },
    ...(body && { body: JSON.stringify(body) }),
  }), store);
  const body = { action: "stakeStreet", revision: 1, ...bet(g, 3), won: true };
  const responses = await Promise.all([call(keys[0], body), call(keys[0], body)]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200,409]);
  const states = await Promise.all(keys.map(async key => (await (await call(key)).json()).game));
  assert.deepEqual(states[0].lastStreetUpgrade, states[1].lastStreetUpgrade);
  assert.equal(states[0].log.filter(e => e.streetUpgrade).length, 1);
});
