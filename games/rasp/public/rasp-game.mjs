// «Распиздяй» — чистая логика игры. Без DOM и без Node API:
// один и тот же файл работает в браузере (игра с ботами) и на сервере (онлайн).
//
// Правила (как договорились):
// 1. Набор. Каждому — 2 закрытые карты и 1 открытая (начало стопки). Игроки по очереди тянут карту
//    из колоды. Её можно положить на любую стопку (свою или чужую), если карта ровно на одно значение
//    старше верхней (7 на 6, валет на 10, младшая на туза — по кругу), масть неважна. Положил — тянешь ещё.
//    Не положил — карта ложится на свою стопку, ход переходит дальше.
//    Козырь — масть последней вытянутой карты; пики козырем не бывают (берётся масть предыдущей).
// 2. Бой. Стопка становится рукой. Первым ходит тот, у кого младший козырь (обычно козырная шестёрка).
//    Следующий по кругу бьёт верхнюю карту стола: старшей той же масти или козырем. Пики бьются только
//    пиками. Не можешь или не хочешь бить — забираешь нижнюю карту стола, бьёт следующий.
//    Когда на столе столько карт, сколько игроков в игре, — круг окончен: положивший последнюю
//    закрывает стопку (нажимает на неё), карты уходят в биту, он же начинает новый круг.
//    Кончилась рука — в руку идут 2 закрытые карты. Кончились и они — ты вышел.
//    Последний с картами — Распиздяй.

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const SUITS = ["S", "C", "D", "H"]; // пики, трефы, бубны, черви
export const SUIT_NAMES = { S: "пики", C: "трефы", D: "бубны", H: "черви" };
export const SUIT_SYMBOLS = { S: "♠", C: "♣", D: "♦", H: "♥" };
export const RED = new Set(["D", "H"]);
export const RANK_LABELS = { 2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8", 9: "9", 10: "10", 11: "В", 12: "Д", 13: "К", 14: "Т" };
const RANK_WORDS = { 11: "валет", 12: "дама", 13: "король", 14: "туз" };

export const cardName = (c) => `${RANK_LABELS[c.r]}${SUIT_SYMBOLS[c.s]}`;
export const minRank = (g) => (g.deck52 ? 2 : 6);
// Следующее значение по кругу: после туза — младшая карта колоды.
export const nextRank = (g, r) => (r === 14 ? minRank(g) : r + 1);
export const canStack = (g, card, top) => !!top && card.r === nextRank(g, top.r);

// ---------- Персонажи (как во FLIP'ОПОПИИ) ----------
export const CHARACTER_COUNT = 10;
export const AVATAR_COLORS = [
  { name: "Красный", hex: "#d64533" },
  { name: "Синий", hex: "#2f6cc9" },
  { name: "Золотой", hex: "#e0a51c" },
  { name: "Зелёный", hex: "#2c9a52" },
  { name: "Фиолетовый", hex: "#8a55d6" },
  { name: "Бирюзовый", hex: "#1ba3a0" },
  { name: "Розовый", hex: "#df4f8f" },
  { name: "Оранжевый", hex: "#ec7a2c" },
  { name: "Небесный", hex: "#5aa9e6" },
  { name: "Графитовый", hex: "#62676e" },
];
export function validAvatar(a) {
  return (
    a && Number.isInteger(a.ch) && Number.isInteger(a.color) &&
    a.ch >= 0 && a.ch < CHARACTER_COUNT && a.color >= 0 && a.color < AVATAR_COLORS.length
  );
}
export function freeAvatar(taken, wanted) {
  const chs = new Set(taken.map((a) => a?.ch));
  const cols = new Set(taken.map((a) => a?.color));
  const pick = (want, used, n) => {
    if (Number.isInteger(want) && !used.has(want)) return want;
    const free = Array.from({ length: n }, (_, i) => i).filter((i) => !used.has(i));
    return free.length ? free[rnd(free.length)] : rnd(n);
  };
  return { ch: pick(wanted?.ch, chs, CHARACTER_COUNT), color: pick(wanted?.color, cols, AVATAR_COLORS.length) };
}

// ---------- Вспомогательное ----------
function rnd(n) {
  const c = globalThis.crypto;
  if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0] % n;
  return Math.floor(Math.random() * n);
}
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
function buildDeck(deck52) {
  const cards = [];
  let id = 1;
  for (const s of SUITS) for (let r = deck52 ? 2 : 6; r <= 14; r++) cards.push({ id: id++, s, r });
  return shuffle(cards);
}
function log(g, text) {
  g.seq = (g.seq || 0) + 1;
  g.log.push({ id: g.seq, text });
  if (g.log.length > 80) g.log.splice(0, g.log.length - 80);
}
export function note(g, text) {
  log(g, text);
}
const fail = (msg) => Object.assign(Error(msg), { user: true });
const active = (g) => g.players.filter((p) => p.out == null);
const top = (pile) => pile[pile.length - 1];

