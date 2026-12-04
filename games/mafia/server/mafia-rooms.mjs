// Онлайн-комнаты игры «МАФИЯ: НУАР 3D». Чистая логика без node:http.
import {
  AVATARS,
  BOT_NAMES,
  MIN_PLAYERS,
  MAX_PLAYERS,
  freeAvatar,
  newMatch,
  act,
  stepBots,
  viewFor,
} from "../public/mafia-game.mjs";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_ROOMS = 800;
const BOT_TICK_MS = 1600;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const bad = (msg, status = 400) => new HttpError(status, msg);

function randomStr(len, chars) {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(len));
  let out = "";
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  return out;
}

function cleanName(raw) {
  const s = String(raw || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18);
  return s || "Гость";
}

export class MafiaRooms {
  constructor({ onChange } = {}) {
    this.rooms = new Map();
    this.onChange = onChange || (() => {});
  }

  dump() {
    return Array.from(this.rooms.values());
  }

  load(arr) {
    if (!Array.isArray(arr)) return;
    const now = Date.now();
    for (const r of arr) {
      if (r && r.code && now - (r.updatedAt || 0) < ROOM_TTL_MS) {
        this.rooms.set(r.code, r);
      }
    }
  }

  prune(now) {
    for (const [code, room] of this.rooms) {
      if (now - room.updatedAt > ROOM_TTL_MS) this.rooms.delete(code);
    }
  }

  newCode() {
    for (let i = 0; i < 40; i++) {
      const code = randomStr(6, ALPHABET);
      if (!this.rooms.has(code)) return code;
    }
    throw bad("Слишком много комнат", 503);
  }

  touch(room, now) {
    room.rev += 1;
    room.updatedAt = now;
    this.onChange();
  }

  advance(room, now) {
    if (!room.game || room.game.phase === "over") return;
    if (now - (room.lastBotTick || 0) < BOT_TICK_MS && now < (room.game.phaseEndsAt || Infinity)) {
      return;
    }
    room.lastBotTick = now;
    if (stepBots(room.game, now)) {
      this.touch(room, now);
    }
  }

  project(room, seat, now) {
    return {
      room: room.code,
      rev: room.rev,
      now,
      you: seat ? seat.id : null,
      host: room.host,
      opts: room.opts,
      seats: room.seats.map((s) => ({
        id: s.id,
        name: s.name,
        bot: !!s.bot,
        avatar: s.avatar,
      })),
      game: room.game ? viewFor(room.game, seat ? seat.id : null) : null,
    };
  }

