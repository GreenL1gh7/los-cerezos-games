// «БАБАХ!» — интерфейс. С ботами всё считается в браузере, онлайн — на сервере (/api/babah).
import {
  newGame, act, botAction, botWantsNope, resolvePending, view, freeAvatar, validAvatar,
  CARDS, AVATARS, AVATAR_COLORS, MAX_PLAYERS, NOPE_MS, cardName,
} from "./babah-game.mjs";
import { CARD_ART, CARD_BACK } from "./babah-art.mjs";

const API = "/api/babah";
const TITLE = "БАБАХ!";
const PRACTICE_BOTS = ["Щекастик", "Зёрнышко", "Фитилёк", "Пушок", "Семечка"];

const $ = (sel, root = document) => root.querySelector(sel);
const app = $("#app");
const dlg = $("#dlg");
const fxLayer = $("#fx");

const store = {
  get(k) {
    try { return JSON.parse(localStorage.getItem("babah:" + k)); } catch { return null; }
  },
  set(k, v) {
    try { localStorage.setItem("babah:" + k, JSON.stringify(v)); } catch {}
  },
  del(k) {
    try { localStorage.removeItem("babah:" + k); } catch {}
  },
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function plural(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
const cardsWord = (n) => `${n} ${plural(n, "карта", "карты", "карт")}`;

// ---------- Настройки и звуки (синтезируются в браузере, файлов не нужно) ----------
const settings = { sound: true, ...(store.get("settings") || {}) };
const saveSettings = () => store.set("settings", settings);
let audioCtx = null;
function ctxA() {
  audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}
function tone(freqs, type = "square", len = 0.15, vol = 0.07) {
  if (!settings.sound) return;
  try {
    const c = ctxA();
    const t0 = c.currentTime;
    freqs.forEach((f, i) => {
      const o = c.createOscillator();
      const gn = c.createGain();
      o.type = type;
      o.frequency.value = f;
      const t = t0 + i * len * 0.8;
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(gn).connect(c.destination);
      o.start(t);
      o.stop(t + len + 0.02);
    });
  } catch {}
}
// Шум: взрыв (низкий, долгий) или «пшшш» (высокий, короткий).
function noise(kind) {
  if (!settings.sound) return;
  try {
    const c = ctxA();
    const len = kind === "boom" ? 1.3 : 0.7;
    const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, kind === "boom" ? 2 : 1.2);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = kind === "boom" ? "lowpass" : "highpass";
    f.frequency.value = kind === "boom" ? 600 : 2500;
    const gn = c.createGain();
    gn.gain.value = kind === "boom" ? 0.9 : 0.25;
    src.connect(f).connect(gn).connect(c.destination);
    src.start();
  } catch {}
}
const chime = () => tone([523, 784], "triangle", 0.16, 0.09);

const S = {
  screen: "home",
  name: store.get("name") || "",
  avatar: validAvatar(store.get("avatar")) ? store.get("avatar") : freeAvatar([]),
  room: null,
  key: null,
  data: null,
  peek: null,
  skew: 0,
  practice: null, // { g, bots, wins }
  busy: false,
  sel: [], // выбранные карты в руке
  aiming: false, // выбираем соперника для «Дай-ка» / пары / тройки
  prevKey: null,
  prevAct: null,
  resultShown: null,
  wasMyTurn: false,
  turnStart: 0,
  defuseAsked: null,
};

// ---------- Значки шапки ----------
const ICON = {
  theme: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M10.3 3h3.4l.5 2.4 1.9.8 2-1.4 2.4 2.4-1.4 2 .8 1.9 2.4.5v3.4l-2.4.5-.8 1.9 1.4 2-2.4 2.4-2-1.4-1.9.8-.5 2.4h-3.4l-.5-2.4-1.9-.8-2 1.4-2.4-2.4 1.4-2-.8-1.9L3 13.7v-3.4l2.4-.5.8-1.9-1.4-2 2.4-2.4 2 1.4 1.9-.8z"/><circle cx="12" cy="12" r="3"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 5.5q4.5-2 9 1 4.5-3 9-1v13q-4.5-2-9 1-4.5-3-9-1z"/><path d="M12 6.5v13"/></svg>',
  exit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4H5v16h9M10 12h10M16.5 8.5 20 12l-3.5 3.5"/></svg>',
};
function hbtn(action, label, icon, title = label) {
  return `<button class="quiet hb" data-do="${action}" title="${title}" aria-label="${label}">${icon}<span class="lbl">${label}</span></button>`;
}
function header(tag = "", exit = "", inGame = false) {
  return `<header class="bar"><div class="bar-in">
    <span data-platform-nav="babah"></span>
    <button class="brand" data-do="home" title="Главное меню"><span class="mark">🧨</span><span class="brand-text">${TITLE}</span></button>
    ${tag ? `<span class="tag">${tag}</span>` : ""}
    <span class="grow"></span>
    ${exit}
    ${hbtn("settings", "Настройки", ICON.gear)}
    ${inGame ? hbtn("history", "Ходы", ICON.list, "Кто как походил") : ""}
    ${hbtn("rules", "Правила", ICON.book)}
    <button class="quiet icon" id="themeToggle" title="Сменить тему" aria-label="Сменить тему">${ICON.theme}</button>
  </div></header>`;
}

// ---------- Карты и персонажи ----------
function cardHtml(c, { cls = "", button = false, attrs = "" } = {}) {
  const info = CARDS[c.k];
  const tag = button ? "button" : "div";
  const art = CARD_ART[c.k] || "";
  return `<${tag} class="card k-${c.k} ${info.hamster ? "hamster" : ""} ${cls}" data-cid="${c.id}" title="${esc(info.name)} — ${esc(info.text)}" ${attrs}>
    <span class="c-title">${esc(info.name)}</span>
    <span class="c-art">${art}</span>
    <span class="c-text">${esc(info.text)}</span>
  </${tag}>`;
}
// У маленьких рубашек (веер соперника) — упрощённый рисунок, у больших — полный.
const backHtml = (cls = "") => `<div class="card back ${cls}">${/\bxs\b/.test(cls) ? "" : CARD_BACK}</div>`;
// Своя аватарка из профиля платформы (если есть — выбирать персонажа не нужно).
const profileFace = () => {
  try {
    return localStorage.getItem("msc:profile-avatar");
  } catch {
    return null;
  }
};
function avatarHtml(a, cls = "") {
  // Личная аватарка и значки игрока из профиля платформы (если есть) — см. /platform/profile.mjs.
  const key = `av:${a?.ch}:${a?.color}`;
  const face = window.lcFaces?.[key];
  const html = face ? `<span class="ava ${cls}"><img src="${esc(face)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block"></span>` : gameAvatarHtml(a, cls);
  return window.lcMedals ? window.lcMedals(key, html) : html;
}

function gameAvatarHtml(a, cls = "") {
  const col = AVATAR_COLORS[a?.color] || AVATAR_COLORS[0];
  return `<span class="ava ${cls}" style="--ac:${col.hex}">${AVATARS[a?.ch] || AVATARS[0]}</span>`;
}
function avatarPicker(sel, taken = []) {
  if (profileFace()) return `<p class="muted">Вместо хомяка за столом будет ваша аватарка из профиля.</p>`;
  const usedCh = new Set(taken.map((a) => a?.ch));
  const usedCol = new Set(taken.map((a) => a?.color));
  return `<div class="picker">
    <div class="pick-label">Персонаж</div>
    <div class="pick-chars">${AVATARS.map(
      (e, i) => `<button class="pick-ch ${sel.ch === i ? "on" : ""}" data-do="avChar" data-i="${i}" ${usedCh.has(i) ? "disabled" : ""} aria-pressed="${sel.ch === i}">${avatarHtml({ ch: i, color: sel.color })}</button>`,
    ).join("")}</div>
    <div class="pick-label">Цвет</div>
    <div class="pick-colors">${AVATAR_COLORS.map(
      (c, i) => `<button class="pick-col ${sel.color === i ? "on" : ""}" style="--ac:${c.hex}" data-do="avColor" data-i="${i}" ${usedCol.has(i) ? "disabled" : ""} title="${c.name}" aria-label="${c.name}"></button>`,
    ).join("")}</div>
  </div>`;
}

// ---------- Экраны ----------
function render() {
  document.title = TITLE;
  if (S.screen === "home") return renderHome();
  if (S.screen === "join") return renderJoin();
  if (S.screen === "practice") return renderTable(practiceCtx());
  if (S.screen === "online") {
    const d = S.data;
    if (!d) {
      app.innerHTML = header(`Комната ${esc(S.room)}`) + `<main class="center-msg"><p>Подключаемся…</p></main>`;
      return;
    }
    if (!d.game) return renderLobby(d);
    return renderTable(onlineCtx(d));
  }
}

function renderHome() {
  closeDialog("result");
  const saved = store.get("practice");
  const canResume = saved?.g && saved.g.phase !== "over";
  const demo = [{ id: -1, k: "bomb" }, { id: -2, k: "defuse" }, { id: -3, k: "nope" }, { id: -4, k: "h4" }];
  app.innerHTML =
    header() +
    `<main class="home">
      <section class="hero">
        <div class="hero-text">
          <h1>${TITLE}</h1>
          <p>Хомяки-подрывники и колода с Петардами. Тяни карты по очереди — вытянул Петарду без Ведра воды, и <b>БАБАХ</b>, ты выбыл.
          Наезжай, смывайся, подглядывай и говори «Ни фига!». Последний целый хомяк побеждает. 2–6 игроков.</p>
        </div>
        <div class="hero-cards">${demo.map((c, i) => `<div class="hc" style="--i:${i}">${cardHtml(c)}</div>`).join("")}</div>
      </section>
      <section class="panel me-setup">
        <label class="field name-field">Ваше имя
          <input id="nameInput" maxlength="20" autocomplete="nickname" placeholder="Как вас называть?" value="${esc(S.name)}" />
        </label>
        ${avatarPicker(S.avatar)}
      </section>
      <div class="modes">
        <section class="panel">
          <h2>С друзьями онлайн</h2>
          <p class="muted">Создайте комнату и отправьте ссылку. Пустые места можно занять ботами.</p>
          <button class="btn primary" data-do="create">Создать комнату</button>
          <div class="join-row">
            <input id="codeInput" maxlength="6" placeholder="Код комнаты" autocapitalize="characters" spellcheck="false" />
            <button class="btn" data-do="joinCode">Войти</button>
          </div>
        </section>
        <section class="panel">
          <h2>С ботами</h2>
          <p class="muted">Играется прямо в браузере, без интернета.</p>
          <label class="field">Ботов
            <select id="botsSel">${Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => i + 1).map((n) => `<option ${n === 2 ? "selected" : ""}>${n}</option>`).join("")}</select>
          </label>
          <button class="btn primary" data-do="practice">Играть с ботами</button>
          ${canResume ? `<button class="btn" data-do="resume">Продолжить партию</button>` : ""}
        </section>
      </div>
    </main>`;
}

function renderJoin() {
  const taken = (S.peek?.seats || []).map((s) => s.avatar);
  if (taken.some((a) => a?.ch === S.avatar.ch || a?.color === S.avatar.color)) S.avatar = freeAvatar(taken, S.avatar);
  app.innerHTML =
    header(`Комната ${esc(S.room)}`) +
    `<main class="home narrow">
      <section class="panel me-setup">
        <h2>Вход в комнату <code>${esc(S.room)}</code></h2>
        ${S.peek?.game ? `<p class="wait">Там уже идёт партия — войти можно, когда хозяин вернётся в комнату.</p>` : ""}
        <label class="field">Ваше имя
          <input id="nameInput" maxlength="20" autocomplete="nickname" placeholder="Как вас называть?" value="${esc(S.name)}" />
        </label>
        ${avatarPicker(S.avatar, taken)}
        <button class="btn primary" data-do="joinRoom">Войти</button>
        <button class="btn" data-do="home">В главное меню</button>
      </section>
    </main>`;
}

const winsLine = (wins, id) => (wins?.[id] ? ` <em class="wins">🏆×${wins[id]}</em>` : "");

function renderLobby(d) {
  closeDialog("result");
  const isHost = d.you === d.host;
  const link = `${location.origin}${location.pathname}?room=${d.room}`;
  const mine = d.seats.find((s) => s.id === d.you);
  const taken = d.seats.filter((s) => s.id !== d.you).map((s) => s.avatar);
  app.innerHTML =
    header(`Комната ${esc(d.room)}`) +
    `<main class="home lobby-grid">
      <section class="panel lobby">
        <h2>Комната <code class="code">${esc(d.room)}</code></h2>
        <p class="muted">Отправьте друзьям ссылку — они войдут, указав имя.</p>
        <div class="join-row"><input readonly id="linkInput" value="${esc(link)}" /><button class="btn" data-do="copy">Копировать</button></div>
        <h3>Игроки ${d.seats.length}/${MAX_PLAYERS}</h3>
        <ul class="seats">${d.seats
          .map(
            (s) => `<li>${avatarHtml(s.avatar)}<span class="grow">${esc(s.name)}${s.bot ? " <em>· бот</em>" : ""}${s.id === d.you ? " <em>(вы)</em>" : ""}${s.id === d.host ? " <em>· хозяин</em>" : ""}${winsLine(d.wins, s.id)}</span>
              ${isHost && s.id !== d.host ? `<button class="quiet" data-do="kick" data-id="${s.id}">Убрать</button>` : ""}</li>`,
          )
          .join("")}</ul>
        ${
          isHost
            ? `<button class="btn" data-do="addBot" ${d.seats.length >= MAX_PLAYERS ? "disabled" : ""}>+ Добавить бота</button>
              <button class="btn primary" data-do="start" ${d.seats.length < 2 ? "disabled" : ""}>Начать игру</button>`
            : `<p class="wait">Ждём, пока хозяин начнёт игру…</p>`
        }
        <button class="btn" data-do="leave">Выйти из комнаты</button>
      </section>
      ${mine ? `<section class="panel"><h2>Ваш персонаж</h2>${avatarPicker(mine.avatar || S.avatar, taken)}</section>` : ""}
    </main>`;
}

// Пришли личные аватарки игроков из профиля платформы — перерисовать.
addEventListener("lc:faces", () => render());

function practiceCtx() {
  return { G: view(S.practice.g, "me"), you: "me", host: "me", online: false, key: "practice", tag: "С ботами", wins: S.practice.wins || {} };
}
function onlineCtx(d) {
  return { G: d.game, you: d.you, host: d.host, online: true, key: d.room, tag: `Комната ${esc(d.room)}`, wins: d.wins || {}, turnMs: d.turnMs };
}
function seatOrder(G, you) {
  const i = G.players.findIndex((p) => p.id === you);
  return i < 0 ? G.players : [...G.players.slice(i + 1), ...G.players.slice(0, i)];
}

// Что выбрано в руке и что этим можно сыграть.
function selectionKind(G) {
  const cards = S.sel.map((id) => G.hand.find((c) => c.id === id)).filter(Boolean);
  if (!cards.length) return null;
  const kinds = new Set(cards.map((c) => c.k));
  if (cards.length === 1) {
    const k = cards[0].k;
    if (k === "nope" || k === "defuse" || CARDS[k].hamster) return { bad: true, k };
    return { kind: k, needsTarget: k === "favor" };
  }
  if (!CARDS[cards[0].k].hamster) return { bad: true };
  if (kinds.size === 1 && cards.length === 2) return { kind: "pair", needsTarget: true };
  if (kinds.size === 1 && cards.length === 3) return { kind: "triple", needsTarget: true };
  return { bad: true };
}

function renderTable(ctx) {
  window.dispatchEvent(new CustomEvent("lc:game", { detail: { game: "babah", key: ctx.key, you: ctx.you, view: ctx.G } })); // достижения и аватарки платформы
  const { G, you } = ctx;
  const me = G.players.find((p) => p.id === you);
  const current = G.players.find((p) => p.id === G.turn);
  const over = G.phase === "over";
  const myTurn = !over && G.turn === you && !me?.out;
  const canPlay = myTurn && G.phase === "play" && !G.pending;
  if (!canPlay) {
    S.sel = [];
    S.aiming = false;
  } else S.sel = S.sel.filter((id) => G.hand.some((c) => c.id === id));
  const selKind = canPlay ? selectionKind(G) : null;
  if (!selKind?.needsTarget) S.aiming = false;
  const giving = G.phase === "favor" && G.favor?.from === you;

  // Перед перерисовкой — где были карты (для анимации полёта).
  const moved = S.prevKey === ctx.key && G.last && S.prevAct !== G.last.n ? G.last : null;
  const old = moved ? snapshot(you) : null;

  // Мой ход начался — звук и вспышка.
  if (myTurn && !S.wasMyTurn) {
    S.turnStart = Date.now();
    chime();
  }
  S.wasMyTurn = myTurn;
  document.title = myTurn ? `🧨 Ваш ход! · ${TITLE}` : TITLE;
  const turnAge = myTurn ? Date.now() - S.turnStart : null;
  const fx = turnAge != null && turnAge < 3000 ? `style="animation-delay:-${turnAge}ms"` : "";

  const opps = seatOrder(G, you).filter((p) => p.id !== you);
  const seatHtml = (p) => {
    const n = Math.min(p.count, 10);
    const aimable = S.aiming && !p.out;
    return `<div class="seat ${p.id === G.turn && !over ? "turn" : ""} ${p.out && p.id !== G.winner ? "is-out" : ""} ${p.id === G.winner ? "winner" : ""} ${aimable ? "aim" : ""}" data-seat="${p.id}" ${aimable ? `data-do="aim" data-id="${p.id}"` : ""}>
      <div class="seat-head">${avatarHtml(p.avatar)}
        <div class="seat-name"><b>${esc(p.name)}</b><small>${p.out ? (p.id === G.winner ? "🏆 победитель" : "💥 взорвался") : cardsWord(p.count)}</small></div>
        ${p.id === G.turn && G.turnsLeft > 1 && !over ? `<span class="turns" title="Ходов подряд">×${G.turnsLeft}</span>` : ""}
      </div>
      <div class="fan">${p.out ? "" : Array.from({ length: n }, () => backHtml("xs")).join("")}${p.count > n ? `<span class="more">+${p.count - n}</span>` : ""}</div>
      <div class="seat-foot">${winsLine(ctx.wins, p.id)}</div>
    </div>`;
  };

  // Подсказка
  let prompt;
  const pd = G.pending;
  if (over) prompt = "Партия окончена";
  else if (!me) prompt = `Ходит ${esc(current?.name)}`;
  else if (me.out && me.id !== G.winner) prompt = "Ты взорвался 💥 — смотри, кто победит";
  else if (giving) prompt = `Отдай карту игроку ${esc(G.players.find((p) => p.id === G.favor.to)?.name)} — нажми на неё`;
  else if (G.phase === "favor") prompt = `${esc(G.players.find((p) => p.id === G.favor.from)?.name)} выбирает, какую карту отдать…`;
  else if (G.phase === "defuse") prompt = myTurn ? "Спрячь Петарду обратно в колоду" : `${esc(current?.name)} прячет Петарду обратно в колоду…`;
  else if (pd) prompt = pd.by === you ? (pd.nopes % 2 ? "Твою карту отменили — можно ответить «Ни фига!»" : "Ждём — вдруг скажут «Ни фига!»") : "Можно ответить «Ни фига!»";
  else if (!myTurn) prompt = `Ходит ${esc(current?.name)}${G.turnsLeft > 1 ? ` (ходов подряд: ${G.turnsLeft})` : ""}…`;
  else if (S.aiming) prompt = "Выбери соперника — нажми на него";
  else if (S.sel.length === 1) {
    const k = selKind?.k;
    prompt = !selKind?.bad ? "Нажми на карту ещё раз — и она сыграет"
      : CARDS[k]?.hamster ? "Хомяки ходят парой или тройкой — выбери ещё такого же"
      : k === "defuse" ? "Ведро воды сработает само, когда вытянешь Петарду"
      : "«Ни фига!» кидают в ответ на чужую карту";
  } else if (selKind?.bad) prompt = "Так сыграть нельзя: нужна карта действия или 2–3 одинаковые";
  else if (S.sel.length) prompt = "Нажми «Сыграть» — или добавь ещё одну такую же";
  else prompt = `Сыграй карты или тяни из колоды${G.turnsLeft > 1 ? ` — у тебя ходов подряд: ${G.turnsLeft}` : ""}`;

  // Сыгранная карта, на которую можно ответить «Ни фига!»
  let pendingHtml = "";
  if (pd) {
    const left = Math.max(0, pd.deadline - (Date.now() + S.skew));
    const by = G.players.find((p) => p.id === pd.by);
    const tgt = G.players.find((p) => p.id === pd.target);
    const what =
      pd.kind === "pair" ? `пару «${cardName(pd.cardKind)}» → ${esc(tgt?.name)}` :
      pd.kind === "triple" ? `три «${cardName(pd.cardKind)}» → ${esc(tgt?.name)}: «${cardName(pd.named)}»` :
      pd.kind === "favor" ? `«Дай-ка» → ${esc(tgt?.name)}` : `«${cardName(pd.kind)}»`;
    // Своей карте «Ни фига!» не нужно — только если её отменили, можно вернуть в силу.
    const myNope = me && !me.out && G.hand?.some((c) => c.k === "nope") && !(pd.by === you && pd.nopes % 2 === 0);
    pendingHtml = `<div class="pending ${pd.nopes % 2 ? "noped" : ""}">
      <div><b>${esc(by?.name)}</b> играет ${what}${pd.nopes ? ` · «Ни фига!» ×${pd.nopes} — ${pd.nopes % 2 ? "отменяется" : "снова в силе"}` : ""}</div>
      <div class="pbar"><i style="animation-duration:${left}ms;--from:${(left / NOPE_MS).toFixed(3)}"></i></div>
      ${myNope ? `<button class="btn nope-btn" data-do="nope">✋ Ни фига!</button>` : ""}
    </div>`;
  }
  const peekHtml = G.peek
    ? `<div class="peek"><span>👀 Сверху колоды:</span>${G.peek.length ? G.peek.map((c, i) => `<div class="pk"><small>${i + 1}</small>${cardHtml(c, { cls: "sm" })}</div>`).join("") : "<em>ничего</em>"}</div>`
    : "";

  const hand = me && G.hand ? [...G.hand].sort((a, b) => order(a.k) - order(b.k)) : [];
  let actions = "";
  // Одиночные карты разыгрываются двойным нажатием, пары и тройки — кнопкой.
  if (canPlay && S.sel.length > 1 && !selKind?.bad && !S.aiming)
    actions += `<button class="btn primary" data-do="playSel">${S.sel.length === 3 ? "Сыграть тройку" : "Сыграть пару"}</button>`;
  if (canPlay && (S.sel.length || S.aiming)) actions += `<button class="btn" data-do="clearSel">Отмена</button>`;

  app.innerHTML =
    header(ctx.tag, hbtn("exit", ctx.online ? "Выйти из комнаты" : "В меню", ICON.exit), true) +
    `<main class="table">
      <section class="opps">${opps.map(seatHtml).join("")}</section>
      <section class="center">
        <button class="pile deck" data-do="draw" ${canPlay ? "" : "disabled"} title="Колода — нажми, чтобы тянуть">
          ${G.deckCount ? backHtml("lg") : `<div class="card lg empty"></div>`}<span class="cnt">${G.deckCount}</span>
          <span class="pile-label">Колода</span>
        </button>
        <div class="mid">${pendingHtml}${peekHtml}${pd ? "" : `<span class="event">${esc(G.log[G.log.length - 1]?.text || "")}</span>`}</div>
        <div class="pile discard">${G.discardTop ? cardHtml(G.discardTop, { cls: "lg" }) : `<div class="card lg empty"></div>`}<span class="cnt">${G.discardCount}</span><span class="pile-label">Сброс</span></div>
      </section>
      ${
        me
          ? `<section class="me ${myTurn ? "turn" : ""} ${fx ? "fresh" : ""} ${me.out && me.id !== G.winner ? "is-out" : ""}" ${fx}>
          <div class="me-bar">
            ${avatarHtml(me.avatar, "big")}
            ${myTurn && !pd ? `<span class="your-turn ${fx ? "fresh" : ""}" ${fx}>Ваш ход!</span>` : ""}
            <div class="me-text"><b>${esc(me.name)}</b>${winsLine(ctx.wins, me.id)}${G.turnsLeft > 1 && myTurn ? ` · <b class="turns">×${G.turnsLeft}</b>` : ""}<div class="prompt">${prompt}</div></div>
            <span class="grow"></span>${actions}
          </div>
          <div class="hand ${canPlay || giving ? "active" : ""}">${hand
            .map((c) => `<div class="slot">${cardHtml(c, { button: true, cls: `md ${S.sel.includes(c.id) ? "sel" : ""}` })}</div>`)
            .join("")}</div>
        </section>`
          : `<section class="me"><p class="prompt">Вы смотрите партию. ${prompt}</p></section>`
      }
    </main>`;

  if (moved) animateMove(moved, old, you, G);
  S.prevKey = ctx.key;
  S.prevAct = G.last?.n ?? null;

  if (dlg.open && dlg.dataset.kind === "history") {
    const list = dlg.querySelector(".history");
    if (list) list.innerHTML = historyItems(G);
  }
  // Вытянул Петарду и потушил — выбрать, куда её спрятать.
  if (myTurn && G.phase === "defuse") {
    const k = `${ctx.key}:${G.last?.n}`;
    if (S.defuseAsked !== k) {
      S.defuseAsked = k;
      setTimeout(() => askDefuse(G.deckCount), 900);
    }
  } else if (dlg.open && dlg.dataset.kind === "defuse") closeDialog("defuse");
  if (over) {
    const key = `${ctx.key}:${G.startedAt}`;
    if (S.resultShown !== key) {
      S.resultShown = key;
      setTimeout(() => showResult(ctx), 1400);
    }
  } else closeDialog("result");
}

const ORDER = ["defuse", "nope", "attack", "skip", "favor", "shuffle", "future", "h1", "h2", "h3", "h4", "h5", "bomb"];
const order = (k) => ORDER.indexOf(k);

// ---------- Полёт карт и эффекты ----------
const FLY_MS = 600;
function snapshot(you) {
  const r = (el) => el?.getBoundingClientRect() || null;
  const s = { rects: {}, html: {}, seats: {}, deck: r($("#app .deck .card")), discard: r($("#app .discard .card")) };
  document.querySelectorAll("#app [data-cid]").forEach((el) => {
    s.rects[el.dataset.cid] = el.getBoundingClientRect();
    s.html[el.dataset.cid] = el.outerHTML;
  });
  document.querySelectorAll("#app [data-seat]").forEach((el) => (s.seats[el.dataset.seat] = r(el.querySelector(".ava") || el)));
  s.seats[you] = r($("#app .me .ava"));
  return s;
}
function flyGhost(html, from, to, delay = 0) {
  if (!from || !to || !html) return;
  const wrap = document.createElement("div");
  wrap.className = "flyer";
  wrap.innerHTML = html;
  const card = wrap.firstElementChild;
  if (!card) return;
  card.classList.remove("sel");
  card.style.setProperty("--w", `${from.width}px`);
  wrap.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;z-index:35;pointer-events:none`;
  document.body.append(wrap);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const sc = Math.max(0.25, Math.min(1.3, to.width / from.width));
  wrap
    .animate([{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px) scale(${sc}) rotate(12deg)`, opacity: 0.9 }], {
      duration: FLY_MS, delay, easing: "cubic-bezier(.3,.7,.3,1)", fill: "both",
    })
    .finished.then(() => wrap.remove(), () => wrap.remove());
}
function flyInto(el, from) {
  if (!el || !from) return;
  const to = el.getBoundingClientRect();
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  if (Math.abs(dx) + Math.abs(dy) < 4) return;
  el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${Math.max(0.25, Math.min(2.5, from.width / to.width))}) rotate(-10deg)` }, { transform: "none" }], {
    duration: FLY_MS, easing: "cubic-bezier(.3,.7,.3,1)",
  });
}
function animateMove(mv, old, you, G) {
  const deckEl = $("#app .deck .card");
  if (mv.kind === "boom") boomFx(G.players.find((p) => p.id === mv.by)?.name);
  if (mv.kind === "defused") splashFx();
  if (mv.kind === "nope") stampFx("НИ ФИГА!");
  if (mv.kind === "noped") stampFx("ОТМЕНА");
  if (mv.kind === "boom") {
    // Петарда летит из колоды на сброс лицом вверх.
    flyGhost(cardHtml({ id: -9, k: "bomb" }, { cls: "lg" }), old.deck, $("#app .discard .card")?.getBoundingClientRect());
    return;
  }
  if (mv.card == null) {
    if (mv.kind === "insert") flyGhost(backHtml("lg"), old.seats[mv.by], deckEl?.getBoundingClientRect());
    return;
  }
  const el = $(`#app [data-cid="${mv.card}"]`);
  let from = old.rects[mv.card] || null;
  if (mv.kind === "draw" || mv.kind === "boom" || mv.kind === "defused") from = old.deck;
  if (!from) from = old.seats[mv.by];
  if (el) {
    // Карту видно в новом месте (у меня в руке, на сбросе) — она туда «прилетает».
    if (mv.kind === "draw" && mv.by !== you) return; // чужую вытянутую карту не видно
    flyInto(el, from);
    return;
  }
  // В новом месте карту не видно (ушла в чужую руку) — летит рубашкой к месту игрока.
  const receiver = mv.kind === "draw" ? mv.by : mv.to || mv.by;
  const showFace = mv.by === you && old.html[mv.card];
  flyGhost(showFace ? old.html[mv.card] : backHtml("lg"), from, old.seats[receiver] || $(`#app [data-seat="${receiver}"] .ava`)?.getBoundingClientRect());
}
function boomFx(name) {
  noise("boom");
  fxLayer.innerHTML = `<div class="boom"><span>БАБАХ!</span><small>${esc(name || "")} взрывается 💥</small></div>`;
  document.body.classList.add("shake");
  setTimeout(() => {
    document.body.classList.remove("shake");
    fxLayer.innerHTML = "";
  }, 1600);
}
function splashFx() {
  noise("splash");
  fxLayer.innerHTML = `<div class="splash"><span>ПШШШ! 💦</span><small>Петарда потушена</small></div>`;
  setTimeout(() => (fxLayer.innerHTML = ""), 1300);
}
function stampFx(text) {
  tone([330, 220], "sawtooth", 0.12, 0.05);
  fxLayer.innerHTML = `<div class="stamp-fx">${text}</div>`;
  setTimeout(() => (fxLayer.innerHTML = ""), 900);
}