// Следующий по кругу игрок, который ещё в игре.
function nextActive(g, from) {
  const n = g.players.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (g.players[i].out == null) return i;
  }
  return from;
}

// Может ли карта card побить карту target при козыре trump.
export function beats(card, target, trump) {
  if (target.s === "S") return card.s === "S" && card.r > target.r; // пики — только пиками
  if (card.s === target.s) return card.r > target.r;
  return card.s === trump && target.s !== trump;
}

// ---------- Партия ----------
// Режимы: "hints" — подсказки, класть можно только правильно;
// "hard" — без подсказок, класть можно куда угодно, а за каждый косяк после раздачи
// каждый соперник скидывает косячнику одну карту «по хуевой» (на свой выбор).
export const MODES = ["hints", "hard"];

export function newGame(seats, { dealer, mode = "hints" } = {}) {
  if (seats.length < MIN_PLAYERS || seats.length > MAX_PLAYERS)
    throw Error(`Нужно от ${MIN_PLAYERS} до ${MAX_PLAYERS} игроков`);
  const avatars = [];
  for (const s of seats) avatars.push(validAvatar(s.avatar) ? s.avatar : freeAvatar(avatars));
  const deck52 = seats.length >= 5;
  const g = {
    v: 1,
    startedAt: Date.now(), // когда началась партия — чтобы сыграть звук старта один раз
    mode: MODES.includes(mode) ? mode : "hints",
    mistakes: {}, // id → сколько раз положил неправильно (тайно до конца раздачи)
    penalties: [], // кто кому должен скинуть карту: [{ from, to }]
    deck52,
    deck: buildDeck(deck52),
    players: seats.map((s, i) => ({
      id: s.id, name: s.name, bot: !!s.bot, avatar: avatars[i],
      closed: [], pile: [], hand: [], out: null,
    })),
    phase: "draw",
    dealer: Number.isInteger(dealer) ? dealer % seats.length : rnd(seats.length),
    drawn: null, // вытянутая карта, которую игрок сейчас раскладывает
    drawnSuits: [], // масти вытянутых карт — по ним определяется козырь
    trump: null,
    table: [], // стопка на столе в бою: [{ card, by }]
    circle: 0, // сколько игроков уже сходили в этом круге
    discard: 0,
    finished: [], // id игроков в порядке выхода
    loser: null,
    log: [],
    seq: 0,
    act: 0, // счётчик действий (для анимаций у клиента)
  };
  for (const p of g.players) p.closed.push(g.deck.pop(), g.deck.pop());
  for (const p of g.players) p.pile.push(g.deck.pop());
  g.turn = (g.dealer + 1) % g.players.length;
  g.turnAt = Date.now();
  log(g, `Раздача: по 2 закрытые и 1 открытой карте. Колода — ${g.deck52 ? 52 : 36} карт. Тянет ${g.players[g.turn].name}`);
  return g;
}

function setTurn(g, i) {
  g.turn = i;
  g.turnAt = Date.now();
}

function bump(g, extra = {}) {
  g.act++;
  g.last = { n: g.act, ...extra };
}

