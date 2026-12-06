// «БАБАХ!» — чистая логика игры (браузер и сервер).
//
// Хомяки-подрывники. В колоде лежат Петарды (на одну меньше, чем игроков).
// В свой ход играешь сколько угодно карт, потом тянешь одну из колоды.
// Вытянул Петарду: есть Ведро воды — тушишь и тайком прячешь Петарду обратно в колоду; нет — БАБАХ, ты выбыл.
// Кто остался один — победил.

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const NOPE_MS = 3500; // сколько секунд можно ответить «Ни фига!» после сыгранной карты
export const HAND_SIZE = 7;

export const CARDS = {
  bomb: { name: "Петарда", emoji: "🧨", text: "Вытянул — БАБАХ! Если нет Ведра воды, ты выбываешь." },
  defuse: { name: "Ведро воды", emoji: "🪣", text: "Тушит Петарду. Потом тайком прячешь её обратно в колоду." },
  attack: { name: "Наезд", emoji: "😤", text: "Не тянешь карту. Следующий ходит дважды." },
  skip: { name: "Смыться", emoji: "🏃", text: "Заканчиваешь ход, не вытягивая карту." },
  favor: { name: "Дай-ка", emoji: "🤲", text: "Соперник отдаёт тебе карту на свой выбор." },
  shuffle: { name: "Встряска", emoji: "🌀", text: "Перемешай колоду." },
  future: { name: "Подглядеть", emoji: "👀", text: "Посмотри три верхние карты колоды." },
  nope: { name: "Ни фига!", emoji: "✋", text: "Отменяет чужую карту. В любой момент, даже не в свой ход." },
  h1: { name: "Хомяк-обжора", emoji: "🍔", hamster: true, text: "Пара таких — стащи карту у соперника." },
  h2: { name: "Хомяк-качок", emoji: "💪", hamster: true, text: "Пара таких — стащи карту у соперника." },
  h3: { name: "Хомяк-соня", emoji: "😴", hamster: true, text: "Пара таких — стащи карту у соперника." },
  h4: { name: "Хомяк-ниндзя", emoji: "🥷", hamster: true, text: "Пара таких — стащи карту у соперника." },
  h5: { name: "Хомяк-диджей", emoji: "🎧", hamster: true, text: "Пара таких — стащи карту у соперника." },
};
export const ACTIONS = ["attack", "skip", "favor", "shuffle", "future"];
export const cardName = (k) => CARDS[k]?.name || k;

