import test from "node:test";
import assert from "node:assert/strict";
import { newMatch, act, viewFor, stepBots } from "../games/mafia/public/mafia-game.mjs";
import { MafiaRooms } from "../games/mafia/server/mafia-rooms.mjs";

function makeSeats(n = 5) {
  return Array.from({ length: n }, (_, i) => ({
    id: "p" + i,
    name: "Игрок " + i,
    bot: i > 0,
    avatar: i,
  }));
}

test("Красотка блокирует ночной выстрел единственного Дона, и все выживают", () => {
  const g = newMatch(makeSeats(4), { beauty: true }, 1000, () => 0.1);
  // Явно задаём роли для детерминированной проверки
  g.players[0].role = "don";
  g.players[1].role = "beauty";
  g.players[2].role = "doctor";
  g.players[3].role = "sheriff";

  act(g, "p0", "ready", {}, 1500);
  assert.equal(g.phase, "night");

  // Дон стреляет в Доктора, но Красотка очаровывает Дона!
  act(g, "p0", "night", { targetId: "p2" }, 2000);
  act(g, "p1", "night", { targetId: "p0" }, 2100);
  act(g, "p2", "night", { targetId: "p3" }, 2200);
  act(g, "p3", "night", { targetId: "p0" }, 2300);

  assert.equal(g.phase, "dawn");
  assert.equal(g.lastDawn.killed.length, 0);
  assert.equal(g.lastDawn.blockedMafia, true);
  assert.equal(g.sheriffChecks.p0.isMafia, true);
  assert.ok(g.players.every((p) => p.alive));
});

test("Доктор спасает жертву, а viewFor скрывает чужие роли от мирных", () => {
  const g = newMatch(makeSeats(5), { beauty: true }, 1000);
  g.players[0].role = "citizen";
  g.players[1].role = "don";
  g.players[2].role = "doctor";
  g.players[3].role = "sheriff";
  g.players[4].role = "beauty";

  const citizenView = viewFor(g, "p0");
  assert.equal(citizenView.players.find((p) => p.id === "p1").role, null);
  assert.equal(citizenView.players.find((p) => p.id === "p0").role, "citizen");

  act(g, "p0", "ready", {}, 1500);
  act(g, "p1", "night", { targetId: "p0" }, 2000);
  act(g, "p2", "night", { targetId: "p0" }, 2100);
  act(g, "p3", "night", { targetId: "p1" }, 2200);
  act(g, "p4", "night", { targetId: "p3" }, 2300); // блокирует Комиссара

  assert.equal(g.lastDawn.killed.length, 0);
  assert.equal(g.lastDawn.saved, true);
  assert.equal(g.sheriffChecks.p1, undefined);
});

test("Онлайн-комната MafiaRooms: создание, добавление ботов, старт и боты доигрывают цикл", () => {
  const rooms = new MafiaRooms();
  const created = rooms.handle({
    method: "POST",
    body: { action: "create", name: "Хост", avatar: 0 },
  });
  assert.equal(created.status, 201);
  const { room: code, key } = created.body;

  for (let i = 0; i < 4; i++) {
    const res = rooms.handle({ method: "POST", code, key, body: { action: "addBot" } });
    assert.equal(res.status, 200);
  }
  const started = rooms.handle({ method: "POST", code, key, body: { action: "start" } });
  assert.equal(started.status, 200);
  assert.equal(started.body.game.players.length, 5);

  // Проверяем, что stepBots корректно прогоняет фазы по таймерам без ошибок
  const internal = rooms.rooms.get(code).game;
  let t = Date.now() + 10_000;
  for (let i = 0; i < 15 && internal.phase !== "over"; i++) {
    stepBots(internal, t);
    t += 60_000;
  }
  assert.ok(["dawn", "day", "vote", "verdict", "night", "over"].includes(internal.phase));
});