// Колода кончилась — определяем козырь и начинаем бой.
function startFight(g) {
  let trump = null;
  for (let i = g.drawnSuits.length - 1; i >= 0; i--) {
    if (g.drawnSuits[i] !== "S") {
      trump = g.drawnSuits[i];
      break;
    }
  }
  g.trump = trump || "H";
  for (const p of g.players) {
    p.hand = p.pile;
    p.pile = [];
  }
  log(g, `Колода кончилась. Козырь — ${SUIT_NAMES[g.trump]} ${SUIT_SYMBOLS[g.trump]}`);

  // Разбор косяков: за каждый неправильно положенную карту каждый соперник скидывает по хуевой.
  const offenders = g.players.filter((p) => g.mistakes[p.id]);
  if (offenders.length) {
    bump(g, { kind: "busted" }); // косяки раздачи вскрылись
    for (const o of offenders) {
      const k = g.mistakes[o.id];
      log(g, `${o.name}: косяков при раздаче — ${k}. Остальные скидывают по хуевой (по карте за косяк)`);
      for (let n = 0; n < k; n++) for (const q of g.players) if (q !== o) g.penalties.push({ from: q.id, to: o.id });
    }
    g.afterPenalty = null; // после расчёта — начало боя
    return nextDebt(g);
  }
  beginFight(g);
}

// Кто с 2 картами на руке или меньше — по хуевой не скидывает.
export const GIVE_MIN = 3;

// Переход к следующему долгу «по хуевой». Долги того, у кого на руке 2 карты или меньше, пропускаются.
// Когда долгов не осталось — бой начинается (после раздачи) или продолжается (после «Заметил!»).
function nextDebt(g) {
  while (g.penalties.length) {
    const d = g.penalties[0];
    const giver = g.players.find((q) => q.id === d.from);
    if (giver.hand.length >= GIVE_MIN && giver.out == null) {
      g.phase = "penalty";
      setTurn(g, g.players.indexOf(giver));
      return;
    }
    log(g, `${giver.name}: на руке ${giver.hand.length} — с двух карт и меньше по хуевой не скидывают`);
    g.penalties.shift();
  }
  if (g.afterPenalty) {
    g.phase = "fight";
    const resume = g.afterPenalty.turn;
    g.afterPenalty = null;
    g.players.forEach((_, i) => checkEmpty(g, i));
    if (g.phase === "over") return;
    setTurn(g, g.players[resume].out == null ? resume : nextActive(g, resume));
  } else beginFight(g);
}

// Верхняя карта, которую нужно бить. Если круг уже окончен (карты ждут, пока следующий сходит), бить нечего.
export const liveTop = (g) => (g.closing ? null : top(g.table)?.card || null);

// Закрытие круга: стопку закрывает тот, кто сходил последним в круге (нажимает на неё).
// Нажать может любой — чтобы по экрану не было видно, чья очередь.
export const STALL_REPEATS = 3; // одна и та же раскладка в третий раз — партия «встала»
export const CLOSE_GRACE = 15_000; // спокойное время
export const CLOSE_WARN = 5_000; // потом у всех идёт отсчёт

export function closeCircle(g, ci, now = Date.now(), auto = false) {
  const cl = g.closing;
  if (!cl || g.phase !== "fight") throw fail("Закрывать нечего");
  const closer = g.players.find((q) => q.id === cl.by);
  const clicker = auto ? closer : g.players[ci];
  if (!auto && clicker.out != null && clicker !== closer) throw fail("Ты уже вышел из игры");
  const hard = g.mode === "hard";
  // Кого наказать (только без подсказок): не успел закрыть — того, кто должен;
  // полез закрывать чужой круг раньше времени — того, кто полез.
  let punished = null;
  if (hard && auto) punished = closer;
  else if (hard && clicker !== closer) punished = now - cl.at >= CLOSE_GRACE ? closer : clicker;

  const n = g.table.length;
  g.discard += n;
  g.table = [];
  g.closing = null;
  g.seen = {};
  bump(g, { kind: "close", by: clicker.id });
  if (auto) log(g, `${closer.name}: круг не закрыт вовремя — ${n} ${n === 1 ? "карта уходит" : "карты уходят"} в биту`);
  else if (clicker === closer) log(g, `${closer.name} закрывает круг — ${n} ${n === 1 ? "карта уходит" : "карты уходят"} в биту`);
  else log(g, `${clicker.name} закрывает круг вместо игрока ${closer.name} — ${n} в биту`);
  // Окно «Заметил!» закрыто, тот, кто скинул последнюю карту, выходит.
  const pend = g.pendingOut;
  g.pendingOut = null;
  g.lastPlayed = null;
  if (pend != null) checkEmpty(g, pend);
  if (g.phase === "over") return;
  const lead = g.players[cl.lead].out == null ? cl.lead : nextActive(g, cl.lead);
  if (punished && punished.out == null) {
    log(g, punished === closer ? `${closer.name}: круг не закрыт вовремя — остальные скидывают по хуевой` : `${clicker.name}: полез закрывать чужой круг — остальные скидывают по хуевой`);
    for (const q of active(g)) if (q !== punished) g.penalties.push({ from: q.id, to: punished.id });
    g.afterPenalty = { turn: lead };
    return nextDebt(g);
  }
  log(g, `Новый круг начинает ${g.players[lead].name}`);
  setTurn(g, lead);
}