// ---------- Диалоги ----------
let dialogResolve = null;
function openDialog(kind, html) {
  if (dlg.open) dlg.close();
  dlg.dataset.kind = kind;
  dlg.innerHTML = `<div class="dlg-body">${html}</div>`;
  dlg.showModal();
}
function closeDialog(kind) {
  if (dlg.open && (!kind || dlg.dataset.kind === kind)) dlg.close();
}
function ask(kind, html) {
  return new Promise((resolve) => {
    if (dialogResolve) dialogResolve(null);
    openDialog(kind, html);
    dialogResolve = resolve;
  });
}
dlg.addEventListener("close", () => {
  if (dlg.open) return;
  if (dialogResolve) {
    const r = dialogResolve;
    dialogResolve = null;
    r(null);
  }
});
dlg.addEventListener("click", (e) => {
  if (e.target === dlg && !["result", "defuse"].includes(dlg.dataset.kind)) return dlg.close();
  const b = e.target.closest("[data-pick]");
  if (!b || !dialogResolve) return;
  const r = dialogResolve;
  dialogResolve = null;
  dlg.close();
  r(b.dataset.pick);
});

async function askDefuse(len) {
  const opts = [
    ["0", "Наверх — следующий вытянет её сразу"],
    ["1", "Второй сверху"],
    ["2", "Третьей сверху"],
    ["4", "Пятой сверху"],
    [String(Math.floor(len / 2)), "В середину"],
    [String(len), "На самое дно"],
    ["-1", "Куда попало (случайно)"],
  ].filter(([v], i, a) => Number(v) <= len && a.findIndex(([w]) => w === v) === i);
  const pos = await ask(
    "defuse",
    `<h2>💦 Потушил! Куда спрятать Петарду?</h2>
    <p class="muted">Никто, кроме тебя, не узнает, куда. В колоде ${cardsWord(len)}.</p>
    <div class="defuse-opts">${opts.map(([v, t]) => `<button class="btn ${v === "0" ? "primary" : ""}" data-pick="${v}">${t}</button>`).join("")}</div>`,
  );
  doAction("insert", { pos: pos == null ? -1 : Number(pos) });
}

