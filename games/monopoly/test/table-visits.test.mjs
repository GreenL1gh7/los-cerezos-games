import test from "node:test";
import assert from "node:assert/strict";
import {
  act,
  visitOptions,
  visitStamp,
  visitRent,
  guestRent,
  migrateCleaning,
} from "../public/game.mjs";
import { createLab, playLab } from "../public/mechanics-lab.mjs";
import { roomRequest } from "../lib/room-service.mjs";
import { cashCategory } from "../public/cash-book.mjs";
import { createBuildings } from "../public/building-layout.mjs";
import { visitPanel } from "../public/table-visits.mjs";
const visit = (g, extra = {}) => ({
  tile: g.players[g.turn].position,
  visit: visitStamp(g),
  host: g.owned[g.players[g.turn].position],
  ...extra,
});
function table() {
  const l = createLab("visit");
  playLab(l, "roll");
  return l;
}
function pay(g) {
  act(g, g.debt.debtor, "payDebt", { bill: g.debt.id });
}
test("Следы уменьшают аренду для всех, тапочки — только для гостя, счёт фиксирует скидку при попадании", () => {
  const { g } = table();
  const [guest, host, other] = g.players;
  pay(g);
  act(g, guest.id, "leaveSlippers", visit(g));
  act(g, guest.id, "prank", visit(g, { kind: "pile" }));
  assert.deepEqual(g.log.filter((e) => e.visitSound).map((e) => e.visitSound), ["pile", "slippers"]);
  g.levels[3] = 5;
  assert.equal(visitRent(g, 3, 3, other.id).amount, 194);
  assert.equal(visitRent(g, 3, 3, guest.id).amount, 186);
  g.turn = 2;
  g.phase = "roll";
  other.position = 0;
  let die = 0;
  act(g, other.id, "roll", {}, () => die++ ? 0.2 : 0.05);
  assert.equal(g.rolls.at(-1).messBill, g.debt.id);
  assert.equal(g.debt.amount, 194);
  const before = host.balance;
  pay(g);
  assert.equal(host.balance - before, 194);
  assert.equal(g.transactions.at(-1).discount.percent, 3);
  act(g, other.id, "prank", visit(g, { kind: "puddle" }));
  assert.ok(g.log.some((e) => e.visitSound === "puddle"));
  assert.equal(visitRent(g, 3, 3, guest.id).amount, 184);
  act(g, other.id, "payCleaning", { bill: g.cleaningBills[1].id });
  assert.equal(visitRent(g, 3, 3, other.id).amount, 194);
  g.turn = 0;
  act(g, guest.id, "payCleaning", { bill: g.cleaningBills[0].id });
  assert.equal(visitRent(g, 3, 3, guest.id).amount, 192);
  assert.equal(visitRent(g, 3, 3, other.id).amount, 200);
});
test("Одинаковые следы учитываются один раз, залог не приносит ренту, свой след не звучит как чужой", () => {
  const { g } = table();
  const [guest] = g.players;
  pay(g);
  act(g, guest.id, "prank", visit(g, { kind: "puddle" }));
  g.cleaningBills.push({ ...g.cleaningBills[0], id: "second" });
  g.phase = "roll";
  guest.position = 0;
  let die = 0;
  act(g, guest.id, "roll", {}, () => die++ ? 0.2 : 0.05);
  assert.equal(g.debt.discount.percent, 1);
  assert.equal(g.debt.amount, 4);
  assert.equal(g.rolls.at(-1).messBill, undefined);
  g.mortgaged = { 3: true };
  assert.equal(visitRent(g, 3, 3, guest.id).amount, 0);
});
test("Тапочки выдаются за вторую полную оплату одному хозяину и сохраняются при продаже", () => {
  const l = table(),
    g = l.g,
    [guest, host, third] = g.players;
  assert.equal(guestRent(g, 3, guest.id, host.id).count, 1);
  assert.ok(!visitOptions(g, guest, 3).slippers);
  pay(g);
  assert.ok(visitOptions(g, guest, 3).slippers);
  const payload = visit(g);
  act(g, guest.id, "leaveSlippers", payload);
  assert.throws(() => act(g, guest.id, "leaveSlippers", payload));
  assert.equal(g.slippers.length, 1);
  assert.equal(guestRent(g, 3, guest.id, host.id).total, 8);
  g.owned[3] = third.id;
  const pieces = createBuildings(() => [0.5, 0.5], { matches: true });
  pieces.bind(g, true);
  const pair = pieces.frames(0).find((b) => b.model === "slippers");
  assert.equal(pair.color, guest.color ?? guest.slot);
  assert.match(visitPanel(g, third, 3), /slippers-0.webp/);
  assert.match(visitPanel(g, third, 3), /8 ₽/);
});
test("При обновлении комнаты оплаченные чеки учитываются, счёт и чужая аренда не засчитываются", () => {
  const l = table(),
    g = l.g,
    [guest, host, other] = g.players;
  delete g.guestBook;
  delete g.paidVisit;
  g.log.push({
    flow: {
      from: guest.id,
      to: other.id,
      amount: 80,
      reason: "Аренда · Нагатинская улица",
      estate: { kind: "rent", tile: 3 },
    },
  });
  pay(g);
  assert.deepEqual(guestRent(g, 3, guest.id, host.id), { count: 2, total: 8 });
  g.owned[3] = other.id;
  assert.ok(!visitOptions(g, guest, 3).slippers);
});
test("Передать привет больше нельзя даже соседу по клетке", () => {
  const { g } = table();
  pay(g);
  const [a, b] = g.players;
  assert.throws(
    () => act(g, a.id, "greet", visit(g, { to: b.id })),
    /Неизвестное/,
  );
  assert.doesNotMatch(visitPanel(g, a, 3, true), /привет|greet/i);
});
test("Тариф задаёт банк, каждый след требует один платёж и исключает вторую выходку за визит", () => {
  for (const [kind, fee] of [
    ["puddle", 25],
    ["pile", 50],
  ]) {
    const l = table(),
      g = l.g,
      [a, b] = g.players;
    assert.throws(() => act(g, a.id, "prank", visit(g, { kind })));
    pay(g);
    const before = [a.balance, b.balance],
      v = visit(g, { kind, amount: 1 });
    assert.throws(() => act(g, b.id, "prank", v));
    assert.throws(() => act(g, a.id, "prank", { ...v, host: a.id }));
    act(g, a.id, "prank", v);
    const [due] = g.cleaningBills;
    const bill = due.id;
    assert.equal(g.debt, null);
    assert.equal(due.creditor, null);
    assert.equal(due.amount, fee);
    assert.equal(due.cleanup, kind);
    assert.equal(a.balance, before[0]);
    assert.equal(g.phase, "end");
    const models = createBuildings(() => [0.5, 0.5], { matches: true });
    models.bind(g, true);
    assert.ok(models.frames(0).some((b) => b.model === kind));
    assert.throws(() => act(g, b.id, "payCleaning", { bill }));
    act(g, a.id, "payCleaning", { bill });
    assert.throws(() => act(g, a.id, "payCleaning", { bill }));
    assert.equal(a.balance, before[0] - fee);
    assert.equal(b.balance, before[1]);
    assert.equal(cashCategory(g.transactions.at(-1)), "cleanup");
    models.bind(g, false);
    assert.ok(!models.frames(1).some((b) => b.model === kind));
    assert.throws(() => act(g, a.id, "payDebt", { bill }));
    assert.throws(() => act(g, a.id, "prank", v));
    assert.ok(visitOptions(g, a, 3).slippers);
    assert.equal(guestRent(g, 3, a.id, b.id).count, 2);
  }
});
test("Выходки запрещены на своих и свободных клетках, а неоплаченная уборка использует правила долга", () => {
  const l = table(),
    g = l.g,
    [a, b] = g.players;
  pay(g);
  for (const id of [undefined, a.id]) {
    g.owned[3] = id;
    assert.throws(() => act(g, a.id, "prank", visit(g, { kind: "pile" })));
  }
  g.owned[3] = b.id;
  a.balance = 1;
  act(g, a.id, "prank", visit(g, { kind: "pile" }));
  g.cleaningBills[0].left = 1;
  g.cleaningBills[0].opened = -1;
  act(g, a.id, "end");
  assert.throws(() => pay(g));
  act(g, a.id, "declareBankruptcy", { bill: g.debt.id });
  assert.ok(a.out);
  assert.equal(g.cleaningBills.length, 0);
  assert.equal(g.debt, null);
});