// Срок вышел, а круг так и не закрыли.
export function closeTimeout(g) {
  return closeCircle(g, -1, Date.now(), true);
}

// Окно «заметить косяк» закрывается, когда кто-то делает следующий ход:
// игрок, скинувший последнюю карту, выходит.
function settle(g) {
  const pend = g.pendingOut;
  g.pendingOut = null;
  g.lastPlayed = null;
  if (pend != null) checkEmpty(g, pend);
  return g.phase === "over";
}

function beginFight(g) {
  g.phase = "fight";
  // Первым ходит тот, у кого младший козырь в руке.
  let best = null;
  g.players.forEach((p, i) => {
    for (const c of p.hand) if (c.s === g.trump && (!best || c.r < best.card.r)) best = { i, card: c };
  });
  const first = best ? best.i : (g.dealer + 1) % g.players.length;
  setTurn(g, first);
  g.players.forEach((_, i) => checkEmpty(g, i, true));
  log(g, best ? `Первым ходит ${g.players[first].name} — у него младший козырь ${cardName(best.card)}` : `Козырей на руках нет — первым ходит ${g.players[first].name}`);
}

// Рука опустела: берём закрытые карты, а если их нет — игрок выходит.
function checkEmpty(g, i, silent = false) {
  const p = g.players[i];
  if (p.out != null || g.phase !== "fight" || p.hand.length) return;
  if (p.closed.length) {
    p.hand = p.closed;
    p.closed = [];
    if (!silent) log(g, `${p.name} открывает свои 2 закрытые карты`);
    return;
  }
  p.out = g.finished.length + 1;
  g.finished.push(p.id);
  g.seen = {};
  log(g, `${p.name} выходит из игры — ${p.out}-е место`);
  const left = active(g);
  if (left.length === 1) {
    const loser = left[0];
    g.loser = loser.id;
    loser.out = g.players.length;
    g.finished.push(loser.id);
    g.phase = "over";
    g.discard += g.table.length;
    g.table = [];
    log(g, `${loser.name} — Распиздяй!`);
  }
}

