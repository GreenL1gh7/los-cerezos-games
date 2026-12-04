import test from "node:test";
import assert from "node:assert/strict";
import {
  createLab,
  scenarios,
  playLab,
  undoLab,
} from "../public/mechanics-lab.mjs";
import { shakeTicket } from "../public/game.mjs";
import { propertyGroups } from "../public/portfolio.mjs";

test("Каждая проверка создаёт независимый стол без ботов", () => {
  for (const { id } of scenarios) {
    const l = createLab(id);
    assert.equal(l.scenario, id);
    assert.equal(l.you, l.g.players[0].id);
    assert.ok(l.g.players.every((p) => !p.bot));
  }
  const a = createLab("free"),
    b = createLab("free");
  a.dice = [5, 6];
  playLab(a, "roll");
  assert.deepEqual(a.g.dice, [5, 6]);
  assert.equal(b.g.players[0].position, 0);
});
test("Аренда, нехватка денег, оплата и отмена возвращают счёт и балансы", () => {
  const l = createLab("debt");
  playLab(l, "roll");
  const bill = l.g.debt.id;
  assert.equal(l.g.debt.amount, 25);
  assert.throws(() => playLab(l, "payDebt", { bill }));
  assert.equal(l.steps.length, 1);
  playLab(l, "mortgage", { index: 1 });
  playLab(l, "payDebt", { bill });
  assert.equal(l.g.players[0].balance, 15);
  assert.match(l.last, /−25.*\+25/);
  undoLab(l);
  assert.equal(l.g.debt.id, bill);
  assert.equal(l.g.players[0].balance, 40);
  undoLab(l);
  undoLab(l);
  assert.equal(l.g.players[0].position, 0);
  assert.equal(l.g.phase, "roll");
});
test("Аукцион передаёт управление, выплачивает комиссию и допускает откат", () => {
  const l = createLab("auction");
  const [a, b, c] = l.g.players;
  playLab(l, "pass");
  const auction = l.g.auction.id;
  assert.equal(l.you, b.id);
  playLab(l, "bid", { auction, amount: 90 });
  assert.equal(l.you, c.id);
  playLab(l, "auctionPass", { auction });
  assert.equal(l.you, a.id);
  playLab(l, "auctionPass", { auction });
  assert.equal(l.g.owned[5], b.id);
  assert.equal(a.balance, 1509);
  undoLab(l);
  assert.equal(l.g.auction.id, auction);
  assert.equal(l.you, a.id);
});
test("Один бросок в дебаге приводит другого игрока на выбранный след со звуком и скидкой в чеке", () => {
  for (const [kind, amount, percent] of [["puddle", 198, 1], ["pile", 194, 3]]) {
    const lab = createLab("mess", kind);
    const [guest, owner, author] = lab.g.players;
    assert.equal(lab.you, guest.id);
    const [mark] = lab.g.cleaningBills;
    assert.equal(mark.debtor, author.id);
    assert.equal(mark.cleanup, kind);
    for (let repeat = 0; repeat < 2; repeat++) {
      playLab(lab, "roll");
      const bill = lab.g.debt;
      assert.equal(lab.g.players[lab.g.turn].position, mark.tile);
      assert.equal(bill.creditor, owner.id);
      assert.equal(bill.debtor, guest.id);
      assert.deepEqual(bill.discount, { base: 200, kinds: [kind], percent, amount });
      assert.equal(bill.amount, amount);
      assert.equal(lab.g.rolls.at(-1).messBill, bill.id);
      playLab(lab, "payDebt", { bill: bill.id });
      assert.equal(lab.g.transactions.at(-1).amount, amount);
      undoLab(lab);
      undoLab(lab);
    }
  }
});
test("Отклонённый обмен можно повторить за другого участника", () => {
  const l = createLab("trade");
  const [a, b] = l.g.players;
  const terms = {
    to: b.id,
    give: { cash: 0, tiles: [5] },
    take: { cash: 0, tiles: [3] },
  };
  playLab(l, "offer", terms);
  assert.equal(l.you, b.id);
  playLab(l, "declineOffer", { offerId: l.g.trades[0].id });
  assert.equal(l.g.trades[0].status, "declined");
  assert.equal(l.you, a.id);
  playLab(l, "offer", terms);
  assert.equal(l.you, b.id);
  playLab(l, "acceptOffer", { offerId: l.g.trades[0].id });
  assert.equal(l.g.owned[5], b.id);
});
test("Отель, срок залога и подбор владений для карточки", () => {
  const h = createLab("hotel");
  playLab(h, "build", { index: 1 });
  assert.equal(h.g.levels[1], 5);
  playLab(h, "sellBuilding", { index: 1, expectedLevel: 5 });
  assert.equal(h.g.levels[1], 4);
  const l = createLab("mortgage");
  playLab(l, "roll");
  playLab(l, "end");
  assert.ok(!l.g.owned[5]);
  undoLab(l);
  undoLab(l);
  playLab(l, "redeem", { index: 5 });
  assert.ok(l.g.owned[5]);
  assert.ok(!l.g.mortgaged[5]);
  const r = createLab("roster");
  assert.deepEqual(
    propertyGroups(r.g, r.you).map((x) => [x.tiles.length, x.monopoly]),
    [
      [2, true],
      [3, true],
    ],
  );
});
test("Арест, выкуп, два вида стартового бонуса и карта шанса", () => {
  const a = createLab("arrest");
  playLab(a, "roll");
  assert.ok(a.g.players[0].jail);
  const b = createLab("bail");
  playLab(b, "bail");
  assert.equal(b.g.players[0].balance, 1450);
  for (const [id, bonus] of [
    ["pass", 200],
    ["start", 400],
    ["card", 400],
  ]) {
    const l = createLab(id);
    playLab(l, "roll");
    assert.equal(l.g.players[0].balance, 1500 + bonus);
  }
});
test("Удар, компенсация и финал партии воспроизводятся обычными действиями", () => {
  const l = createLab("slam"),
    [a, b, c] = l.g.players;
  const before = [a, b, c].map((p) => p.balance);
  playLab(l, "shakeTable", { ticket: shakeTicket(l.g, a) });
  playLab(l, "collectTable", { shake: l.g.scattered.id });
  assert.deepEqual(
    l.g.players.map((p, i) => p.balance - before[i]),
    [-2, 1, 1],
  );
  const f = createLab("final");
  playLab(f, "roll");
  playLab(f, "declareBankruptcy", { bill: f.g.debt.id });
  assert.equal(f.g.phase, "won");
  assert.equal(f.g.graphHistory.at(-1).label, "Финиш");
  undoLab(f);
  assert.equal(f.g.phase, "payment");
});