test("Участники одной комнаты видят тапочки, след и его уборку", async () => {
  const { g } = table(),
    [a, b] = g.players;
  const first = "a".repeat(32),
    second = "b".repeat(32);
  let row = {
    revision: 1,
    data: JSON.stringify({ game: g, keys: { [first]: a.id, [second]: b.id } }),
  };
  const store = {
    read: async () => row,
    update: async (_code, rev, data) => {
      if (rev !== row.revision) return false;
      row = { revision: rev + 1, data };
      return true;
    },
  };
  const call = async (token, action, extra = {}) => {
    const req = new Request("https://example.test/api/table?room=TESTCODE", {
      method: action ? "POST" : "GET",
      headers: { Authorization: "Bearer " + token },
      ...(action
        ? { body: JSON.stringify({ action, revision: row.revision, ...extra }) }
        : {}),
    });
    const res = await roomRequest(req, store);
    assert.equal(res.status, 200);
    return (await res.json()).game;
  };
  const params = visit(g);
  await call(first, "payDebt", { bill: g.debt.id });
  await call(first, "leaveSlippers", params);
  await call(first, "prank", { ...params, kind: "puddle" });
  const observed = await call(second);
  assert.equal(observed.slippers[0].guest, a.id);
  assert.equal(observed.cleaningBills[0].debtor, a.id);
  assert.equal(observed.debt, null);
  await call(first, "payCleaning", { bill: observed.cleaningBills[0].id });
  const cleaned = await call(second);
  assert.equal(cleaned.cleaningBills.length, 0);
  assert.equal(cleaned.transactions.at(-1).amount, 25);
});