  handle({ method, code, key, body = {} }) {
    const now = Date.now();
    this.prune(now);

    try {
      if (method === "GET") {
        const room = this.rooms.get(String(code || "").toUpperCase());
        if (!room) throw bad("Комната не найдена", 404);
        this.advance(room, now);
        const seat = key ? room.seats.find((s) => !s.bot && s.key === key) : null;
        return { status: 200, body: this.project(room, seat, now) };
      }

      if (method !== "POST") throw bad("Метод не поддерживается", 405);
      const action = body.action;

      if (action === "create") {
        if (this.rooms.size >= MAX_ROOMS) throw bad("Сервер перегружен, попробуйте позже", 503);
        const roomCode = this.newCode();
        const playerId = randomStr(10, "abcdefghjkmnpqrstuvwxyz23456789");
        const playerKey = randomStr(32, "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789");
        const avatar = freeAvatar([], Number.isInteger(body.avatar) ? body.avatar : 0);
        const room = {
          code: roomCode,
          rev: 1,
          updatedAt: now,
          lastBotTick: now,
          host: playerId,
          opts: {
            beauty: body.beauty !== false,
            maniac: !!body.maniac,
          },
          seats: [
            { id: playerId, name: cleanName(body.name), bot: false, avatar, key: playerKey },
          ],
          game: null,
        };
        this.rooms.set(roomCode, room);
        this.onChange();
        return {
          status: 201,
          body: { ...this.project(room, room.seats[0], now), key: playerKey },
        };
      }

      const room = this.rooms.get(String(code || body.room || "").toUpperCase());
      if (!room) throw bad("Комната не найдена", 404);
      this.advance(room, now);

      if (action === "join") {
        if (room.game) throw bad("Партия уже идёт — дождитесь следующего раунда", 409);
        const existing = key ? room.seats.find((s) => !s.bot && s.key === key) : null;
        if (existing) {
          return { status: 200, body: { ...this.project(room, existing, now), key: existing.key } };
        }
        if (room.seats.length >= MAX_PLAYERS) throw bad("За столом больше нет мест", 409);
        const playerId = randomStr(10, "abcdefghjkmnpqrstuvwxyz23456789");
        const playerKey = randomStr(32, "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789");
        const used = room.seats.map((s) => s.avatar);
        const avatar = freeAvatar(used, Number.isInteger(body.avatar) ? body.avatar : null);
        const seat = { id: playerId, name: cleanName(body.name), bot: false, avatar, key: playerKey };
        room.seats.push(seat);
        this.touch(room, now);
        return { status: 200, body: { ...this.project(room, seat, now), key: playerKey } };
      }

      const seat = key ? room.seats.find((s) => !s.bot && s.key === key) : null;
      if (!seat) throw bad("Нужно войти в комнату", 401);

      if (action === "avatar") {
        if (room.game) throw bad("Нельзя менять образ во время партии");
        const wanted = Number(body.avatar);
        if (!Number.isInteger(wanted) || wanted < 0 || wanted >= AVATARS.length) {
          throw bad("Некорректный образ");
        }
        const taken = room.seats.some((s) => s.id !== seat.id && s.avatar === wanted);
        if (taken) throw bad("Этот образ уже занят");
        seat.avatar = wanted;
        this.touch(room, now);
        return { status: 200, body: this.project(room, seat, now) };
      }

      if (action === "opts") {
        if (seat.id !== room.host) throw bad("Настройки меняет только ведущий", 403);
        if (room.game) throw bad("Нельзя менять настройки во время партии");
        if (typeof body.beauty === "boolean") room.opts.beauty = body.beauty;
        if (typeof body.maniac === "boolean") room.opts.maniac = body.maniac;
        this.touch(room, now);
        return { status: 200, body: this.project(room, seat, now) };
      }

      if (action === "addBot") {
        if (seat.id !== room.host) throw bad("Ботов добавляет только ведущий", 403);
        if (room.game) throw bad("Партия уже идёт");
        if (room.seats.length >= MAX_PLAYERS) throw bad("Максимум 10 игроков");
        const usedAv = room.seats.map((s) => s.avatar);
        const usedNames = new Set(room.seats.map((s) => s.name));
        const name = BOT_NAMES.find((n) => !usedNames.has(n)) || `Бот ${room.seats.length + 1}`;
        room.seats.push({
          id: "bot-" + randomStr(6, "abcdefghjkmnpqrstuvwxyz23456789"),
          name,
          bot: true,
          avatar: freeAvatar(usedAv),
        });
        this.touch(room, now);
        return { status: 200, body: this.project(room, seat, now) };
      }

      if (action === "removeBot") {
        if (seat.id !== room.host) throw bad("Ботов убирает только ведущий", 403);
        if (room.game) throw bad("Партия уже идёт");
        const idx = body.botId
          ? room.seats.findIndex((s) => s.bot && s.id === body.botId)
          : room.seats.findLastIndex((s) => s.bot);
        if (idx >= 0) {
          room.seats.splice(idx, 1);
          this.touch(room, now);
        }
        return { status: 200, body: this.project(room, seat, now) };
      }

      if (action === "start") {
        if (seat.id !== room.host) throw bad("Начать может только ведущий", 403);
        if (room.seats.length < MIN_PLAYERS) {
          throw bad(`Нужно минимум ${MIN_PLAYERS} игрока (добавьте ботов или позовите друзей)`);
        }
        room.game = newMatch(room.seats, room.opts, now);
        room.lastBotTick = now;
        this.touch(room, now);
        return { status: 200, body: this.project(room, seat, now) };
      }

      if (action === "lobby") {
        if (seat.id !== room.host) throw bad("Вернуть в лобби может только ведущий", 403);
        room.game = null;
        this.touch(room, now);
        return { status: 200, body: this.project(room, seat, now) };
      }

      if (action === "leave") {
        const idx = room.seats.findIndex((s) => s.id === seat.id);
        if (idx >= 0 && !room.game) {
          room.seats.splice(idx, 1);
          const nextHuman = room.seats.find((s) => !s.bot);
          if (!nextHuman) {
            this.rooms.delete(room.code);
            this.onChange();
            return { status: 200, body: { closed: true } };
          }
          room.host = nextHuman.id;
          this.touch(room, now);
        }
        return { status: 200, body: { left: true } };
      }

      // Игровые действия внутри партии
      if (!room.game) throw bad("Партия ещё не началась");
      act(room.game, seat.id, action, body, now);
      this.touch(room, now);
      return { status: 200, body: this.project(room, seat, now) };
    } catch (e) {
      if (e instanceof HttpError) return { status: e.status, body: { error: e.message } };
      return { status: 400, body: { error: e.message || "Ошибка запроса" } };
    }
  }
}