async function askNamed() {
  const kinds = Object.keys(CARDS).filter((k) => k !== "bomb");
  return ask(
    "named",
    `<h2>Какую карту потребовать?</h2>
    <p class="muted">Если она у соперника есть — он отдаст её тебе.</p>
    <div class="named">${kinds.map((k) => `<button class="nm" data-pick="${k}"><span class="nm-art">${CARD_ART[k]}</span>${esc(CARDS[k].name)}</button>`).join("")}</div>
    <button class="btn small" data-do="closeDialog">Отмена</button>`,
  );
}

function historyItems(G) {
  return [...G.log]
    .reverse()
    .map((l) => `<li class="${/БАБАХ/.test(l.text) ? "boom" : /Ведром|Ни фига|отменена/.test(l.text) ? "nope" : ""}">${esc(l.text)}</li>`)
    .join("");
}
function showHistory() {
  const ctx = currentView();
  if (!ctx) return;
  openDialog("history", `<h2>Ходы</h2><ol class="history">${historyItems(ctx.G)}</ol><div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Закрыть</button></div>`);
}
function showSettings() {
  openDialog(
    "settings",
    `<h2>Настройки</h2>
    <label class="check"><input type="checkbox" id="setSound" ${settings.sound ? "checked" : ""} /><span><b>Звуки</b><br><small class="muted">Сигнал твоего хода, взрывы, «пшшш» и «Ни фига!».</small></span></label>
    <div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Готово</button></div>`,
  );
}
function showRules() {
  const row = (k) => `<li><span class="rule-art">${CARD_ART[k]}</span><span><b>${CARDS[k].name}</b> — ${CARDS[k].text}</span></li>`;
  openDialog(
    "rules",
    `<h2>Правила «БАБАХ!»</h2>
    <div class="rules">
      <p><b>Цель.</b> Не взорваться. Последний оставшийся хомяк побеждает. Играют 2–6 человек.</p>
      <p><b>Раздача.</b> Каждому 7 карт и Ведро воды. В колоду замешаны Петарды — на одну меньше, чем игроков.</p>
      <p><b>Ход.</b> Сыграй сколько хочешь карт (или ни одной), а потом <b>нажми на колоду и тяни карту</b> — это конец хода.
      Вытянул Петарду: есть Ведро воды — тушишь и тайком прячешь Петарду обратно в колоду куда хочешь; нет — БАБАХ, ты выбыл.</p>
      <p><b>«Ни фига!»</b> После любой сыгранной карты у всех есть ${NOPE_MS / 1000} секунды, чтобы ответить «Ни фига!» и отменить её.
      На «Ни фига!» тоже можно ответить «Ни фига!» — тогда карта снова в силе. Петарду и Ведро отменить нельзя.</p>
      <p><b>Наезд.</b> Не тянешь, а следующий ходит дважды. Если на тебя наехали и ты отвечаешь Наездом — твои ходы сгорают, а следующий ходит дважды (ходы не копятся).</p>
      <p><b>Когда кончается ход.</b> Только когда тянешь карту, или играешь «Смыться» / «Наезд». Остальные карты играются внутри хода.</p>
      <ul>${["defuse", "attack", "skip", "favor", "shuffle", "future", "nope"].map(row).join("")}</ul>
      <p><b>Хомяки</b> (обжора, качок, соня, ниндзя, диджей) поодиночке ничего не делают.
      <b>Два одинаковых</b> — вытащи случайную карту у соперника. <b>Три одинаковых</b> — назови карту, и если она у соперника есть, он её отдаёт.
      Парой и тройкой играют только хомяков, карты действий — по одной.</p>
      <ul>${["h1", "h2", "h3", "h4", "h5"].map((k) => `<li><span class="rule-art">${CARD_ART[k]}</span><span><b>${CARDS[k].name}</b></span></li>`).join("")}</ul>
      <p class="muted">Как ходить: нажми на карту, чтобы выбрать, и нажми ещё раз (или дважды) — она сыграет. Пару и тройку хомяков выбери и нажми «Сыграть пару/тройку». Если нужна цель — нажми на соперника.</p>
    </div>
    <div class="dialog-actions"><button class="btn primary" data-do="closeDialog">Понятно</button></div>`,
  );
}
function showResult(ctx) {
  const { G } = ctx;
  if (G.phase !== "over") return;
  const winner = G.players.find((p) => p.id === G.winner);
  const rows = G.finished
    .map((id, i) => {
      const p = G.players.find((q) => q.id === id);
      return `<li class="${id === G.winner ? "win" : ""}">${avatarHtml(p.avatar, "sm")}<span class="grow">${esc(p.name)}${id === ctx.you ? " (вы)" : ""}</span><b>${i === 0 ? "🏆 победа" : `${i + 1}-е место 💥`}</b>${ctx.wins[id] ? `<small>🏆×${ctx.wins[id]}</small>` : ""}</li>`;
    })
    .join("");
  let buttons;
  if (!ctx.online) buttons = `<button class="btn primary" data-do="practiceAgain">Ещё партия</button><button class="btn" data-do="home">В меню</button>`;
  else if (ctx.you === ctx.host) buttons = `<button class="btn primary" data-do="again">Ещё партия</button><button class="btn" data-do="toLobby">В комнату</button>`;
  else buttons = `<p class="muted">Ждём, пока хозяин начнёт новую партию…</p>`;
  openDialog("result", `<h2>🏆 ${esc(winner?.name)} — последний целый хомяк!</h2><ol class="finish">${rows}</ol><div class="dialog-actions">${buttons}</div>`);
}
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
}