test("Объёмные следы появляются один раз за счёт, заканчивают анимацию и исчезают после оплаты", () => {
  for (const kind of ["puddle", "pile"]) {
    const g = table().g;
    pay(g);
    const models = createBuildings(() => [0.5, 0.5], { matches: false });
    models.bind(g, true);
    act(g, g.players[0].id, "prank", visit(g, { kind }));
    models.bind(g, false);
    const start = models.frames(0).find((o) => o.model === kind).born;
    const first = models.frames(start).find((o) => o.model === kind);
    const mid = models.frames(start + 320).find((o) => o.model === kind);
    if (kind === "puddle") assert.ok(mid.spread > first.spread);
    else assert.ok(first.lift > mid.lift);
    models.bind(g, false);
    assert.equal(
      models.frames(start + 420).find((o) => o.model === kind).born,
      start,
    );
    assert.equal(
      models.frames(start + 900).find((o) => o.model === kind).born,
      null,
    );
    models.bind(g, false);
    assert.equal(models.moving, false);
    act(g, g.players[0].id, "payCleaning", { bill: g.cleaningBills[0].id });
    models.bind(g, false);
    assert.equal(models.frames(start + 1100).length, 0);
  }
});

test("Меню выхода на чужую клетку предлагает обе выходки прямо на поле", () => {
  const g = table().g,
    [a] = g.players;
  pay(g);
  const menu = visitPanel(g, a, 3, true);
  assert.match(menu, /Нагатинская улица/);
  assert.match(menu, /Нассать/);
  assert.match(menu, /Насрать/);
  assert.match(menu, /Оставить тапочки/);
  assert.equal(visitPanel(g, a, 11, true), "");
});
test("Пять собственных ходов считаются после выхода с клетки, включая пятый и исключая дубли и чужие ходы", () => {
  const { g } = table(),
    [a] = g.players;
  pay(g);
  act(g, a.id, "prank", visit(g, { kind: "puddle" }));
  const [bill] = g.cleaningBills;
  act(g, a.id, "end");
  assert.equal(bill.left, 5);
  for (let n = 1; n <= 5; n++) {
    for (const peer of g.players.slice(1)) {
      g.phase = "end";
      act(g, peer.id, "end");
      assert.equal(bill.left, 6 - n);
    }
    g.again = true;
    g.phase = "end";
    act(g, a.id, "end");
    assert.equal(bill.left, 6 - n);
    a.position = 15;
    g.phase = "end";
    act(g, a.id, "end");
    assert.equal(bill.left, 5 - n);
    assert.equal(bill.tile, 3);
  }
  assert.equal(g.debt.id, bill.id);
  assert.equal(g.turn, 0);
  assert.throws(() => act(g, a.id, "end"));
  pay(g);
  act(g, a.id, "end");
  assert.equal(g.turn, 1);
  assert.equal(g.cleaningBills.length, 0);
});
test("Несколько следов на одной улице дают отдельные счета, просроченные оплачиваются по очереди", () => {
  const { g } = table(),
    [a] = g.players;
  pay(g);
  for (const kind of ["pile", "pile", "puddle"]) {
    g.lastRoll = String(g.lastRoll) + "x";
    act(g, a.id, "prank", visit(g, { kind }));
  }
  const bills = [...g.cleaningBills];
  const models = createBuildings(() => [0.5, 0.5], { matches: true });
  models.bind(g, true);
  assert.equal(new Set(models.frames(0).map((o) => o.key)).size, 3);
  act(g, a.id, "payCleaning", { bill: bills[1].id });
  assert.deepEqual(
    g.cleaningBills.map((b) => b.slot),
    [0, 2],
  );
  g.cleaningBills.forEach((b) => {
    b.opened = -1;
    b.left = 1;
  });
  act(g, a.id, "end");
  assert.equal(g.debt.id, bills[0].id);
  pay(g);
  assert.equal(g.debt.id, bills[2].id);
  pay(g);
  assert.equal(g.debt, null);
});
test("Открытый счёт из старой партии получает полный срок один раз и сохраняет исходный след", () => {
  const { g } = table();
  const original = g.debt.id;
  Object.assign(g.debt, { cleanup: "pile", creditor: null });
  migrateCleaning(g);
  migrateCleaning(g);
  assert.equal(g.phase, "end");
  assert.equal(g.cleaningBills.length, 1);
  assert.equal(g.cleaningBills[0].id, original);
  assert.equal(g.cleaningBills[0].left, 5);
});
test("Таймер не обходит срок, а отдельная уборка не списывается поверх обязательной аренды", () => {
  const { g } = createLab("cleaning");
  const [a, b] = g.players,
    [bill] = g.cleaningBills;
  g.updated = 0;
  act(g, b.id, "timeout");
  assert.equal(g.turn, 0);
  assert.equal(g.debt.id, bill.id);
  g.updated = 0;
  act(g, b.id, "timeout");
  assert.equal(g.turn, 1);
  assert.equal(g.cleaningBills.length, 0);
  const fresh = table().g,
    [payer] = fresh.players;
  const rent = fresh.debt;
  fresh.cleaningBills = [{ ...bill, debtor: payer.id }];
  assert.throws(() => act(fresh, payer.id, "payCleaning", { bill: bill.id }));
  assert.equal(fresh.debt, rent);
  assert.equal(fresh.cleaningBills.length, 1);
});

