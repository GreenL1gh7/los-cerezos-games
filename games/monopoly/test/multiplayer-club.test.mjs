import test from "node:test";
import assert from "node:assert/strict";
import { localStore } from "../lib/local-store.mjs";
import { accountRequest } from "../lib/accounts.mjs";
import { roomRequest } from "../lib/room-service.mjs";
import { createLab } from "../public/mechanics-lab.mjs";

function setup(t) {
  const store = localStore(":memory:");
  t.after(() => store.close());
  const client = (guest = crypto.randomUUID()) => {
    let cookie = "";
    async function send(path, body, handler, options = {}) {
      const headers = {
        "Content-Type": "application/json",
        Origin: "https://club.test",
        Cookie: cookie,
        ...(guest ? { Authorization: "Bearer " + guest } : {}),
        ...options.headers,
      };
      const res = await handler(
        new Request("https://club.test" + path, {
          method: body ? "POST" : "GET",
          headers,
          body: body ? JSON.stringify(body) : undefined,
        }),
        store,
      );
      const set = res.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0];
      return { status: res.status, data: await res.json(), set };
    }
    return {
      acct: (body, query = "", options) =>
        send("/api/account" + query, body, accountRequest, options),
      room: (code, action, values = {}, options) =>
        send(
          "/api/table?room=" + code,
          action ? { action, ...values } : null,
          roomRequest,
          options,
        ),
      view: (code, view) =>
        send("/api/table?room=" + code + "&view=" + view, null, roomRequest),
    };
  };
  return { store, client };
}
const register = (c, login) =>
  c.acct({ action: "register", login, password: "я" });