// Выполнить действие игрока. Бросает Error с понятным текстом, если ход недопустим.
export function act(g, pid, action, payload = {}) {
  const pi = g.players.findIndex((p) => p.id === pid);
  if (pi < 0) throw fail("Вы не участвуете в этой партии");
  if (g.phase === "over") throw fail("Партия окончена");
  const p = g.players[pi];
  // «Заметил!» можно нажать в любой момент, не только в свой ход.
  if (action === "catch") return catchWrong(g, pi);
  if (action === "close") return closeCircle(g, pi);
  if (g.closing && (action === "play" || action === "take")) throw fail("Круг окончен — сначала стопку нужно закрыть");
  if (pi !== g.turn) throw fail("Сейчас не ваш ход");

  if (g.phase === "draw") {
    // Пока не вытянул карту — можно переложить верхнюю карту своей стопки сопернику,
    // если она на одно значение старше его верхней. Одна открытая у себя остаётся обязательно.
    if (action === "shift") {
      if (g.drawn) throw fail("Сначала положите вытянутую карту");
      if (p.pile.length < 2) throw fail("Одна открытая карта в стопке должна остаться");
      const target = g.players.find((q) => q.id === payload.target);
      if (!target || target === p) throw fail("Переложить можно только на стопку соперника");
      const card = top(p.pile);
      if (!canStack(g, card, top(target.pile))) {
        if (g.mode === "hints") throw fail("Не подходит: карта должна быть ровно на одно значение старше");
        g.mistakes[p.id] = (g.mistakes[p.id] || 0) + 1; // без подсказок — косяк, вскроется после раздачи
      }
      p.pile.pop();
      target.pile.push(card);
      g.turnAt = Date.now();
      bump(g, { kind: "shift", by: p.id, to: target.id, card: card.id });
      log(g, `${p.name} перекладывает ${cardName(card)} со своей стопки на стопку игрока ${target.name}`);
      return;
    }
    if (action === "draw") {
      if (g.drawn) throw fail("Сначала положите вытянутую карту");
      const card = g.deck.pop();
      g.drawn = card;
      g.drawnSuits.push(card.s);
      g.turnAt = Date.now(); // на раскладку вытянутой карты — снова полное время
      bump(g, { kind: "draw", by: p.id, card: card.id });
      log(g, `${p.name} тянет ${cardName(card)}`);
      return;
    }
    if (action === "place" || action === "keep") {
      const card = g.drawn;
      if (!card) throw fail("Сначала вытяните карту");
      let target = p;
      if (action === "place") {
        target = g.players.find((q) => q.id === payload.target);
        if (!target) throw fail("Нет такой стопки");
        // Своя стопка, а карта по счёту не подходит — это просто «оставить себе», ход дальше. Не косяк.
        if (target === p && !canStack(g, card, top(p.pile))) action = "keep";
      }
      if (action === "place") {
        if (!canStack(g, card, top(target.pile))) {
          if (g.mode === "hints") throw fail("Сюда нельзя: карта должна быть ровно на одно значение старше");
          // Без подсказок класть можно — но это косяк, о нём узнают после раздачи.
          g.mistakes[p.id] = (g.mistakes[p.id] || 0) + 1;
        }
      }
      target.pile.push(card);
      g.drawn = null;
      bump(g, { kind: action, by: p.id, to: target.id, card: card.id });
      if (action === "place") log(g, `${p.name} кладёт ${cardName(card)} ${target === p ? "на свою стопку" : `на стопку ${target.name}`} и тянет ещё`);
      else log(g, `${p.name} оставляет ${cardName(card)} себе`);
      if (!g.deck.length) return startFight(g);
      if (action === "keep") setTurn(g, nextActive(g, pi));
      else g.turnAt = Date.now();
      return;
    }
    throw fail("Сейчас идёт набор карт");
  }

  // ----- Скидываемся по хуевой -----
  if (g.phase === "penalty") {
    if (action !== "give") throw fail("Сейчас скидываются карты за косяки");
    const debt = g.penalties[0];
    const at = p.hand.findIndex((c) => c.id === payload.card);
    if (at < 0) throw fail("Выберите карту из своей руки");
    const to = g.players.find((q) => q.id === debt.to);
    const [card] = p.hand.splice(at, 1);
    to.hand.push(card);
    g.penalties.shift();
    bump(g, { kind: "give", by: p.id, to: to.id, card: card.id });
    log(g, `${p.name} скидывает карту по хуевой → ${to.name}`);
    return nextDebt(g);
  }

  // ----- Бой -----
  if (action === "play") {
    const at = p.hand.findIndex((c) => c.id === payload.card);
    if (at < 0) throw fail("У вас нет этой карты");
    const card = p.hand[at];
    const hard = g.mode === "hard";
    if (settle(g)) return;
    const t = liveTop(g);
    const wrong = !!t && !beats(card, t, g.trump);
    // Пойманный на косяке ходит заново — и уже только честно.
    const mustBeHonest = g.forceHonest === p.id;
    if (wrong && mustBeHonest) throw fail("Тебя уже поймали — теперь только честно: бей подходящей картой или забирай нижнюю");
    g.forceHonest = null;
    if (wrong && !hard)
      throw fail(t.s === "S" ? "Пику бьют только старшей пикой" : "Эта карта не бьёт: нужна старшая той же масти или козырь");
    p.hand.splice(at, 1);
    g.table.push({ card, by: p.id });
    bump(g, { kind: "play", by: p.id, card: card.id });
    // Без подсказок лог не говорит «бьёт» — пусть игроки сами смотрят, честно ли.
    log(g, t ? (hard ? `${p.name} кладёт ${cardName(card)} на ${cardName(t)}` : `${p.name} бьёт ${cardName(t)} картой ${cardName(card)}`) : `${p.name} ходит ${cardName(card)}`);
    if (hard) {
      // Карта может оказаться косяком: даём соперникам время заметить.
      g.lastPlayed = { by: p.id, card: card.id, wrong, checked: false };
      g.pendingOut = p.hand.length ? null : pi;
    } else {
      checkEmpty(g, pi);
      if (g.phase === "over") return;
    }
    return afterMove(g, pi, true);
  }
  if (action === "take") {
    if (settle(g)) return;
    g.forceHonest = null;
    if (!g.table.length) throw fail("Вы начинаете круг — положите любую карту");
    const { card } = g.table.shift();
    p.hand.push(card);
    bump(g, { kind: "take", by: p.id, card: card.id });
    log(g, `${p.name} не бьёт и забирает нижнюю карту ${cardName(card)}`);
    return afterMove(g, pi, false);
  }
  throw fail("Неизвестное действие");
}

