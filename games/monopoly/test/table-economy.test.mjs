import test from "node:test";
import assert from "node:assert/strict";
import {
  act,
  addPlayer,
  colorOf,
  tokenOf,
  tokenNames,
  hues,
  chooseAppearance,
  appearanceTaken,
  portraitPath,
  botMove,
  newGame,
  player,
  board,
  rent,
  estateActions,
  jailRemaining,
  liquidationValue,
  redemptionValue,
  turnEndsAt,
  advanceFinishedTurn,
} from "../public/game.mjs";
import { roomRequest } from "../lib/room-service.mjs";
import { streetPhotos } from "../public/street-photos.mjs";
import { readFile } from "node:fs/promises";

function game() {
  const a = player("Анна", 0),
    b = player("Борис", 1),
    c = player("Вера", 2);
  return { a, b, c, g: newGame([a, b, c], true) };
}
test("Строить и предлагать новый обмен можно до броска, обязательный счёт задерживает передачу хода", () => {
  const { g, a, b } = game();
  g.owned = { 1: a.id, 3: a.id, 5: b.id };
  for (const phase of ["buy", "payment", "end"]) {
    g.phase = phase;
    assert.ok(!estateActions(g, a, 1).includes("build"));
    assert.throws(() => act(g, a.id, "build", { index: 1 }));
    assert.throws(() => act(g, a.id, "offer", { to: b.id, give: { cash: 0, tiles: [1] }, take: { cash: 0, tiles: [5] } }));
    if (phase !== "end") assert.equal(turnEndsAt(g), null);
  }
  a.position = 5;
  assert.equal(turnEndsAt(g), g.updated + 16000);
  assert.equal(advanceFinishedTurn(g, g.updated + 1000), false);
  assert.equal(advanceFinishedTurn(g, g.updated + 16000), true);
  assert.equal(g.players[g.turn], b);
});
function rentBill(g, a, b) {
  g.owned[3] = b.id;
  a.position = 1;
  act(g, a.id, "roll", {}, () => 0);
  assert.equal(g.phase, "payment");
  return g.debt.id;
}
const side = (cash, ...tiles) => ({ cash, tiles });
test("Аренда выставляется один раз, платит должник, квитанция сохраняется", () => {
  const { g, a, b } = game(),
    before = a.balance,
    bill = rentBill(g, a, b);
  assert.equal(g.debt.amount, 4);
  assert.equal(a.balance, before);
  assert.equal(b.balance, 1500);
  assert.throws(() => act(g, b.id, "payDebt", { bill }));
  assert.throws(() => act(g, a.id, "end"));
  assert.throws(() => act(g, a.id, "payDebt", { bill: "старый" }));
  act(g, a.id, "payDebt", { bill });
  assert.equal(a.balance, 1496);
  assert.equal(b.balance, 1504);
  assert.equal(g.lastPayment.roll, g.lastRoll);
  assert.match(g.log[0].text, /Анна.*Борис.*4/);
  assert.throws(() => act(g, a.id, "payDebt", { bill }));
});
test("При нехватке средств доступен залог, затем оплата и выкуп", () => {
  const { g, a, b } = game();
  a.balance = 0;
  g.owned[5] = a.id;
  const bill = rentBill(g, a, b);
  assert.throws(() => act(g, a.id, "payDebt", { bill }));
  assert.throws(() => act(g, a.id, "declareBankruptcy", { bill }));
  act(g, a.id, "mortgage", { index: 5 });
  assert.equal(a.balance, 100);
  assert.equal(rent(g, 5), 0);
  assert.throws(() => act(g, a.id, "mortgage", { index: 5 }));
  act(g, a.id, "payDebt", { bill });
  assert.equal(a.balance, 96);
  assert.throws(() => act(g, a.id, "redeem", { index: 5 }));
  a.balance = 110;
  act(g, a.id, "redeem", { index: 5 });
  assert.equal(a.balance, 0);
  assert.equal(rent(g, 5), 25);
  assert.equal(redemptionValue(15), 110);
});
test("Дома и отель строятся и продаются равномерно, залог доступен после продажи", () => {
  const { g, a } = game();
  g.owned[1] = g.owned[3] = a.id;
  a.balance = 2000;
  act(g, a.id, "build", { index: 1 });
  assert.throws(() => act(g, a.id, "build", { index: 1 }));
  assert.throws(() => act(g, a.id, "mortgage", { index: 3 }));
  for (const index of [3, 1, 3, 1, 3, 1, 3, 1, 3]) {
    do {
      g.phase = "end";
      act(g, g.players[g.turn].id, "end");
    } while (g.players[g.turn] !== a);
    act(g, a.id, "build", { index });
  }
  assert.equal(rent(g, 3), 200);
  assert.equal(a.balance, 1500);
  act(g, a.id, "sellBuilding", { index: 1 });
  assert.equal(g.levels[1], 4);
  assert.equal(a.balance, 1525);
  assert.throws(() => act(g, a.id, "sellBuilding", { index: 1 }));
  act(g, a.id, "sellBuilding", { index: 3 });
  for (let l = 4; l > 0; l--)
    for (const index of [1, 3]) act(g, a.id, "sellBuilding", { index });
  act(g, a.id, "mortgage", { index: 3 });
  assert.throws(() => act(g, a.id, "build", { index: 1 }));
});
test("За один ход можно повысить по одному уровню в разных монополиях", () => {
  const { g, a } = game();
  for (const i of [1, 3, 6, 8, 9]) g.owned[i] = a.id;
  g.levels = { 1: 4, 3: 4 };
  act(g, a.id, "build", { index: 1 });
  assert.equal(g.levels[1], 5);
  const afterHotel = a.balance;
  assert.throws(() => act(g, a.id, "build", { index: 3 }), /следующий ход/);
  assert.equal(a.balance, afterHotel);
  act(g, a.id, "build", { index: 6 });
  assert.equal(a.balance, afterHotel - 50);
  act(g, a.id, "sellBuilding", { index: 1 });
  for (const i of [1, 3, 8, 9])
    assert.ok(!estateActions(g, a, i).includes("build"));
  const saved = JSON.parse(JSON.stringify(g));
  delete saved.builtGroups;
  for (const i of [3, 8]) assert.throws(() => act(saved, a.id, "build", { index: i }), /следующий ход/);
  do {
    g.phase = "end";
    act(g, g.players[g.turn].id, "end");
  } while (g.players[g.turn] !== a);
  assert.ok(estateActions(g, a, 3).includes("build"));
  assert.ok(estateActions(g, a, 8).includes("build"));
});
test("Каждый дополнительный бросок за дубль обновляет стройку один раз в каждой группе", () => {
  const { g, a } = game();
  for (const i of [1, 3, 6, 8, 9]) g.owned[i] = a.id;
  g.levels = { 1: 4, 3: 4 };
  a.position = 18;
  act(g, a.id, "build", { index: 1 });
  act(g, a.id, "build", { index: 6 });
  act(g, a.id, "roll", {}, () => 0); // 1 + 1, free parking
  assert.equal(g.again, true);
  assert.throws(() => act(g, a.id, "build", { index: 3 }), /следующий ход/);
  act(g, a.id, "end");
  const serial = g.turnSerial;
  assert.equal(g.players[g.turn], a);
  assert.throws(() => act(g, a.id, "end"));
  delete g.builtGroups; // old save, rebuild allowances from the full journal
  act(g, a.id, "build", { index: 3 });
  assert.equal(g.levels[3], 5);
  act(g, a.id, "build", { index: 8 });
  assert.throws(() => act(g, a.id, "build", { index: 9 }), /следующий ход/);
  act(g, a.id, "roll", {}, () => 0);
  act(g, a.id, "end");
  assert.equal(g.turnSerial, serial);
  act(g, a.id, "build", { index: 9 });
  act(g, a.id, "roll", {}, () => 0);
  assert.equal(a.jail, 1);
  assert.equal(g.again, false);
  assert.deepEqual(g.builtGroups, [1]);
});
test("Дубль для выхода из тюрьмы не даёт дополнительной постройки", () => {
  const { g, a } = game();
  g.owned[1] = g.owned[3] = g.owned[12] = a.id;
  g.builtGroups = [0];
  a.jail = 1;
  a.position = 10;
  act(g, a.id, "roll", {}, () => 0);
  assert.equal(a.jail, 0);
  assert.equal(g.again, false);
  assert.throws(() => act(g, a.id, "build", { index: 1 }), /следующий ход/);
});
test("Банкротство и таймер правильно распоряжаются деньгами и участками", () => {
  const { g, a, b, c } = game();
  a.balance = 1;
  g.owned[5] = a.id;
  g.mortgaged[5] = true;
  const bill = rentBill(g, a, b);
  assert.equal(liquidationValue(g, a), 1);
  act(g, a.id, "declareBankruptcy", { bill });
  assert.equal(b.balance, 1501);
  assert.equal(g.owned[5], b.id);
  assert.equal(g.mortgaged[5], true);
  assert.equal(a.out, true);
  assert.equal(g.players[g.turn], b);
  const s = game();
  s.g.owned[5] = s.a.id;
  s.a.balance = 0;
  rentBill(s.g, s.a, s.b);
  s.g.updated = 0;
  act(s.g, s.c.id, "timeout");
  assert.equal(s.g.debt, null);
  assert.equal(s.b.balance, 1504);
  assert.equal(s.a.balance, 96);
  assert.equal(s.g.players[s.g.turn], s.b);
});
test("Бот сам погашает счёт, на заложенной клетке аренда нулевая", () => {
  const { g, a, b } = game();
  a.bot = true;
  a.balance = 1;
  g.owned[5] = a.id;
  rentBill(g, a, b);
  botMove(g);
  botMove(g);
  assert.equal(g.debt, null);
  assert.equal(a.balance, 97);
  const s = game();
  s.g.owned[3] = s.b.id;
  s.g.mortgaged[3] = true;
  s.a.position = 1;
  act(s.g, s.a.id, "roll", {}, () => 0);
  assert.equal(s.g.phase, "end");
  assert.equal(s.b.balance, 1500);
});
test("Обмен списывает обе стороны одновременно, отмена, отказ и повтор безопасны", () => {
  const { g, a, b, c } = game();
  g.owned = { 1: a.id, 5: a.id, 21: b.id };
  const offer = { to: b.id, give: side(25, 1, 5), take: side(35, 21) };
  act(g, a.id, "offer", offer);
  const id = g.trades[0].id;
  assert.equal(g.owned[21], b.id);
  assert.throws(() => act(g, c.id, "acceptOffer", { offerId: id }));
  act(g, b.id, "acceptOffer", { offerId: id });
  assert.equal(a.balance, 1510);
  assert.equal(b.balance, 1490);
  assert.deepEqual(g.owned, { 1: b.id, 5: b.id, 21: a.id });
  assert.throws(() => act(g, b.id, "acceptOffer", { offerId: id }));
  const back = { to: a.id, give: side(0, 1), take: side(10) };
  act(g, b.id, "offer", back);
  assert.throws(() => act(g, b.id, "withdrawOffer", { offerId: g.trades[0].id }));
  act(g, a.id, "declineOffer", { offerId: g.trades[0].id });
  assert.equal(g.owned[1], b.id);
  assert.throws(() => act(g, b.id, "offer", { ...back, give: side(-1, 1) }));
  assert.throws(() => act(g, b.id, "offer", { ...back, give: side(0, 1, 1) }));
});
test("На паузе нельзя заложить предложенную улицу. Бот отвечает за себя", () => {
  const { g, a, b } = game();
  g.owned[1] = a.id;
  g.owned[5] = b.id;
  act(g, a.id, "offer", { to: b.id, give: side(0, 1), take: side(10) });
  assert.throws(() => act(g, a.id, "mortgage", { index: 1 }));
  act(g, b.id, "declineOffer", { offerId: g.trades[0].id });
  b.bot = true;
  act(g, a.id, "offer", { to: b.id, give: side(100), take: side(0, 5) });
  botMove(g);
  assert.equal(g.trades[0].status, "declined");
  act(g, a.id, "offer", { to: b.id, give: side(200), take: side(0, 5) });
  botMove(g);
  assert.equal(g.trades[0].status, "accepted");
});
test("Два клиента комнаты получают один результат, историю и сообщения", async () => {
  let row;
  const store = {
    insert: (_c, data) => ((row = { revision: 1, data }), true),
    read: () => row,
    update: (_c, r, data) => {
      if (row.revision !== r) return false;
      row = { revision: r + 1, data };
      return true;
    },
  };
  const t1 = "a".repeat(32),
    t2 = "b".repeat(32);
  let code = "";
  async function api(token, body, query = "") {
    const req = new Request(
      "https://example.test/api/table?room=" + code + query,
      {
        method: body ? "POST" : "GET",
        headers: { Authorization: "Bearer " + token },
        body: body
          ? JSON.stringify({ revision: row?.revision, ...body })
          : undefined,
      },
    );
    const res = await roomRequest(req, store);
    assert.equal(res.ok, true);
    return res.json();
  }
  const host = await api(t1, { action: "create", name: "Анна" });
  code = host.code;
  const guest = await api(t2, { action: "join", name: "Борис" });
  await api(t1, { action: "start" });
  const state = JSON.parse(row.data);
  state.game.owned[21] = host.you;
  state.game.log.unshift(
    ...Array.from({ length: 125 }, (_, i) => ({
      round: 2,
      icon: "flag",
      text: String(125 - i),
      time: 1000 + i,
    })),
  );
  row.data = JSON.stringify(state);
  const offer = await api(t1, {
    action: "offer",
    to: guest.you,
    give: side(0, 21),
    take: side(75),
  });
  const id = offer.game.trades[0].id;
  await api(t2, { action: "chat", message: "Договорились" });
  const done = await api(t2, {
    action: "acceptOffer",
    offerId: id,
    revision: offer.revision,
  });
  assert.equal(done.game.owned[21], guest.you);
  const again = await api(t1);
  assert.equal(again.game.players[0].balance, 1575);
  assert.equal(again.game.chats.at(-1).text, "Договорились");
  assert.equal(again.game.log.length, 60);
  let count = 60,
    oldest = again.game.logCount - 59;
  while (oldest > 1) {
    const page = await api(t1, null, "&view=history&before=" + oldest);
    assert.equal(page.first, oldest - 1);
    count += page.entries.length;
    oldest = page.first - page.entries.length + 1;
  }
  assert.equal(count, again.game.logCount);
});
test("Для каждой московской улицы есть локальная фотография и лицензия", async () => {
  const streets = board.flatMap((t, i) => (t.kind === "street" ? [i] : []));
  assert.equal(streets.length, 22);
  for (const i of streets) {
    const photo = streetPhotos[i];
    assert.ok(photo.author && photo.license && photo.source);
    const bytes = await readFile(
      new URL("../public" + photo.src.replace(/^\/monopoly/, ""), import.meta.url),
    );
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
  }
});