// ---------- Игра с ботами ----------
let botTimer;
const savePractice = () => store.set("practice", S.practice);
function startPractice(bots, again = false) {
  const prev = again ? S.practice : null;
  let seats;
  if (prev) seats = prev.g.players.map((p) => ({ id: p.id, name: p.name, bot: p.bot, avatar: p.avatar }));
  else {
    const names = [...PRACTICE_BOTS].sort(() => Math.random() - 0.5).slice(0, bots);
    const taken = [S.avatar];
    seats = [{ id: "me", name: S.name || "Вы", avatar: S.avatar }];
    names.forEach((n, i) => {
      const avatar = freeAvatar(taken);
      taken.push(avatar);
      seats.push({ id: "bot" + i, name: n, bot: true, avatar });
    });
  }
  const dealer = prev ? (prev.dealer || 0) + 1 : 0;
  S.practice = { g: newGame(seats, { dealer }), bots, dealer, wins: prev?.wins || {} };
  S.prevKey = null;
  S.resultShown = null;
  openPractice();
}
function openPractice() {
  S.screen = "practice";
  S.skew = 0; // в игре с ботами время своё, поправка от сервера не нужна
  stopPolling();
  history.replaceState(null, "", location.pathname);
  savePractice();
  render();
  tickBots();
}
function tallyPractice() {
  const g = S.practice.g;
  if (g.phase === "over" && g.winner && !g.tallied) {
    g.tallied = true;
    S.practice.wins[g.winner] = (S.practice.wins[g.winner] || 0) + 1;
  }
}
function afterPracticeChange() {
  tallyPractice();
  savePractice();
  render();
  tickBots();
}
function tickBots() {
  clearTimeout(botTimer);
  if (S.screen !== "practice") return;
  const g = S.practice.g;
  if (g.phase === "over") return;
  if (g.pending) {
    // Боты решают, сказать ли «Ни фига!»; иначе карта срабатывает, когда истечёт окно.
    const noper = g.players.find((p) => p.bot && !p.out && botWantsNope(g, p.id));
    const wait = noper ? 1100 : Math.max(50, g.pending.at + NOPE_MS - Date.now());
    botTimer = setTimeout(() => {
      try {
        if (noper && g.pending) act(g, noper.id, "nope");
        else resolvePending(g, Date.now() + 100);
      } catch (e) {
        console.error(e);
      }
      afterPracticeChange();
    }, wait);
    return;
  }
  const actor = g.phase === "favor" ? g.players.find((p) => p.id === g.favor.from) : g.players[g.turn];
  if (!actor.bot) return;
  botTimer = setTimeout(() => {
    const mv = botAction(g, actor.id);
    if (mv) {
      try {
        act(g, actor.id, mv.action, mv.payload);
      } catch (e) {
        console.error(e);
        try {
          act(g, actor.id, "draw");
        } catch {}
      }
    }
    afterPracticeChange();
  }, g.phase === "play" ? 1400 : 1200);
}