// «Заметил!» — соперник жмёт на только что положенную карту (только режим без подсказок).
// Косяк: карта возвращается в руку, и каждый соперник скидывает по хуевой.
// Карта честная: обвинённый сам скидывает обвинителю одну карту по хуевой — за напраслину.
function catchWrong(g, ci) {
  if (g.mode !== "hard") throw fail("Ловить можно только в режиме без подсказок");
  if (g.phase !== "fight") throw fail("Сейчас ловить нечего");
  const lp = g.lastPlayed;
  const accuser = g.players[ci];
  if (!lp || lp.checked) throw fail("Поздно — уже сходили дальше");
  if (lp.by === accuser.id) throw fail("Себя ловить нельзя");
  if (accuser.out != null) throw fail("Ты уже вышел из игры");
  const oi = g.players.findIndex((q) => q.id === lp.by);
  const offender = g.players[oi];
  const entry = g.table[g.table.length - 1];
  if (!entry || entry.card.id !== lp.card) throw fail("Поздно — уже сходили дальше");

  if (lp.wrong) {
    g.table.pop();
    offender.hand.push(entry.card);
    g.closing = null; // карта вернулась — на столе снова меньше карт, круг не окончен
    g.pendingOut = null;
    g.lastPlayed = null;
    bump(g, { kind: "catch", wrong: true, by: accuser.id, to: offender.id, card: entry.card.id });
    log(g, `${accuser.name} замечает косяк: ${cardName(entry.card)} не бьёт (положено игроком ${offender.name}). Карта возвращается, остальные скидывают по хуевой`);
    for (const q of active(g)) if (q !== offender) g.penalties.push({ from: q.id, to: offender.id });
    g.afterPenalty = { turn: oi }; // потом косячник ходит заново — и только честно
    g.forceHonest = offender.id;
  } else {
    lp.checked = true;
    bump(g, { kind: "catch", wrong: false, by: accuser.id, to: offender.id, card: entry.card.id });
    if (offender.hand.length < GIVE_MIN) {
      log(g, `${accuser.name} → ${offender.name}: обвинение мимо, карта бьёт честно (с двух карт и меньше по хуевой не скидывают)`);
      return;
    }
    log(g, `${accuser.name} → ${offender.name}: обвинение мимо, карта бьёт честно. За напраслину — карта по хуевой`);
    g.penalties.push({ from: offender.id, to: accuser.id });
    g.afterPenalty = { turn: g.turn };
  }
  nextDebt(g);
}