test("Досрочный выкуп доступен в прежних сохранениях независимо от старого значения jail", () => {
  for (const attempts of [1, 2, 3]) {
    const { g, a, b } = game();
    a.position = 10;
    a.jail = attempts;
    assert.throws(() => act(g, b.id, "bail"));
    assert.equal(jailRemaining(a), 3);
    assert.equal(g.lastRoll, null);
    assert.equal(a.jail, attempts);
    act(g, a.id, "bail");
    assert.equal(a.balance, 1450);
    assert.equal(a.jail, 0);
    assert.equal(g.phase, "roll");
    assert.throws(() => act(g, a.id, "bail"));
    act(g, a.id, "roll", {}, () => 0);
    assert.equal(a.position, 12);
  }
});
test("При нехватке денег на выкуп можно заложить участок и продолжить ход после оплаты", () => {
  const { g, a } = game();
  a.position = 10;
  a.jail = 3;
  a.balance = 20;
  g.owned[5] = a.id;
  act(g, a.id, "bail");
  const bill = g.debt.id;
  assert.equal(g.phase, "payment");
  assert.equal(a.jail, 3);
  assert.throws(() => act(g, a.id, "roll"));
  act(g, a.id, "mortgage", { index: 5 });
  act(g, a.id, "payDebt", { bill });
  assert.equal(a.balance, 70);
  assert.equal(a.jail, 0);
  assert.equal(g.phase, "roll");
  assert.throws(() => act(g, a.id, "payDebt", { bill }));
});
test("Арест помечается для клетки, ордера и трёх дублей; визит и ожидание не вызывают арест", () => {
  for (const [start, doubles, dice, arrest] of [
    [28, 0, [0, 0], true],
    [5, 0, [0, 0, 0.99], true],
    [0, 2, [0, 0], true],
    [8, 0, [0, 0], false],
  ]) {
    const { g, a } = game();
    a.position = start;
    g.doubles = doubles;
    act(g, a.id, "roll", {}, () => dice.shift());
    const roll = g.rolls.at(-1);
    assert.equal(a.position, 10);
    assert.equal(!!roll.arrested, arrest);
    assert.equal(Boolean(a.jail), arrest);
    assert.equal(roll.jailBefore, 0);
  }
  const { g, a } = game();
  a.jail = 2;
  a.position = 10;
  let d = [0, 0.25];
  act(g, a.id, "roll", {}, () => d.shift());
  assert.equal(a.jailFailures, 1);
  assert.equal(a.position, 10);
});
test("Получатель и плательщик видят одну транзакцию, счёт не создаёт списания", () => {
  const { g, a, b } = game();
  const bill = rentBill(g, a, b);
  assert.equal(g.transactions?.length || 0, 0);
  act(g, a.id, "payDebt", { bill });
  const [t] = g.transactions;
  assert.equal(t.amount, 4);
  assert.equal(t.from, a.id);
  assert.equal(t.to, b.id);
  assert.throws(() => act(g, a.id, "payDebt", { bill }));
  assert.equal(g.transactions.length, 1);
});
test("За проход старта и награду показываются две отдельные операции", () => {
  const { g, a } = game();
  a.position = 39;
  const d = [0, 0.25, 0];
  act(g, a.id, "roll", {}, () => d.shift());
  assert.deepEqual(
    g.transactions.map((t) => [t.seq, t.amount, t.to]),
    [
      [1, 200, a.id],
      [2, 75, a.id],
    ],
  );
});