// ---------- Персонажи ----------
export const AVATARS = ["🐹", "🐭", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🐸", "🐵"];
export const AVATAR_COLORS = [
  { name: "Красный", hex: "#e5483a" },
  { name: "Синий", hex: "#3a7be0" },
  { name: "Жёлтый", hex: "#f2b51b" },
  { name: "Зелёный", hex: "#2fa95a" },
  { name: "Фиолетовый", hex: "#9056e0" },
  { name: "Бирюзовый", hex: "#1fb3ad" },
  { name: "Розовый", hex: "#ec4f98" },
  { name: "Оранжевый", hex: "#f2802e" },
  { name: "Небесный", hex: "#5ab0ee" },
  { name: "Графитовый", hex: "#5f646c" },
];
export function validAvatar(a) {
  return a && Number.isInteger(a.ch) && Number.isInteger(a.color) && a.ch >= 0 && a.ch < AVATARS.length && a.color >= 0 && a.color < AVATAR_COLORS.length;
}
export function freeAvatar(taken, wanted) {
  const chs = new Set(taken.map((a) => a?.ch));
  const cols = new Set(taken.map((a) => a?.color));
  const pick = (want, used, n) => {
    if (Number.isInteger(want) && !used.has(want)) return want;
    const free = Array.from({ length: n }, (_, i) => i).filter((i) => !used.has(i));
    return free.length ? free[rnd(free.length)] : rnd(n);
  };
  return { ch: pick(wanted?.ch, chs, AVATARS.length), color: pick(wanted?.color, cols, AVATAR_COLORS.length) };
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
const fail = (msg) => Object.assign(Error(msg), { user: true });
function log(g, text) {
  g.seq = (g.seq || 0) + 1;
  g.log.push({ id: g.seq, text });
  if (g.log.length > 80) g.log.splice(0, g.log.length - 80);
}
export function note(g, text) {
  log(g, text);
}
function bump(g, extra = {}) {
  g.act = (g.act || 0) + 1;
  g.last = { n: g.act, ...extra };
}
const alive = (g) => g.players.filter((p) => !p.out);
function nextAlive(g, from) {
  const n = g.players.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (!g.players[i].out) return i;
  }
  return from;
}
// Колода: верх — конец массива.
const topCards = (g, n) => g.deck.slice(-n).reverse();

// ---------- Партия ----------
export function newGame(seats, { dealer } = {}) {
  const n = seats.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw Error(`Нужно от ${MIN_PLAYERS} до ${MAX_PLAYERS} игроков`);
  const avatars = [];
  for (const s of seats) avatars.push(validAvatar(s.avatar) ? s.avatar : freeAvatar(avatars));
  let id = 1;
  const make = (k, count) => Array.from({ length: count }, () => ({ id: id++, k }));
  // Колода как в классике, а на 5–6 игроков — побольше действий.
  const big = n >= 5 ? 2 : 1;
  const base = shuffle([
    ...make("attack", 4 * big), ...make("skip", 4 * big), ...make("favor", 4 * big),
    ...make("shuffle", 4 * big), ...make("future", 5 * big), ...make("nope", 5 * big),
    ...["h1", "h2", "h3", "h4", "h5"].flatMap((k) => make(k, 4 * big)),
  ]);
  const players = seats.map((s, i) => ({ id: s.id, name: s.name, bot: !!s.bot, avatar: avatars[i], hand: [], out: null }));
  for (const p of players) {
    p.hand = base.splice(-HAND_SIZE, HAND_SIZE);
    p.hand.push(...make("defuse", 1));
  }
  const extraDefuse = Math.max(0, Math.min(2, 6 - n));
  const deck = shuffle([...base, ...make("bomb", n - 1), ...make("defuse", extraDefuse)]);
  const g = {
    v: 1,
    startedAt: Date.now(),
    players,
    deck,
    discard: [],
    dealer: Number.isInteger(dealer) ? dealer % n : rnd(n),
    turnsLeft: 1,
    attacked: false,
    phase: "play",
    pending: null, // сыгранная карта, на которую ещё можно ответить «Ни фига!»
    favor: null, // { from, to } — кто кому отдаёт карту
    defuse: null, // { by, card } — кто прячет Петарду
    peek: null, // { by, ids } — кто подглядел три верхние
    finished: [],
    winner: null,
    log: [],
    seq: 0,
    act: 0,
  };
  g.turn = (g.dealer + 1) % n;
  g.turnAt = Date.now();
  log(g, `Раздача: по ${HAND_SIZE} карт и Ведру воды. В колоде ${n - 1} ${n - 1 === 1 ? "Петарда" : n - 1 < 5 ? "Петарды" : "Петард"}. Ходит ${g.players[g.turn].name}`);
  return g;
}

function setTurn(g, i) {
  g.turn = i;
  g.turnAt = Date.now();
}

// Один ход закончен: если ходов не осталось — ход переходит дальше.
function endOneTurn(g) {
  const p = g.players[g.turn];
  if (g.peek?.by === p.id) g.peek = null;
  g.turnsLeft--;
  g.botActs = 0;
  if (g.turnsLeft > 0 && !p.out) {
    log(g, `${p.name} ходит ещё раз (осталось ходов: ${g.turnsLeft})`);
    g.turnAt = Date.now();
    return;
  }
  g.turnsLeft = 1;
  g.attacked = false;
  setTurn(g, nextAlive(g, g.turn));
}

function knockOut(g, p) {
  p.out = alive(g).length; // место считаем с конца
  g.finished.unshift(p.id);
  if (alive(g).length === 1) {
    const w = alive(g)[0];
    w.out = 1;
    g.winner = w.id;
    g.finished.unshift(w.id);
    g.phase = "over";
    g.pending = null;
    log(g, `${w.name} — последний выживший. Победа!`);
  }
}

// Применить карту, на которую никто не ответил «Ни фига!» (или ответили чётное число раз).
function resolve(g) {
  const pd = g.pending;
  g.pending = null;
  const by = g.players.find((q) => q.id === pd.by);
  if (pd.nopes % 2 === 1) {
    log(g, `«${cardName(pd.kind === "pair" || pd.kind === "triple" ? pd.cardKind : pd.kind)}» отменена — «Ни фига!»`);
    bump(g, { kind: "noped", by: pd.by });
    return;
  }
  const target = g.players.find((q) => q.id === pd.target);
  switch (pd.kind) {
    case "attack": {
      const carry = 0; // как написано на карте: следующий ходит ровно дважды, ходы не копятся
      if (g.peek?.by === by.id) g.peek = null;
      const nxt = nextAlive(g, g.turn);
      setTurn(g, nxt);
      g.turnsLeft = carry + 2;
      g.attacked = true;
      g.botActs = 0;
      log(g, `Наезд! ${g.players[nxt].name}: ходов подряд — ${g.turnsLeft}`);
      break;
    }
    case "skip":
      log(g, `${by.name} смывается без карты`);
      endOneTurn(g);
      break;
    case "shuffle":
      shuffle(g.deck);
      g.peek = null;
      log(g, "Колода перемешана");
      break;
    case "future":
      g.peek = { by: by.id, ids: topCards(g, 3).map((c) => c.id) };
      log(g, `${by.name} подглядывает три верхние карты`);
      break;
    case "favor":
      if (!target || target.out || !target.hand.length) {
        log(g, `У игрока ${target?.name} нечего отдать`);
        break;
      }
      g.phase = "favor";
      g.favor = { from: target.id, to: by.id };
      g.favorAt = Date.now();
      log(g, `${target.name} выбирает, какую карту отдать игроку ${by.name}`);
      break;
    case "pair": {
      if (!target || target.out || !target.hand.length) {
        log(g, `У игрока ${target?.name} нечего стащить`);
        break;
      }
      const [card] = target.hand.splice(rnd(target.hand.length), 1);
      by.hand.push(card);
      bump(g, { kind: "steal", by: target.id, to: by.id, card: card.id });
      log(g, `${by.name} тащит у игрока ${target.name} случайную карту`);
      break;
    }
    case "triple": {
      const at = target ? target.hand.findIndex((c) => c.k === pd.named) : -1;
      if (at < 0) {
        log(g, `У игрока ${target?.name} нет карты «${cardName(pd.named)}»`);
        break;
      }
      const [card] = target.hand.splice(at, 1);
      by.hand.push(card);
      bump(g, { kind: "steal", by: target.id, to: by.id, card: card.id });
      log(g, `${target.name} отдаёт «${cardName(pd.named)}» игроку ${by.name}`);
      break;
    }
  }
}

// Окно «Ни фига!» истекло — применяем карту. Вызывается таймером (сервер или браузер).
export function resolvePending(g, now = Date.now()) {
  if (!g.pending || g.phase === "over") return false;
  if (now - g.pending.at < NOPE_MS - 50) return false;
  resolve(g);
  return true;
}

// ---------- Действия ----------
export function act(g, pid, action, payload = {}) {
  const pi = g.players.findIndex((p) => p.id === pid);
  if (pi < 0) throw fail("Вы не участвуете в этой партии");
  const p = g.players[pi];
  if (g.phase === "over") throw fail("Партия окончена");
  if (p.out) throw fail("Ты уже взорвался — смотри, кто победит");

  // «Ни фига!» — в любой момент, пока сыгранная карта не сработала.
  if (action === "nope") {
    if (!g.pending) throw fail("Отменять нечего");
    if (g.pending.by === p.id && g.pending.nopes % 2 === 0) throw fail("Свою же карту отменять незачем");
    const at = p.hand.findIndex((c) => c.k === "nope" && (payload.card == null || c.id === payload.card));
    if (at < 0) throw fail("У тебя нет «Ни фига!»");
    const [card] = p.hand.splice(at, 1);
    g.discard.push(card);
    g.pending.nopes++;
    g.pending.at = Date.now();
    bump(g, { kind: "nope", by: p.id, card: card.id });
    log(g, `${p.name}: «Ни фига!»${g.pending.nopes > 1 ? ` (уже ${g.pending.nopes}-е)` : ""}`);
    return;
  }

  if (g.phase === "favor") {
    if (action !== "give") throw fail("Ждём, пока отдадут карту");
    if (g.favor.from !== p.id) throw fail("Сейчас карту отдаёт другой игрок");
    const at = p.hand.findIndex((c) => c.id === payload.card);
    if (at < 0) throw fail("Выбери карту из своей руки");
    const to = g.players.find((q) => q.id === g.favor.to);
    const [card] = p.hand.splice(at, 1);
    to.hand.push(card);
    bump(g, { kind: "give", by: p.id, to: to.id, card: card.id });
    log(g, `${p.name} отдаёт карту игроку ${to.name}`);
    g.favor = null;
    g.phase = "play";
    return;
  }

  if (pi !== g.turn) throw fail("Сейчас не твой ход");

  if (g.phase === "defuse") {
    if (action !== "insert") throw fail("Спрячь Петарду обратно в колоду");
    const len = g.deck.length;
    let pos = Number(payload.pos);
    if (!Number.isInteger(pos) || pos < 0 || pos > len) pos = rnd(len + 1); // «куда-нибудь»
    g.deck.splice(len - pos, 0, g.defuse.card);
    g.defuse = null;
    g.phase = "play";
    g.peek = null;
    bump(g, { kind: "insert", by: p.id });
    log(g, `${p.name} тайком прячет Петарду обратно в колоду`);
    endOneTurn(g);
    return;
  }

  if (g.pending) throw fail("Подожди — сыгранная карта ещё не сработала");

  if (action === "draw") {
    if (!g.deck.length) {
      log(g, "Колода пуста — ход переходит");
      endOneTurn(g);
      return;
    }
    const card = g.deck.pop();
    if (g.peek?.by === p.id) g.peek.ids = g.peek.ids.filter((x) => x !== card.id);
    if (card.k === "bomb") {
      const d = p.hand.findIndex((c) => c.k === "defuse");
      if (d >= 0) {
        const [water] = p.hand.splice(d, 1);
        g.discard.push(water);
        g.phase = "defuse";
        g.defuse = { by: p.id, card };
        g.turnAt = Date.now();
        bump(g, { kind: "defused", by: p.id, card: card.id });
        log(g, `${p.name} тянет Петарду — и заливает её Ведром воды! Теперь прячет её обратно`);
        return;
      }
      g.discard.push(card);
      bump(g, { kind: "boom", by: p.id, card: card.id });
      log(g, `БАБАХ! ${p.name} взрывается на Петарде`);
      g.discard.push(...p.hand); // карты взорвавшегося уходят в сброс
      p.hand = [];
      knockOut(g, p);
      if (g.phase === "over") return;
      g.turnsLeft = 1;
      g.attacked = false;
      g.peek = null;
      setTurn(g, nextAlive(g, pi));
      return;
    }
    p.hand.push(card);
    bump(g, { kind: "draw", by: p.id, card: card.id });
    log(g, `${p.name} тянет карту`);
    endOneTurn(g);
    return;
  }

  if (action === "play") {
    const ids = [...new Set(Array.isArray(payload.cards) ? payload.cards : [payload.card])].filter((x) => x != null);
    const cards = ids.map((id) => p.hand.find((c) => c.id === id));
    if (!cards.length || cards.some((c) => !c)) throw fail("Выбери карты из своей руки");
    const kinds = new Set(cards.map((c) => c.k));
    let kind;
    if (cards.length === 1) {
      const k = cards[0].k;
      if (k === "nope") throw fail("«Ни фига!» играют в ответ на чужую карту");
      if (k === "defuse") throw fail("Ведро воды сработает само, когда вытянешь Петарду");
      if (CARDS[k].hamster) throw fail("Один хомяк ничего не делает — нужна пара одинаковых");
      kind = k;
    } else if (!CARDS[cards[0].k].hamster) throw fail("Парой и тройкой играют только хомяков. Карту действия сыграй одну");
    else if (kinds.size === 1 && cards.length === 2) kind = "pair";
    else if (kinds.size === 1 && cards.length === 3) kind = "triple";
    else throw fail("Вместе можно сыграть только 2 или 3 одинаковых хомяка");
    const needsTarget = kind === "favor" || kind === "pair" || kind === "triple";
    let target = null;
    if (needsTarget) {
      target = g.players.find((q) => q.id === payload.target);
      if (!target || target === p || target.out) throw fail("Выбери соперника");
    }
    if (kind === "triple" && !CARDS[payload.named]) throw fail("Назови карту, которую хочешь получить");
    p.hand = p.hand.filter((c) => !cards.includes(c));
    g.discard.push(...cards);
    const cardKind = cards[0].k;
    g.pending = { kind, cardKind, by: p.id, target: target?.id || null, named: payload.named || null, nopes: 0, at: Date.now() };
    g.botActs = (g.botActs || 0) + 1;
    bump(g, { kind: "play", by: p.id, card: cards[cards.length - 1].id, count: cards.length });
    const what =
      kind === "pair" ? `пару «${cardName(cardKind)}» против игрока ${target.name}` :
      kind === "triple" ? `три «${cardName(cardKind)}» — требует у игрока ${target.name} «${cardName(payload.named)}»` :
      kind === "favor" ? `«Дай-ка» на игрока ${target.name}` : `«${cardName(kind)}»`;
    log(g, `${p.name} играет ${what}`);
    return;
  }
  throw fail("Неизвестное действие");
}

// ---------- Боты ----------
const VALUE = { defuse: 100, nope: 40, attack: 30, skip: 28, future: 20, shuffle: 18, favor: 16, h1: 5, h2: 5, h3: 5, h4: 5, h5: 5 };

// Хочет ли бот сказать «Ни фига!» на текущую карту.
export function botWantsNope(g, pid) {
  const p = g.players.find((q) => q.id === pid);
  const pd = g.pending;
  if (!p || p.out || !pd || !p.hand.some((c) => c.k === "nope")) return false;
  const againstMe =
    pd.target === pid || (pd.kind === "attack" && g.players[nextAlive(g, g.turn)]?.id === pid && pd.by !== pid);
  const myActionNoped = pd.by === pid && pd.nopes % 2 === 1;
  if (pd.by === pid && pd.nopes % 2 === 0) return false;
  if (againstMe && pd.nopes % 2 === 0) return Math.random() < 0.7;
  if (myActionNoped) return Math.random() < 0.5;
  return false;
}

export function botAction(g, pid) {
  const pi = g.players.findIndex((q) => q.id === pid);
  const p = g.players[pi];
  if (!p || p.out || g.phase === "over") return null;
  if (g.phase === "favor") {
    if (g.favor.from !== pid) return null;
    const worst = [...p.hand].sort((a, b) => VALUE[a.k] - VALUE[b.k])[0];
    return { action: "give", payload: { card: worst.id } };
  }
  if (pi !== g.turn) return null;
  if (g.phase === "defuse") {
    // Прячем поближе к верху — пусть рванёт у следующего.
    const len = g.deck.length;
    return { action: "insert", payload: { pos: Math.random() < 0.5 ? Math.min(len, rnd(3)) : rnd(len + 1) } };
  }
  if (g.pending) return null;
  const has = (k) => p.hand.find((c) => c.k === k);
  const acts = g.botActs || 0;
  const knownTop = g.peek?.by === pid && g.peek.ids.length ? g.deck.find((c) => c.id === g.peek.ids[0]) : null;
  const hasDefuse = !!has("defuse");
  const rich = g.players.filter((q) => q !== p && !q.out).sort((a, b) => b.hand.length - a.hand.length)[0];
  // Сверху Петарда — уходим от неё.
  if (knownTop?.k === "bomb") {
    for (const k of ["attack", "skip", "shuffle"]) if (has(k)) return { action: "play", payload: { cards: [has(k).id] } };
  }
  if (acts < 3) {
    // На нас наехали — отбиваемся.
    if (g.turnsLeft > 1 && has("attack") && Math.random() < 0.6) return { action: "play", payload: { cards: [has("attack").id] } };
    // Опасно (мало карт в колоде и нет ведра) — подглядим.
    if (!knownTop && has("future") && (Math.random() < 0.25 || (!hasDefuse && Math.random() < 0.5)))
      return { action: "play", payload: { cards: [has("future").id] } };
    // Пара хомяков — стащим у самого богатого.
    const counts = {};
    for (const c of p.hand) if (CARDS[c.k].hamster) (counts[c.k] ||= []).push(c.id);
    const pair = Object.values(counts).find((l) => l.length >= 2);
    if (pair && rich?.hand.length && Math.random() < 0.6) return { action: "play", payload: { cards: pair.slice(0, 2), target: rich.id } };
    if (has("favor") && rich?.hand.length && Math.random() < 0.3) return { action: "play", payload: { cards: [has("favor").id], target: rich.id } };
    if (!hasDefuse && g.deck.length < 8 && (has("skip") || has("attack")) && Math.random() < 0.5)
      return { action: "play", payload: { cards: [(has("skip") || has("attack")).id] } };
  }
  return { action: "draw" };
}

// ---------- Что видит игрок ----------
export function view(g, pid) {
  const me = g.players.find((p) => p.id === pid);
  const myTurn = !!me && g.players[g.turn]?.id === pid && g.phase !== "over";
  const byId = (id) => g.deck.find((c) => c.id === id);
  return {
    phase: g.phase,
    startedAt: g.startedAt,
    turn: g.players[g.turn]?.id,
    turnAt: g.turnAt,
    turnsLeft: g.turnsLeft,
    deckCount: g.deck.length,
    discardTop: g.discard[g.discard.length - 1] || null,
    discardCount: g.discard.length,
    pending: g.pending ? { ...g.pending, deadline: g.pending.at + NOPE_MS } : null,
    favor: g.favor,
    defusing: g.defuse ? g.defuse.by : null,
    peek: g.peek && g.peek.by === pid ? g.peek.ids.map(byId).filter(Boolean) : null,
    finished: g.finished,
    winner: g.winner,
    last: g.last || null,
    log: g.log.slice(-60),
    players: g.players.map((p) => ({ id: p.id, name: p.name, bot: p.bot, avatar: p.avatar, count: p.hand.length, out: p.out })),
    hand: me ? me.hand : null,
    myTurn,
  };
}