// ---------- Онлайн ----------
async function api(body, query = "") {
  const url = API + (S.room ? `?room=${encodeURIComponent(S.room)}${query}` : "");
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(S.key ? { Authorization: "Bearer " + S.key } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data;
  try {
    data = await res.json();
  } catch {
    throw Object.assign(Error("Сервер игры не отвечает"), { status: res.status });
  }
  if (!res.ok) throw Object.assign(Error(data.error || "Ошибка"), { status: res.status });
  return data;
}
function applyData(d) {
  if (!d || d.same) return;
  if (S.data && S.data.room === d.room && d.rev < S.data.rev) return;
  S.data = d;
  S.skew = d.now - Date.now();
  if (S.key && !d.you) {
    store.del("key:" + S.room);
    S.key = null;
    S.data = null;
    S.peek = d;
    toast("Вас нет в этой комнате — войдите заново");
    S.screen = "join";
  }
  const mine = d.seats?.find((s) => s.id === d.you);
  if (mine?.avatar) {
    S.avatar = mine.avatar;
    store.set("avatar", S.avatar);
  }
  render();
}
let pollTimer;
let pollFails = 0;
const stopPolling = () => clearTimeout(pollTimer);
async function poll() {
  clearTimeout(pollTimer);
  if (S.screen !== "online" || !S.room) return;
  const room = S.room;
  try {
    const d = await api(null, S.data ? `&since=${S.data.rev}` : "");
    if (room !== S.room) return;
    pollFails = 0;
    applyData(d);
  } catch (e) {
    if (e.status === 404) {
      toast("Комната не найдена — возможно, она устарела");
      store.del("key:" + room);
      return goHome();
    }
    if (++pollFails === 3) toast("Нет связи с сервером, пробуем ещё…");
  }
  // Пока идёт окно «Ни фига!» — опрашиваем чаще.
  const fast = S.data?.game?.pending ? 500 : 1000;
  if (S.screen === "online") pollTimer = setTimeout(poll, document.hidden ? 4000 : fast);
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.screen === "online") poll();
});
async function openJoin(code) {
  S.room = code;
  S.key = null;
  S.peek = null;
  S.screen = "join";
  render();
  try {
    S.peek = await api();
    if (S.screen === "join" && S.room === code) render();
  } catch (e) {
    if (e.status === 404) {
      toast("Комната не найдена — проверьте код");
      goHome();
    }
  }
}
function enterRoom(code, key, data) {
  S.room = code;
  S.key = key;
  store.set("key:" + code, key);
  S.screen = "online";
  S.prevKey = null;
  S.resultShown = null;
  history.replaceState(null, "", `${location.pathname}?room=${code}`);
  if (data) applyData(data);
  else render();
  poll();
}
function readName() {
  const input = $("#nameInput");
  if (input) {
    S.name = input.value.trim().slice(0, 20);
    store.set("name", S.name);
  }
  if (!S.name) {
    toast("Введите имя");
    input?.focus();
    return false;
  }
  return true;
}
function goHome() {
  stopPolling();
  clearTimeout(botTimer);
  S.screen = "home";
  S.room = null;
  S.key = null;
  S.data = null;
  S.peek = null;
  S.prevKey = null;
  history.replaceState(null, "", location.pathname);
  closeDialog();
  render();
}