test("Цвет и фигурка выбираются независимо, занятые варианты проверяет сервер", () => {
  const host = player("Анна", 0),
    g = newGame([host]);
  chooseAppearance(host, { token: 4, color: 1 }, []);
  const guest = addPlayer(g, "Борис", { token: 1, color: 4 });
  assert.equal(tokenOf(guest), 1);
  assert.equal(colorOf(guest), 4);
  assert.throws(() => addPlayer(g, "Лев", { token: 1, color: 2 }));
  assert.equal(g.players.length, 2);
  assert.throws(() => act(g, guest.id, "appearance", { token: 2, color: 1 }));
  assert.equal(guest.token, 1);
  act(g, guest.id, "appearance", { token: 3, color: 2 });
  for (const name of ["С", "Т", "У", "Ф"]) addPlayer(g, name);
  assert.equal(new Set(g.players.map(colorOf)).size, 6);
  assert.equal(new Set(g.players.map(tokenOf)).size, 6);
  act(g, host.id, "start");
  assert.throws(() => act(g, host.id, "appearance", { token: 1, color: 1 }));
  assert.deepEqual(appearanceTaken([{ id: "старый", slot: 4 }]), {
    tokens: [4],
    colors: [4],
  });
});
test("В тренировке можно выбрать любую фигурку до первого броска", () => {
  const p = player("А", 0),
    b = player("Б", 1, true),
    g = newGame([p, b], true);
  act(g, p.id, "appearance", { token: 1, color: 0 });
  assert.equal(b.token, 0);
  assert.equal(colorOf(b), 1);
  assert.equal(p.token, 1);
  act(g, p.id, "roll", {}, () => 0);
  assert.throws(() => act(g, p.id, "appearance", { token: 0, color: 1 }));
});
test("Превью фигурок доступны во всех цветах, постройки видны и без WebGL", async () => {
  for (let t = 0; t < tokenNames.length; t++)
    for (let c = 0; c < hues.length; c++)
      assert.ok(
        (
          await readFile(
            new URL("../public" + portraitPath(t, c).replace(/^\/monopoly/, ""), import.meta.url),
          )
        ).length > 100,
      );
  for (const type of ["house", "hotel", "lock"])
    assert.ok(
      (
        await readFile(
          new URL("../public/miniatures/" + type + ".webp", import.meta.url),
        )
      ).length > 100,
    );
});
test("Залог без построек виден всем на поле и исчезает после выкупа", async () => {
  const { createBuildings } = await import("../public/building-layout.mjs");
  const { g, a } = game();
  g.owned[37] = a.id;
  const layout = createBuildings(() => [0.8, 0.7], { matches: false });
  layout.bind(g, true);
  assert.equal(layout.frames(0).length, 0);
  act(g, a.id, "mortgage", { index: 37 });
  assert.equal(layout.bind(g, false), false);
  const lock = layout.frames(performance.now())[0];
  assert.equal(lock.model, "lock");
  assert.ok(lock.lift > 0);
  const spectator = createBuildings(() => [0.8, 0.7], { matches: true });
  spectator.bind(g, true);
  assert.equal(spectator.frames(0)[0].model, "lock");
  assert.equal(spectator.frames(0)[0].lift, 0);
  act(g, a.id, "redeem", { index: 37 });
  for (const view of [layout, spectator]) {
    view.bind(g, false);
    assert.equal(view.frames(0).length, 0);
  }
});
test("Четыре дома заменяются одним отелем, продажа возвращает дома", async () => {
  const { createBuildings } = await import("../public/building-layout.mjs");
  const layout = createBuildings(() => [0.5, 0.5], { matches: false }),
    g = { owned: { 1: "А" }, levels: { 1: 4 } };
  layout.bind(g, true);
  assert.equal(layout.frames(0).length, 4);
  assert.equal(layout.moving, false);
  g.levels[1] = 5;
  layout.bind(g, false);
  const [hotel] = layout.frames(performance.now());
  assert.equal(hotel.hotel, true);
  assert.ok(hotel.lift > 0);
  assert.equal(layout.frames(performance.now() + 1000)[0].lift, 0);
  g.levels[1] = 4;
  layout.bind(g, false);
  assert.equal(layout.frames(0).length, 4);
  assert.equal(layout.moving, false);
  delete g.owned[1];
  layout.bind(g, false);
  assert.equal(layout.frames(0).length, 0);
});
test("Счёт и квитанция имеют причину и обе стороны, баланс меняется только при оплате", () => {
  const { g, a, b } = game();
  const bill = rentBill(g, a, b);
  assert.equal(g.log[0].flow.pending, true);
  assert.equal(g.log[0].flow.payer, a.name);
  assert.equal(b.balance, 1500);
  act(g, a.id, "payDebt", { bill });
  assert.equal(g.log[0].flow.seq, g.transactions[0].seq);
  assert.equal(g.log[0].flow.payee, b.name);
  assert.equal(g.log[0].flow.amount, 4);
  assert.equal(
    g.lastPayment.flow.reason,
    g.debt?.reason || "Аренда · Нагатинская улица",
  );
});

