import { sameOrigin, signedIn } from "./accounts.mjs";
import { matchFigures } from "../public/match-results.mjs";
import { estateEvents, journalPage } from "../public/estate-history.mjs";
import {
  board,
  chooseAppearance,
  appearanceTaken,
  act,
  advanceFinishedTurn,
  addPlayer,
  newGame,
  groupsBuiltThisTurn,
  migrateCleaning,
  streetVisitRun,
  player,
} from "../public/game.mjs";

const reply = (data, status = 200, headers) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
const roomCode = (bytes = crypto.getRandomValues(new Uint8Array(8))) =>
  Array.from(bytes, (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32]).join("");
const nameOf = (s) =>
  String(s || "")
    .trim()
    .slice(0, 20);
const needsReport = (g) =>
  !g.results?.series ||
  g.players.some((p) => !g.results.players?.[p.id]?.sources);
const result = (g, rev, you) => {
  migrateCleaning(g);
  const tile = g.players[g.turn]?.position;
  if (board[tile]?.kind === "street" && !g.streetVisitors?.[tile]) {
    const run = streetVisitRun(g, tile);
    if (run) (g.streetVisitors ||= {})[tile] = run;
  }
  const { graphHistory, ...visible } = g;
  return {
    game: {
      ...visible,
      builtGroups: groupsBuiltThisTurn(g),
      ...(g.phase === "won" && needsReport(g)
        ? { results: matchFigures(g) }
        : {}),
      log: g.log.slice(0, 60),
      logCount: g.log.length,
    },
    revision: rev,
    serverNow: Date.now(),
    you,
  };
};
export async function roomRequest(request, store) {
  const url = new URL(request.url),
    code = (url.searchParams.get("room") || "").toUpperCase();
  const guestToken =
    request.headers.get("Authorization")?.replace(/^Bearer /, "") || "";
  try {
    if (request.method === "POST" && !sameOrigin(request))
      return reply({ error: "Запрос отклонён." }, 403);
    const account = await signedIn(request, store);
    const token = account?.seatKey || guestToken;
    const seat = (keys) =>
      Object.hasOwn(keys, token)
        ? keys[token]
        : account &&
            /^[a-f0-9-]{32,64}$/i.test(guestToken) &&
            Object.hasOwn(keys, guestToken)
          ? keys[guestToken]
          : null;
    const link = (playerId, remove = false) =>
      account
        ? { account: account.id, seat: playerId, key: account.seatKey, remove }
        : null;
    // Any connected seat can observe a completed turn, even after its owner disconnects.
    async function readCurrent() {
      for (let attempt = 0; attempt < 5; attempt++) {
        const row = await store.read(code);
        if (!row) return null;
        const state = JSON.parse(row.data);
        if (!seat(state.keys) || !advanceFinishedTurn(state.game)) return { row, state };
        const data = JSON.stringify(state);
        if (await store.update(code, row.revision, data))
          return { row: { revision: row.revision + 1 }, state };
      }
      throw Error("Стол обновляется. Повторите действие.");
    }
    if (request.method === "GET") {
      const current = await readCurrent();
      if (!current) return reply({ error: "Комната не найдена." }, 404);
      const { row, state: { game, keys } } = current,
        you = seat(keys);
      if (!you)
        return reply({
          phase: game.phase,
          count: game.players.length,
          title: game.lobby?.title,
          capacity: game.lobby?.capacity || 6,
          closed: !!game.lobby?.closed,
          ...(game.phase === "lobby"
            ? { taken: appearanceTaken(game.players) }
            : {}),
        });
      if (url.searchParams.get("view") === "history") {
        const total = game.log.length;
        const before = Number(url.searchParams.get("before") || total + 1);
        if (!Number.isSafeInteger(before) || before < 1)
          return reply({ error: "Некорректная страница истории." }, 400);
        return reply(
          journalPage(game, before, url.searchParams.get("player") || ""),
        );
      }
      if (url.searchParams.get("view") === "cashbook") {
        const id = url.searchParams.get("player");
        if (!game.players.some((p) => p.id === id))
          return reply({ error: "Игрок не найден." }, 404);
        const report =
          game.phase === "won" && !needsReport(game)
            ? game.results
            : matchFigures(game, { withSeries: false });
        return reply({
          sources: report.players[id].sources,
          partial: report.partial,
        });
      }
      if (url.searchParams.get("view") === "estate") {
        const tile = Number(url.searchParams.get("tile"));
        if (!Number.isInteger(tile) || !board[tile]?.price)
          return reply({ error: "Выберите владение." }, 400);
        return reply({
          events: estateEvents(game, tile),
          revision: row.revision,
        });
      }
      // Earlier tables re-open the home page when a poll requests re-entry.
      // Prime a full snapshot first so tabs still connecting can start their poll.
      let headers;
      if (game.bankAward && Date.now() - game.bankAward.at < 30 * 60000 &&
          request.headers.get("Sec-Fetch-Dest") === "empty" &&
          !request.headers.has("X-Table-Awards")) {
        const cookies = (request.headers.get("Cookie") || "").split(/;\s*/);
        if (cookies.includes("awardPoll=" + code))
          return reply({ reload: true }, 200, {
            "Set-Cookie": "awardReturn=" + code + "; Path=/; Max-Age=45; HttpOnly; SameSite=Strict",
          });
        headers = { "Set-Cookie": "awardPoll=" + code + "; Path=/api/table; Max-Age=30; HttpOnly; SameSite=Strict" };
      }
      return reply({
        ...result(game, row.revision, you),
        linked: !!account && keys[token] === you,
      }, 200, headers);
    }
    if (request.method !== "POST")
      return reply({ error: "Метод недоступен." }, 405);
    if (!/^[a-f0-9-]{32,64}$/i.test(token))
      return reply({ error: "Нужен ключ игрока." }, 401);
    const raw = await request.text();
    if (raw.length > 3000)
      return reply({ error: "Слишком большой запрос." }, 413);
    const body = JSON.parse(raw),
      action = body.action,
      name = nameOf(body.name);
    if (action === "create") {
      if (!name) return reply({ error: "Введите имя." }, 400);
      const p = player(name, 0);
      chooseAppearance(p, body, []);
      const game = newGame([p]);
      if (body.lobby) {
        const capacity = Number(body.lobby.capacity || 6);
        if (
          !Number.isInteger(capacity) ||
          capacity < 2 ||
          capacity > 6 ||
          !["open", "invite"].includes(body.lobby.visibility)
        )
          return reply({ error: "Проверьте параметры лобби." }, 400);
        game.lobby = {
          title:
            String(body.lobby.title || "Стол " + name)
              .trim()
              .slice(0, 48) || "Стол " + name,
          visibility: body.lobby.visibility,
          capacity,
          created: Date.now(),
        };
      }
      const creation = /^[a-f0-9]{48}$/.test(body.creation || "")
        ? body.creation
        : null;
      const seeds = creation
        ? new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(token + ":" + creation),
            ),
          )
        : null;
      const data = JSON.stringify({ game, keys: { [token]: p.id }, creation });
      for (let i = 0; i < 4; i++) {
        const code = roomCode(seeds?.subarray(i * 8, i * 8 + 8));
        if (await store.insert(code, data, link(p.id)))
          return reply({ code, ...result(game, 1, p.id) }, 201);
        if (creation) {
          const row = await store.read(code);
          const prior = row && JSON.parse(row.data);
          if (prior?.creation === creation && Object.hasOwn(prior.keys, token))
            return reply({
              code,
              ...result(prior.game, row.revision, prior.keys[token]),
            });
        }
      }
      return reply({ error: "Попробуйте создать комнату ещё раз." }, 503);
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      const current = await readCurrent();
      if (!current) return reply({ error: "Комната не найдена." }, 404);
      const { row, state: { game, keys, creation } } = current;
      let you = seat(keys),
        membership = null;
      if (action === "claim") {
        if (!account || !you)
          return reply(
            { error: "Войдите в аккаунт и займите место за столом." },
            403,
          );
        if (keys[token] === you) return reply(result(game, row.revision, you));
        keys[token] = you;
        delete keys[guestToken];
        membership = link(you);
      } else if (action === "join") {
        if (you) return reply(result(game, row.revision, you));
        if (!name) return reply({ error: "Введите имя." }, 400);
        you = addPlayer(game, name, body).id;
        keys[token] = you;
        membership = link(you);
      } else {
        if (!you)
          return reply({ error: "Сначала присоединитесь к столу." }, 403);
        if (game.players.find((p) => p.id === you)?.out)
          return reply({ error: "Вы завершили эту партию." }, 403);
        if (
          !["chat", "acceptOffer", "declineOffer", "withdrawOffer"].includes(
            action,
          ) &&
          body.revision !== row.revision
        )
          return reply(
            {
              error: "Стол обновился. Повторите действие.",
              ...result(game, row.revision, you),
            },
            409,
          );
        const wasLobby = game.phase === "lobby";
        act(game, you, action, body);
        if (game.phase === "won" && needsReport(game))
          game.results = matchFigures(game);
        if (action === "leave" && (wasLobby || !account || !keys[token])) {
          if (keys[token] === you) {
            delete keys[token];
            if (wasLobby) membership = link(you, true);
          }
          if (keys[guestToken] === you) delete keys[guestToken];
        }
      }
      if (
        await store.update(
          code,
          row.revision,
          JSON.stringify({ game, keys, creation }),
          membership,
        )
      )
        return reply({
          ...result(game, row.revision + 1, you),
          ...(action === "claim" ? { claimed: true } : {}),
        });
    }
    return reply({ error: "Стол обновляется. Повторите действие." }, 409);
  } catch (e) {
    if (e instanceof SyntaxError)
      return reply({ error: "Не удалось прочитать запрос." }, 400);
    return reply({ error: e.message || "Не удалось выполнить действие." }, 400);
  }
}
