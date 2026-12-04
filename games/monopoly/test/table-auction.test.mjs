import test from "node:test";
import assert from "node:assert/strict";
import {
  act,
  player,
  newGame,
  botMove,
  estateActions,
} from "../public/game.mjs";
import { auctionCard } from "../public/auction-card.mjs";
import { receiptBody } from "../public/money-feedback.mjs";
import { escapeHtml, mentionedText } from "../public/player-identity.mjs";
import { roomRequest } from "../lib/room-service.mjs";

function setup() {
  const ps = ["Аня", "Борис", "Лена"].map((n, i) => player(n, i));
  const g = newGame(ps, true);
  g.phase = "buy";
  ps[0].position = 1;
  return [g, ...ps];
}
const move = (g, p, op, amount) =>
  act(g, p.id, op, { auction: g.auction.id, amount });

test("Аукцион, круг ставок и комиссия после продажи", () => {
  const [g, a, b, c] = setup();
  act(g, a.id, "pass");
  assert.equal(g.auction.bidder, b.id);
  assert.throws(() => move(g, c, "bid", 30));
  assert.throws(() => move(g, b, "bid", 9));
  assert.throws(() => move(g, b, "bid", 2000));
  assert.match(auctionCard(g, b.id), /id="auctionForm"/);
  assert.doesNotMatch(auctionCard(g, c.id), /id="auctionForm"/);
  move(g, b, "bid", 60);
  move(g, c, "bid", 90);
  assert.equal(b.balance, 1500);
  assert.throws(() => move(g, a, "bid", 90));
  move(g, a, "auctionPass");
  move(g, b, "auctionPass");
  assert.equal(g.phase, "end");
  assert.equal(g.owned[1], c.id);
  assert.equal(c.balance, 1410);
  assert.equal(a.balance, 1509);
  assert.deepEqual(
    g.transactions.map((e) => e.amount),
    [90, 9],
  );
  assert.equal(g.transactions[1].to, a.id);
  assert.throws(() => act(g, c.id, "bid", { auction: "stale", amount: 100 }));
});
test("Пас всех участников, нехватка денег и выкуп инициатором", () => {
  const [g, a, b, c] = setup();
  act(g, a.id, "pass");
  for (const p of [b, c, a]) move(g, p, "auctionPass");
  assert.equal(g.phase, "end");
  assert.equal(g.owned[1], undefined);
  g.phase = "buy";
  b.balance = 5;
  c.balance = 0;
  act(g, a.id, "pass");
  assert.equal(g.auction.bidder, a.id);
  move(g, a, "bid", 100);
  assert.equal(a.balance, 1410);
  assert.equal(g.owned[1], a.id);
});
test("Таймер покупки открывает торги, выход лидера переоткрывает ставки", () => {
  const [g, a, b, c] = setup();
  g.updated = 0;
  act(g, c.id, "timeout");
  assert.equal(g.phase, "auction");
  move(g, b, "bid", 70);
  assert.deepEqual(estateActions(g, a, 1), []);
  act(g, b.id, "leave");
  assert.equal(g.auction.price, 0);
  assert.equal(g.auction.bidder, c.id);
  g.auction.since = 0;
  move(g, a, "auctionTimeout");
  move(g, a, "bid", 30);
  assert.equal(g.owned[1], a.id);
});
test("Боты торгуются вне основного хода, выход инициатора возвращает ход живому игроку", () => {
  const [g, a, b, c] = setup();
  b.bot = true;
  c.bot = true;
  act(g, a.id, "pass");
  botMove(g);
  assert.equal(g.auction.leader, b.id);
  act(g, a.id, "leave");
  for (let i = 0; g.auction && i < 50; i++) botMove(g);
  assert.ok(g.owned[1]);
  assert.equal(g.phase, "roll");
  assert.notEqual(g.players[g.turn].id, a.id);
  assert.equal(
    g.transactions.filter((x) => x.reason.includes("Комиссия")).length,
    0,
  );
});
test("Онлайн-клиенты видят один итог торгов, повторный запрос не списывает деньги", async () => {
  let row;
  const store = {
    insert: (_c, data) => {
      row = { data, revision: 1 };
      return true;
    },
    read: () => row,
    update: (_c, v, data) => {
      if (row.revision !== v) return false;
      row = { revision: v + 1, data };
      return true;
    },
  };
  const [t, u] = ["a".repeat(32), "b".repeat(32)];
  let code = "";
  async function api(token, body) {
    const res = await roomRequest(
      new Request("https://table.test/api/table?room=" + code, {
        method: body ? "POST" : "GET",
        headers: { Authorization: "Bearer " + token },
        body: body
          ? JSON.stringify({ revision: row?.revision, ...body })
          : undefined,
      }),
      store,
    );
    return [res.status, await res.json()];
  }
  const [, host] = await api(t, { action: "create", name: "Аня" });
  code = host.code;
  const [, guest] = await api(u, { action: "join", name: "Борис" });
  await api(t, { action: "start" });
  const data = JSON.parse(row.data);
  data.game.phase = "buy";
  data.game.players[0].position = 5;
  row.data = JSON.stringify(data);
  const [, opened] = await api(t, { action: "pass" });
  const auction = opened.game.auction.id;
  const revision = opened.revision;
  assert.equal((await api(u, { action: "bid", amount: 250, auction }))[0], 200);
  assert.equal(
    (await api(u, { action: "bid", amount: 250, auction, revision }))[0],
    409,
  );
  await api(t, { action: "auctionPass", auction });
  const [, one] = await api(t);
  const [, two] = await api(u);
  assert.deepEqual(one.game, two.game);
  assert.equal(one.game.owned[5], guest.you);
  assert.equal(one.game.players[0].balance, 1525);
  assert.equal(one.game.players[1].balance, 1250);
});
test("Одинаковые имена сохраняют свои фигурки, HTML в имени отображается текстом", () => {
  const [g, a, b] = setup();
  a.name = b.name = "<Аня>";
  b.token = 4;
  b.color = 2;
  act(g, a.id, "pass");
  move(g, b, "bid", 60);
  const html = mentionedText(g.log[0], g.players);
  assert.match(html, /4-2.webp/);
  assert.match(html, /&lt;Аня&gt;/);
  assert.doesNotMatch(html, /<Аня>/);
  const receipt = receiptBody(
    {
      seq: 1,
      reason: "Аренда",
      payer: a.name,
      payee: b.name,
      from: a.id,
      to: b.id,
      amount: 40,
    },
    g.players,
    "Оплачено",
    escapeHtml,
  );
  assert.match(receipt, /0.webp/);
  assert.match(receipt, /4-2.webp/);
  assert.match(receipt, /№ 0001/);
});