test("Три реальные попытки бесплатны, обязательный выкуп появляется только на четвёртом своём ходу", () => {
  const { g, a, b, c } = game();
  a.position = 25;
  let dice = [0.2, 0.36];
  act(g, a.id, "roll", {}, () => dice.shift());
  assert.equal(a.position, 10);
  assert.equal(jailRemaining(a), 3);
  const nextTurn = () => {
    act(g, a.id, "end");
    for (const other of [b, c]) {
      g.phase = "end";
      act(g, other.id, "end");
    }
  };
  nextTurn();
  for (let i = 1; i <= 3; i++) {
    assert.equal(g.phase, "roll");
    assert.equal(g.debt, null);
    assert.equal(jailRemaining(a), 4 - i);
    assert.throws(() => act(g, b.id, "roll"));
    dice = [0, 0.2];
    act(g, a.id, "roll", {}, () => dice.shift());
    assert.equal(a.balance, 1500);
    assert.equal(g.rolls.at(-1).steps, 0);
    assert.equal(jailRemaining(a), 3 - i);
    assert.throws(() => act(g, a.id, "roll"));
    assert.equal(g.debt, null);
    nextTurn();
  }
  assert.equal(g.phase, "payment");
  assert.equal(g.debt.jailLimit, true);
  assert.equal(g.debt.amount, 50);
  assert.throws(() => act(g, a.id, "roll"));
  assert.throws(() => act(g, a.id, "end"));
  act(g, a.id, "payDebt", { bill: g.debt.id });
  assert.equal(a.balance, 1450);
  assert.equal(a.jail, 0);
  assert.equal(g.phase, "roll");
});
test("Дубль выпускает бесплатно на любой попытке и двигает фишку ровно один раз", () => {
  for (const failed of [0, 1, 2]) {
    const { g, a } = game();
    a.jail = 3;
    a.jailFailures = failed;
    a.position = 10;
    act(g, a.id, "roll", {}, () => 0);
    assert.equal(a.position, 12);
    assert.equal(a.jail, 0);
    assert.equal(a.jailFailures, 0);
    assert.equal(g.again, false);
    assert.equal(a.balance, 1500);
    assert.equal(g.rolls.length, 1);
    assert.equal(g.rolls[0].escapeAttempt, failed + 1);
  }
});
test("Под арестом запрещено строительство домов и отеля, арендная плата поступает", () => {
  const { g, a, b } = game();
  a.jail = 1;
  a.position = 10;
  g.owned[1] = g.owned[3] = a.id;
  for (const level of [0, 4]) {
    g.levels[1] = g.levels[3] = level;
    assert.ok(!estateActions(g, a, 1).includes("build"));
    assert.throws(() => act(g, a.id, "build", { index: 1 }));
    assert.equal(g.levels[1], level);
  }
  g.turn = 1;
  b.position = 0;
  let dice = [0, 0.2];
  act(g, b.id, "roll", {}, () => dice.shift());
  const amount = g.debt.amount;
  act(g, b.id, "payDebt", { bill: g.debt.id });
  assert.equal(a.balance, 1500 + amount);
  g.turn = 0;
  g.phase = "roll";
  act(g, a.id, "bail");
  assert.ok(estateActions(g, a, 1).includes("build"));
});