async function doAction(action, payload = {}) {
  if (S.busy) return;
  S.busy = true;
  try {
    if (S.screen === "practice") {
      act(S.practice.g, "me", action, payload);
      afterPracticeChange();
    } else if (S.screen === "online") applyData(await api({ action, ...payload }));
  } catch (e) {
    toast(e.message);
    if (S.screen !== "home") render();
  } finally {
    S.busy = false;
  }
}
function currentView() {
  if (S.screen === "practice") return practiceCtx();
  if (S.screen === "online" && S.data?.game) return onlineCtx(S.data);
  return null;
}

function onHandCard(el) {
  const ctx = currentView();
  if (!ctx) return;
  const { G, you } = ctx;
  const id = Number(el.dataset.cid);
  const c = G.hand?.find((x) => x.id === id);
  if (!c) return;
  if (G.phase === "favor" && G.favor?.from === you) return doAction("give", { card: id });
  // «Ни фига!» можно бросить кликом по карте, пока идёт окно ответа.
  if (G.pending && c.k === "nope" && !(G.pending.by === you && G.pending.nopes % 2 === 0)) return doAction("nope", { card: id });
  if (G.turn !== you || G.phase !== "play") return toast("Сейчас не ваш ход");
  if (G.pending) return toast("Подождите — сыгранная карта ещё не сработала");
  S.aiming = false;
  // Повторное нажатие на единственную выбранную карту (или двойной клик) — сыграть её.
  if (S.sel.length === 1 && S.sel[0] === id) {
    const k = selectionKind(G);
    if (k && !k.bad) return playSelected();
    if (CARDS[c.k].hamster) return toast("Хомяков разыгрывают парой или тройкой — выбери ещё таких же");
    if (c.k === "defuse") return toast("Ведро воды сыграется само, когда вытянешь Петарду");
    if (c.k === "nope") return toast("«Ни фига!» кидают в ответ на чужую карту");
  }
  if (S.sel.includes(id)) S.sel = S.sel.filter((x) => x !== id);
  else {
    const first = G.hand.find((x) => x.id === S.sel[0]);
    // Одинаковые копятся в выборе (пара, тройка), другая карта — начинает выбор заново.
    S.sel = first && first.k === c.k && CARDS[c.k].hamster && S.sel.length < 3 ? [...S.sel, id] : [id];
  }
  render();
}