test("Гости одной улицы считают серию независимо от других улиц и ходов соседей", () => {
  const { g } = table(),
    [guest, host, other] = g.players;
  function visitStreet(p, tile) {
    g.turn = g.players.indexOf(p);
    p.position = (tile + 37) % 40;
    g.phase = "roll";
    let die = 0;
    act(g, p.id, "roll", {}, () => (die++ ? 0.2 : 0.05));
    if (g.debt) pay(g);
  }
  pay(g);
  visitStreet(other, 3);
  assert.equal(visitOptions(g, other, 3).slippers, false);
  visitStreet(guest, 3);
  assert.equal(visitOptions(g, guest, 3).slippers, false);
  visitStreet(other, 1);
  visitStreet(guest, 3);
  guest.color = 4;
  act(g, guest.id, "leaveSlippers", visit(g));
  visitStreet(other, 3);
  visitStreet(other, 3);
  act(g, other.id, "leaveSlippers", visit(g));
  assert.equal(g.slippers.length, 2);
  g.owned[3] = guest.id;
  const pieces = createBuildings(() => [0.5, 0.5], { matches: true });
  pieces.bind(JSON.parse(JSON.stringify(g)), true);
  const pairs = pieces.frames(0).filter((p) => p.model === "slippers");
  assert.deepEqual(
    pairs.map((p) => p.color),
    [4, other.slot],
  );
  assert.notEqual(pairs[0].paint, pairs[1].paint);
  assert.notEqual(pairs[0].x, pairs[1].x);
  assert.throws(() => act(g, host.id, "leaveSlippers", visit(g)));
});
test("Старый журнал восстанавливает серию по последним двум посещениям улицы", () => {
  const { g } = table(),
    [a] = g.players;
  pay(g);
  delete g.streetVisitors;
  assert.equal(visitOptions(g, a, 3).slippers, true);
  const prev = g.log.filter((e) => e.landing === 3)[1];
  prev.mentions[0].id = g.players[2].id;
  assert.equal(visitOptions(g, a, 3).slippers, false);
});