// Игрок сходил. Если сходили все — круг окончен: стол в биту, новый круг.
function afterMove(g, pi, played) {
  // Страховка от вечной партии: если одна и та же раскладка (у кого какие карты, что на столе, чей ход)
  // повторилась 3 раза — карты просто ходят по кругу, партия «встала». Распиздяй — у кого больше всего карт.
  g.fightActs = (g.fightActs || 0) + 1;
  const sig =
    g.players.map((q) => (q.out == null ? q.hand.map((c) => c.id).sort((a, b) => a - b).join(",") : "-")).join("|") +
    "#" + g.table.map((t) => t.card.id).join(",") + "#" + g.turn;
  g.seen ||= {};
  g.seen[sig] = (g.seen[sig] || 0) + 1;
  if (g.seen[sig] >= STALL_REPEATS || g.fightActs > 1500) {
    const left = active(g).sort((a, b) => b.hand.length + b.closed.length - (a.hand.length + a.closed.length));
    const loser = left[0];
    for (const q of left.slice(1)) {
      q.out = g.finished.length + 1;
      g.finished.push(q.id);
    }
    loser.out = g.players.length;
    g.finished.push(loser.id);
    g.loser = loser.id;
    g.phase = "over";
    g.discard += g.table.length;
    g.table = [];
    log(g, `Партия встала — карты ходят по кругу. По числу карт Распиздяй: ${loser.name}`);
    return;
  }
  // Круг окончен, когда на столе столько карт, сколько игроков в игре (5 игроков — 5 карт).
  // Закрывает стопку тот, кто положил последнюю карту, — нажимает на неё.
  if (played && g.table.length >= active(g).length) {
    const p = g.players[pi];
    // Если положивший выходит (вышел или выйдет после проверки) — новый круг начинает следующий за ним.
    const leaving = p.out != null || g.pendingOut === pi;
    const lead = leaving ? nextActive(g, pi) : pi;
    setTurn(g, lead);
    g.closing = { by: p.id, at: Date.now(), lead };
    log(g, `На столе ${g.table.length} — круг окончен, стопку нужно закрыть`);
    return;
  }
  setTurn(g, nextActive(g, pi));
  if (!g.table.length) log(g, `Стол пуст — ${g.players[g.turn].name} кладёт любую карту`);
}

// ---------- Боты ----------
// Ценность карты для бота: козыри и пики-старшие — дорогие, мелочь — дешёвая.
function worth(c, trump) {
  return c.r + (c.s === trump ? 20 : 0) + (c.s === "S" ? 4 : 0);
}

export function botAction(g, pid) {
  const pi = g.players.findIndex((p) => p.id === pid);
  const p = g.players[pi];
  if (!p || g.phase === "over") return null;
  // Бот, сходивший последним в круге, закрывает стопку. Остальные ждут.
  if (g.closing && g.phase === "fight") {
    const lp = g.lastPlayed;
    if (g.mode === "hard" && lp && lp.wrong && !lp.checked && lp.by !== pid && p.out == null && Math.random() < 0.8) return { action: "catch" };
    return g.closing.by === pid ? { action: "close" } : null;
  }
  if (pi !== g.turn) return null;

  if (g.phase === "draw") {
    if (!g.drawn) {
      // Сначала скинуть свою верхнюю карту сопернику, если подходит (одна остаётся).
      if (p.pile.length >= 2) {
        const mine = top(p.pile);
        const to = g.players
          .filter((q) => q !== p && canStack(g, mine, top(q.pile)))
          .sort((a, b) => a.pile.length - b.pile.length)[0];
        if (to) return { action: "shift", payload: { target: to.id } };
      }
      return { action: "draw" };
    }
    // Выгоднее всего сбросить карту сопернику, у которого карт меньше всех.
    const targets = g.players
      .filter((q) => q !== p && canStack(g, g.drawn, top(q.pile)))
      .sort((a, b) => a.pile.length - b.pile.length);
    if (targets.length) return { action: "place", payload: { target: targets[0].id } };
    if (canStack(g, g.drawn, top(p.pile))) return { action: "place", payload: { target: p.id } };
    return { action: "keep" };
  }

  const trump = g.trump;
  const t = liveTop(g);
  const hand = [...p.hand].sort((a, b) => worth(a, trump) - worth(b, trump));
  // По хуевой бот скидывает самую бесполезную карту.
  if (g.phase === "penalty") return { action: "give", payload: { card: hand[0].id } };
  // Без подсказок бот обычно замечает, если соперник положил карту, которая не бьёт.
  const lp = g.lastPlayed;
  if (g.mode === "hard" && lp && lp.wrong && !lp.checked && lp.by !== pid && Math.random() < 0.8) return { action: "catch" };
  if (!t) {
    // Начинаем круг самой дешёвой картой, козыри — в последнюю очередь.
    return { action: "play", payload: { card: hand[0].id } };
  }
  const options = hand.filter((c) => beats(c, t, trump));
  if (!options.length) return { action: "take" };
  const cheap = options[0];
  // Тратить козырь на мелочь бот не спешит, пока карт много.
  if (cheap.s === trump && t.s !== trump && p.hand.length > 4 && t.r < 10 && Math.random() < 0.45)
    return { action: "take" };
  return { action: "play", payload: { card: cheap.id } };
}