async function playSelected(target = null) {
  const ctx = currentView();
  if (!ctx) return;
  const kind = selectionKind(ctx.G);
  if (!kind || kind.bad) return toast("Так сыграть нельзя");
  if (kind.needsTarget && !target) {
    S.aiming = true;
    return render();
  }
  let named = null;
  if (kind.kind === "triple") {
    named = await askNamed();
    if (!named) return;
  }
  const cards = [...S.sel];
  S.sel = [];
  S.aiming = false;
  doAction("play", { cards, target, named });
}

function setAvatar(patch) {
  const next = { ...S.avatar, ...patch };
  if (S.screen === "online" && S.data && !S.data.game) return doAction("avatar", { avatar: next });
  readName();
  S.avatar = next;
  store.set("avatar", next);
  render();
}

const handlers = {
  home: () => {
    if (S.screen === "online" && S.data && !confirm("Выйти в меню? Вы останетесь в комнате и сможете вернуться по ссылке.")) return;
    goHome();
  },
  rules: showRules,
  settings: showSettings,
  history: showHistory,
  closeDialog: () => closeDialog(),
  avChar: (b) => setAvatar({ ch: Number(b.dataset.i) }),
  avColor: (b) => setAvatar({ color: Number(b.dataset.i) }),
  practice: () => {
    if (!readName()) return;
    startPractice(Number($("#botsSel").value));
  },
  resume: () => {
    S.practice = store.get("practice");
    S.prevKey = null;
    S.resultShown = null;
    openPractice();
  },
  practiceAgain: () => {
    closeDialog();
    startPractice(S.practice.bots, true);
  },
  create: async () => {
    if (!readName()) return;
    try {
      S.room = null;
      S.key = null;
      const d = await api({ action: "create", name: S.name, avatar: S.avatar });
      enterRoom(d.room, d.key, d);
    } catch (e) {
      toast(e.message);
    }
  },
  joinCode: () => {
    const code = $("#codeInput").value.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return toast("Код комнаты — 6 символов");
    readName();
    const key = store.get("key:" + code);
    if (key) return enterRoom(code, key, null);
    openJoin(code);
  },
  joinRoom: async () => {
    if (!readName()) return;
    try {
      S.key = null;
      const d = await api({ action: "join", name: S.name, avatar: S.avatar });
      enterRoom(d.room, d.key, d);
    } catch (e) {
      toast(e.message);
      if (e.status === 404) goHome();
    }
  },
  copy: async () => {
    const link = $("#linkInput").value;
    try {
      await navigator.clipboard.writeText(link);
      toast("Ссылка скопирована");
    } catch {
      $("#linkInput").select();
      toast("Скопируйте ссылку вручную");
    }
  },
  addBot: () => doAction("addBot"),
  kick: (b) => doAction("kick", { id: b.dataset.id }),
  start: () => doAction("start"),
  again: () => {
    closeDialog();
    doAction("again");
  },
  toLobby: () => {
    closeDialog();
    doAction("lobby");
  },
  leave: async () => {
    if (!confirm("Выйти из комнаты?")) return;
    try {
      await api({ action: "leave" });
    } catch {}
    store.del("key:" + S.room);
    goHome();
  },
  exit: () => (S.screen === "online" ? handlers.leave() : goHome()),
  draw: () => doAction("draw"),
  nope: () => doAction("nope"),
  playSel: () => playSelected(),
  clearSel: () => {
    S.sel = [];
    S.aiming = false;
    render();
  },
  aim: (b) => playSelected(b.dataset.id),
};

document.addEventListener("click", (e) => {
  const handCard = e.target.closest("#app .hand [data-cid]");
  if (handCard) return onHandCard(handCard);
  const b = e.target.closest("[data-do]");
  if (!b || b.disabled) return;
  handlers[b.dataset.do]?.(b, e);
});
document.addEventListener("change", (e) => {
  if (e.target.id === "setSound") {
    settings.sound = e.target.checked;
    saveSettings();
    if (settings.sound) chime();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "nameInput") store.set("name", (S.name = e.target.value.trim().slice(0, 20)));
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && (S.sel.length || S.aiming) && !dlg.open) handlers.clearSel();
  if (e.key !== "Enter") return;
  if (e.target.id === "codeInput") handlers.joinCode();
  else if (e.target.id === "nameInput" && S.screen === "join") handlers.joinRoom();
});

// ---------- Старт ----------
const code = new URLSearchParams(location.search).get("room")?.toUpperCase();
if (code && /^[A-Z0-9]{6}$/.test(code)) {
  const key = store.get("key:" + code);
  if (key) enterRoom(code, key, null);
  else openJoin(code);
} else render();