const options = { title: "Пятничный стол", capacity: 3, visibility: "open" };
test("Два клиента одновременно завершают сыгранный ход только один раз, включая дубль", async (t) => {
  const { client, store } = setup(t);
  t.mock.timers.enable({ apis: ["Date"], now: 1000000 });
  const a = "a".repeat(48), b = "b".repeat(48);
  for (const again of [false, true]) {
    const code = again ? "EXTRADIE" : "NEXTSEAT";
    const { g, you } = createLab("roster");
    g.phase = "end";
    g.again = again;
    g.builtGroups = [0];
    const keys = { [a]: you, [b]: g.players[1].id };
    assert.ok(await store.insert(code, JSON.stringify({ game: g, keys })));
    assert.equal((await client(b).room(code)).data.game.phase, "end");
    t.mock.timers.tick(901);
    const replies = await Promise.all([client(b).room(code), client(a).room(code)]);
    for (const { data } of replies) {
      assert.equal(data.revision, 2);
      assert.equal(data.game.phase, "roll");
      assert.equal(data.game.turn, again ? 0 : 1);
      assert.deepEqual(data.game.builtGroups, []);
    }
    assert.equal((await client(a).room(code, "end", { revision: 1 })).status, 409);
  }
});
test("Логин, сессии, приватная история и независимый вход с другого устройства", async (t) => {
  const { store, client } = setup(t),
    a = client(),
    b = client(),
    mobile = client(null);
  const created = await register(a, "Алиса");
  assert.equal(created.status, 201);
  assert.match(created.set, /HttpOnly/);
  assert.match(created.set, /Secure/);
  assert.equal((await register(b, "алиСа")).status, 409);
  assert.equal(
    (await mobile.acct({ action: "login", login: "АЛИСА", password: "другой" }))
      .status,
    401,
  );
  assert.equal((await mobile.acct(null, "?view=games")).status, 401);
  await register(b, "Макс");
  const made = await a.room("", "create", { name: "Алиса", lobby: options });
  assert.equal(made.status, 201);
  const { code, you: alice } = made.data;
  assert.ok(!JSON.stringify(made.data).includes("seatKey"));
  assert.equal((await b.acct(null, "?view=lobbies")).data.rooms[0].code, code);
  const joined = await b.room(code, "join", { name: "Макс" });
  assert.equal(joined.status, 200);
  assert.equal(
    (await a.room(code, "start", { revision: joined.data.revision })).status,
    400,
  );
  const ready = await b.room(code, "ready", {
    ready: true,
    revision: joined.data.revision,
  });
  assert.equal(ready.status, 200);
  assert.equal(
    (await b.room(code, "start", { revision: ready.data.revision })).status,
    400,
  );
  const started = await a.room(code, "start", {
    revision: ready.data.revision,
  });
  assert.equal(started.status, 200);
  assert.equal(
    (await client().room(code, "join", { name: "Поздний" })).status,
    400,
  );
  assert.deepEqual((await b.acct(null, "?view=lobbies")).data.rooms, []);
  assert.equal(
    (await mobile.acct({ action: "login", login: "алиса", password: "я" }))
      .status,
    200,
  );
  assert.equal((await mobile.room(code)).data.you, alice);
  assert.equal(
    (await mobile.acct(null, "?view=games")).data.games[0].status,
    "Идёт игра",
  );
  const chat = await mobile.room(code, "chat", { message: "Твой ход" });
  assert.equal((await b.room(code)).data.game.chats.at(-1).text, "Твой ход");
  assert.equal(
    (await mobile.room(code, "roll", { revision: started.data.revision }))
      .status,
    409,
  );
  const left = await b.room(code, "leave", { revision: chat.data.revision });
  assert.equal(left.data.game.phase, "won");
  assert.equal(
    (await mobile.acct(null, "?view=games")).data.games[0].status,
    "Победа",
  );
  const archive = (await b.acct(null, "?view=games")).data;
  assert.deepEqual(
    [archive.totals.games, archive.totals.finished, archive.totals.wins],
    [1, 1, 0],
  );
  assert.equal(archive.games[0].status, "Поражение");
  assert.ok((await b.room(code)).data.game.results);
  const outsider = client();
  await register(outsider, "Прохожий");
  assert.equal((await outsider.acct(null, "?view=games")).data.games.length, 0);
  assert.equal((await outsider.room(code)).data.game, undefined);
  assert.equal(
    (await outsider.room(code, "chat", { message: "!" })).status,
    403,
  );
  assert.equal(
    (
      await mobile.acct({ action: "logout" }, "", {
        headers: { Origin: "https://elsewhere.test" },
      })
    ).status,
    403,
  );
  await mobile.acct({ action: "logout" });
  assert.equal((await mobile.room(code)).data.game, undefined);
  assert.equal((await a.room(code)).data.you, alice);
  const record = store.one("SELECT * FROM accounts WHERE handle=?", ["алиса"]);
  assert.equal(record.verifier.length, 64);
  assert.equal(record.salt.length, 32);
  assert.notEqual(record.verifier, "я");
});
test("Приватное лобби, заполнение, готовность, передача ведущего и закрытие последним участником", async (t) => {
  const { client } = setup(t),
    a = client(),
    b = client(),
    c = client();
  await register(a, "Хозяин");
  const { code } = (
    await a.room("", "create", {
      name: "Хозяин",
      lobby: { ...options, visibility: "invite", capacity: 2 },
    })
  ).data;
  assert.equal((await b.acct(null, "?view=lobbies")).data.rooms.length, 0);
  const j = await b.room(code, "join", { name: "Гость" });
  assert.equal(j.status, 200);
  assert.equal((await c.room(code, "join", { name: "Третий" })).status, 400);
  const left = await a.room(code, "leave", { revision: j.data.revision });
  assert.equal(left.data.game.host, j.data.you);
  assert.equal((await a.acct(null, "?view=games")).data.games.length, 0);
  const end = await b.room(code, "leave", { revision: left.data.revision });
  assert.equal(end.data.game.lobby.closed, true);
  assert.equal((await c.room(code, "join", { name: "Поздно" })).status, 400);
});
test("Привязка старой гостевой комнаты подтверждается её ключом, повтор сохраняет одно место", async (t) => {
  const { client } = setup(t),
    g = client(),
    wrong = client(),
    fresh = client(null);
  const { code, you } = (await g.room("", "create", { name: "Гость" })).data;
  await register(wrong, "Чужой");
  assert.equal((await wrong.room(code, "claim")).status, 403);
  await register(g, "Гость с логином");
  assert.equal((await g.room(code, "claim")).data.claimed, true);
  assert.equal((await g.room(code, "claim")).status, 200);
  assert.equal((await g.acct(null, "?view=games")).data.totals.games, 1);
  await fresh.acct({
    action: "login",
    login: "Гость с логином",
    password: "я",
  });
  assert.equal((await fresh.room(code)).data.you, you);
  await g.acct({ action: "logout" });
  assert.equal((await g.room(code)).data.game, undefined);
});
test("Комната синхронизирует строительство, залог, аукцион, обмен, аренду и фигурки после переподключения", async (t) => {
  const { client, store } = setup(t);
  const a = client("a".repeat(48)),
    b = client("b".repeat(48)),
    c = client("c".repeat(48));
  let g, rev, code;
  const seed = async (id) => {
    g = createLab(id).g;
    rev = 1;
    code = crypto.randomUUID().slice(0, 8).toUpperCase();
    const keys = Object.fromEntries(
      g.players.map((p, i) => ["abc"[i].repeat(48), p.id]),
    );
    await store.insert(code, JSON.stringify({ game: g, keys }));
  };
  const act = async (who, op, extra = {}) => {
    const res = await who.room(code, op, { revision: rev, ...extra });
    assert.equal(res.status, 200, JSON.stringify(res.data.error));
    rev = res.data.revision;
    g = res.data.game;
    const seen = await c.room(code);
    assert.equal(seen.data.revision, rev);
    assert.deepEqual(seen.data.game, g);
  };
  await seed("hotel");
  await act(a, "build", { index: 1 });
  assert.equal(g.levels[1], 5);
  await act(a, "sellBuilding", { index: 1, expectedLevel: 5 });
  await seed("mortgage");
  await act(a, "redeem", { index: 5 });
  assert.ok(!g.mortgaged[5]);
  await act(a, "mortgage", { index: 5 });
  await seed("auction");
  await act(a, "pass");
  let lot = g.auction.id;
  const bySeat = (pid) => [a, b, c][g.players.findIndex((p) => p.id === pid)];
  const bidder = g.auction.bidder;
  await act(bySeat(bidder), "bid", { auction: lot, amount: 100 });
  while (g.auction)
    await act(bySeat(g.auction.bidder), "auctionPass", { auction: lot });
  assert.equal(g.owned[5], bidder);
  await seed("trade");
  const peer = g.players[1].id;
  await act(a, "offer", {
    to: peer,
    give: { cash: 10, tiles: [5] },
    take: { cash: 0, tiles: [3] },
  });
  const trade = g.trades[0];
  await act(b, "acceptOffer", { offerId: trade.id });
  assert.equal(g.owned[5], peer);
  await seed("visit");
  const raw = JSON.parse((await store.read(code)).data);
  raw.game.phase = "roll";
  let face = 0;
  const { act: engine } = await import("../public/game.mjs");
  engine(raw.game, raw.game.players[0].id, "roll", {}, () =>
    face++ ? 0.2 : 0.05,
  );
  await store.update(code, rev, JSON.stringify(raw));
  rev++;
  g = (await a.room(code)).data.game;
  await act(a, "payDebt", { bill: g.debt.id });
  const args = {
    tile: 3,
    host: g.owned[3],
    visit: (g.turnSerial || 0) + ":" + g.lastRoll,
  };
  await act(a, "leaveSlippers", args);
  await act(a, "prank", { ...args, kind: "puddle" });
  await act(a, "end");
  assert.equal(g.cleaningBills.length, 1);
  assert.equal(g.slippers.length, 1);
  assert.equal((await b.view(code, "history")).status, 200);
});

test("Повтор запроса создания с одного устройства возвращает то же лобби", async (t) => {
  const { client } = setup(t),
    a = client();
  await register(a, "Ведущая");
  const input = { name: "Ведущая", lobby: options, creation: "f".repeat(48) };
  const first = await a.room("", "create", input);
  await a.room(first.data.code, "chat", { message: "Привет, стол!" });
  const retry = await a.room("", "create", input);
  assert.equal(retry.data.code, first.data.code);
  assert.equal(retry.data.you, first.data.you);
  assert.equal((await a.acct(null, "?view=games")).data.totals.games, 1);
});