// ---------- То, что видит конкретный игрок ----------
export function view(g, pid) {
  const meIndex = g.players.findIndex((p) => p.id === pid);
  const me = g.players[meIndex];
  const myTurn = meIndex === g.turn && g.phase !== "over";
  const t = liveTop(g);
  const hints = g.mode !== "hard";
  const lp = g.lastPlayed;
  const nameOf = (id) => g.players.find((p) => p.id === id)?.name || "";
  return {
    phase: g.phase,
    startedAt: g.startedAt || 0,
    mode: g.mode || "hints",
    penalties: (g.penalties || []).map((d) => ({ from: d.from, to: d.to, fromName: nameOf(d.from), toName: nameOf(d.to) })),
    deck52: g.deck52,
    deckCount: g.deck.length,
    drawn: g.drawn,
    trump: g.trump,
    turn: g.players[g.turn]?.id,
    turnAt: g.turnAt,
    table: g.table,
    // Круг окончен, стопку надо закрыть. Кто именно должен — не говорим (кроме режима с подсказками).
    closing: g.closing
      ? { warnAt: g.closing.at + CLOSE_GRACE, deadline: g.closing.at + CLOSE_GRACE + CLOSE_WARN, mine: hints && !!me && g.closing.by === me.id }
      : null,
    // Можно нажать «Заметил!» на верхнюю карту стола. Сам факт косяка не раскрываем.
    catchable: g.mode === "hard" && g.phase === "fight" && !!lp && !lp.checked && lp.by !== pid && !!me && me.out == null,
    discard: g.discard,
    finished: g.finished,
    loser: g.loser,
    last: g.last || null,
    log: g.log.slice(-60),
    players: g.players.map((p, i) => ({
      id: p.id,
      name: p.name,
      bot: p.bot,
      avatar: p.avatar || { ch: i % CHARACTER_COUNT, color: i % AVATAR_COLORS.length },
      out: p.out,
      closed: p.closed.length,
      pileTop: top(p.pile) || null,
      pileCount: p.pile.length,
      handCount: p.hand.length,
      // Можно ли положить вытянутую карту на эту стопку. Без подсказок не отдаём — чтобы не подглядеть.
      canPlace: hints && !!g.drawn && canStack(g, g.drawn, top(p.pile)),
      // Можно ли переложить сюда мою верхнюю карту (подсказка; без подсказок не отдаём).
      canShift:
        hints && g.phase === "draw" && myTurn && !g.drawn && !!me && me !== p && me.pile.length >= 2 && canStack(g, top(me.pile), top(p.pile)),
    })),
    mustBeHonest: !!me && g.forceHonest === me.id,
    hand: me
      ? me.hand.map((c) => ({ ...c, ok: (hints || g.forceHonest === me.id) && myTurn && g.phase === "fight" && (!t || beats(c, t, g.trump)) }))
      : null,
  };
}
