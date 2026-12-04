// Логика игры «МАФИЯ: НУАР 3D». Общий ES-модуль для браузера (игра с ботами) и сервера (онлайн).

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 10;

export const PHASE_MS = {
  reveal: 6_000,
  night: 28_000,
  dawn: 6_000,
  day: 50_000,
  vote: 28_000,
  verdict: 5_500,
};

export const ROLES = {
  don: {
    id: "don",
    name: "Дон Мафии",
    short: "Дон",
    team: "mafia",
    night: true,
    icon: "🎩",
    color: "#d9434f",
    desc: "Главарь семьи. Ночью выбираете жертву вместе с мафией (ваш голос решающий). Днём притворяйтесь мирным.",
    actionLabel: "Убрать этой ночью",
  },
  mafia: {
    id: "mafia",
    name: "Мафия",
    short: "Мафия",
    team: "mafia",
    night: true,
    icon: "🔫",
    color: "#d9434f",
    desc: "Вы в семье. Знаете сообщников и ночью устраняете мирных. Днём путайте следы.",
    actionLabel: "Выбрать жертву",
  },
  beauty: {
    id: "beauty",
    name: "Красотка",
    short: "Красотка",
    team: "town",
    night: true,
    icon: "💋",
    color: "#e8508c",
    desc: "Роковая звезда клуба. Ночью очаровываете любого игрока и полностью блокируете его ночное действие (срывает выстрел мафии!). Нельзя ходить к одному дважды подряд.",
    actionLabel: "Очаровать на ночь",
  },
  doctor: {
    id: "doctor",
    name: "Доктор",
    short: "Доктор",
    team: "town",
    night: true,
    icon: "🩺",
    color: "#3eb489",
    desc: "Ночью спасаете одного игрока от пули. Можно лечить себя, но не две ночи подряд.",
    actionLabel: "Вылечить",
  },
  sheriff: {
    id: "sheriff",
    name: "Комиссар",
    short: "Комиссар",
    team: "town",
    night: true,
    icon: "🕵️",
    color: "#5298f0",
    desc: "Ночью проверяете любого игрока и точно узнаёте: Мафия он или нет. Выведите семью на чистую воду!",
    actionLabel: "Проверить досье",
  },
  maniac: {
    id: "maniac",
    name: "Маньяк",
    short: "Маньяк",
    team: "maniac",
    night: true,
    icon: "🔪",
    color: "#a463f2",
    desc: "Играете сам за себя. Каждую ночь можете убрать любого игрока. Побеждаете, оставшись последним!",
    actionLabel: "Навестить с ножом",
  },
  citizen: {
    id: "citizen",
    name: "Мирный житель",
    short: "Мирный",
    team: "town",
    night: false,
    icon: "🥂",
    color: "#dbb05c",
    desc: "Ночью спите спокойно, а днём вычисляете мафию по словам, поведению и голосованиям.",
    actionLabel: "",
  },
};

// 10 стильных 3D-образов: 6 гламурных нуар-красоток + 4 нуар-героя
export const AVATARS = [
  {
    id: "diva-red",
    name: "Дива в алом",
    style: "diva",
    dress: "#c62839",
    accent: "#f3c76b",
    boa: "#fff3e6",
    hair: "#241612",
    hairStyle: "waves",
    skin: "#f2cbb6",
    lip: "#d91e36",
  },
  {
    id: "cabaret-gold",
    name: "Звезда кабаре",
    style: "diva",
    dress: "#d49b35",
    accent: "#fff1c2",
    boa: "#ffd6e4",
    hair: "#f2d388",
    hairStyle: "bob",
    skin: "#f7d6c2",
    lip: "#c92a42",
  },
  {
    id: "lady-noir",
    name: "Леди Нуар",
    style: "diva",
    dress: "#1d1c24",
    accent: "#e33b54",
    boa: "#3a2d3d",
    hair: "#151218",
    hairStyle: "updo",
    skin: "#f0cbb8",
    lip: "#b81d38",
  },
  {
    id: "madame-emerald",
    name: "Мадам Изумруд",
    style: "diva",
    dress: "#1b7a5e",
    accent: "#f2d080",
    boa: "#f7eedc",
    hair: "#a83e20",
    hairStyle: "waves",
    skin: "#f6d4c0",
    lip: "#c42c3c",
  },
  {
    id: "violet-muse",
    name: "Лиловая Муза",
    style: "diva",
    dress: "#7a369c",
    accent: "#e7d2ff",
    boa: "#f5e6ff",
    hair: "#36201a",
    hairStyle: "updo",
    skin: "#eab89e",
    lip: "#d12a6a",
  },
  {
    id: "velvet-rose",
    name: "Бархатная Роза",
    style: "diva",
    dress: "#d13b78",
    accent: "#ffd591",
    boa: "#fff0f5",
    hair: "#e8bd72",
    hairStyle: "waves",
    skin: "#f8d8c6",
    lip: "#e0245e",
  },
  {
    id: "don-fedora",
    name: "Дон в федоре",
    style: "noir",
    suit: "#1c1f26",
    shirt: "#f0ece1",
    tie: "#c62839",
    hat: "#16181e",
    hair: "#26201c",
    skin: "#e9bfa6",
  },
  {
    id: "detective",
    name: "Сыщик",
    style: "noir",
    suit: "#7d6447",
    shirt: "#efe8d8",
    tie: "#2b394a",
    hat: "#594631",
    hair: "#3b2c20",
    skin: "#efc7ae",
  },
  {
    id: "doc-white",
    name: "Доктор Хаус",
    style: "noir",
    suit: "#d9d6cc",
    shirt: "#23363b",
    tie: "#3eb489",
    hat: "#2a2d34",
    hair: "#4d4640",
    skin: "#f0c8b0",
  },
  {
    id: "croupier",
    name: "Крупье",
    style: "noir",
    suit: "#5e1e2b",
    shirt: "#f7f3e8",
    tie: "#d4a448",
    hat: "#291419",
    hair: "#1a1715",
    skin: "#dfb195",
  },
];

export const BOT_NAMES = [
  "Лола",
  "Марго",
  "Виолетта",
  "Клео",
  "Скарлетт",
  "Бэлла",
  "Вито",
  "Сальваторе",
  "Томми",
  "Артур",
];

function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pick(arr, rng = Math.random) {
  return arr[Math.floor(rng() * arr.length)];
}

export function freeAvatar(usedIndices, preferred = null) {
  if (
    Number.isInteger(preferred) &&
    preferred >= 0 &&
    preferred < AVATARS.length &&
    !usedIndices.includes(preferred)
  ) {
    return preferred;
  }
  for (let i = 0; i < AVATARS.length; i++) {
    if (!usedIndices.includes(i)) return i;
  }
  return 0;
}

export function roleDistribution(count, opts = {}) {
  const withBeauty = opts.beauty !== false;
  const withManiac = opts.maniac === true && count >= 6;
  const roles = ["don"];
  if (count >= 6) roles.push("mafia");
  if (count >= 9) roles.push("mafia");
  if (withBeauty) roles.push("beauty");
  roles.push("doctor");
  roles.push("sheriff");
  if (withManiac && roles.length < count) roles.push("maniac");
  while (roles.length < count) roles.push("citizen");
  return roles.slice(0, count);
}

export function newMatch(seats, opts = {}, now = Date.now(), rng = Math.random) {
  const count = seats.length;
  if (count < MIN_PLAYERS || count > MAX_PLAYERS) {
    throw new Error(`Нужно от ${MIN_PLAYERS} до ${MAX_PLAYERS} игроков`);
  }
  const rolePool = shuffle(roleDistribution(count, opts), rng);
  const players = seats.map((s, idx) => ({
    id: s.id,
    name: s.name,
    bot: !!s.bot,
    avatar: Number.isInteger(s.avatar) ? s.avatar : idx % AVATARS.length,
    role: rolePool[idx],
    alive: true,
    eliminatedDay: null,
    eliminatedBy: null,
  }));

  const game = {
    phase: "reveal",
    day: 1,
    phaseEndsAt: now + PHASE_MS.reveal,
    players,
    ready: {}, // кто нажал «Понял» на reveal или «К голосованию» днём
    nightActions: {}, // playerId -> targetId
    votes: {}, // voterId -> targetId | "skip"
    lastDoctorTarget: null,
    lastBeautyTarget: null,
    sheriffChecks: {}, // targetId -> { isMafia, day }
    privateNotes: {}, // playerId -> [{ day, text, kind }]
    lastDawn: null, // { killed: [ids], saved: bool, charmed: bool, headline, details }
    lastVerdict: null, // { eliminatedId, tie, votesCount }
    chat: [], // { id, time, day, phase, from, name, text, system, targetId? }
    botSpokenDay: {}, // botId -> count spoken this day
    winner: null, // "town" | "mafia" | "maniac"
    winReason: "",
    seq: 1,
  };

  pushSystem(game, "Карты розданы. Осмотрите стол и запомните свою роль.", now);
  return game;
}

function pushSystem(g, text, now = Date.now(), kind = "info") {
  g.chat.push({
    id: g.seq++,
    time: now,
    day: g.day,
    phase: g.phase,
    system: true,
    kind,
    text,
  });
  if (g.chat.length > 90) g.chat.splice(0, g.chat.length - 90);
}

function pushPrivate(g, playerId, text, kind = "info") {
  (g.privateNotes[playerId] ||= []).push({ day: g.day, text, kind });
}

export function alivePlayers(g) {
  return g.players.filter((p) => p.alive);
}

export function byId(g, id) {
  return g.players.find((p) => p.id === id) || null;
}

export function isMafiaRole(role) {
  return role === "don" || role === "mafia";
}

export function validNightTargets(g, actor) {
  if (!actor || !actor.alive) return [];
  const alive = alivePlayers(g);
  switch (actor.role) {
    case "don":
    case "mafia":
      return alive.filter((p) => !isMafiaRole(p.role)).map((p) => p.id);
    case "beauty":
      return alive
        .filter((p) => p.id !== actor.id && p.id !== g.lastBeautyTarget)
        .map((p) => p.id);
    case "doctor":
      return alive
        .filter((p) => !(p.id === actor.id && g.lastDoctorTarget === actor.id))
        .map((p) => p.id);
    case "sheriff":
      return alive
        .filter((p) => p.id !== actor.id && !g.sheriffChecks[p.id])
        .map((p) => p.id);
    case "maniac":
      return alive.filter((p) => p.id !== actor.id).map((p) => p.id);
    default:
      return [];
  }
}

export function checkWinner(g) {
  const alive = alivePlayers(g);
  const mafia = alive.filter((p) => isMafiaRole(p.role));
  const maniac = alive.filter((p) => p.role === "maniac");
  const town = alive.filter((p) => !isMafiaRole(p.role) && p.role !== "maniac");

  if (maniac.length > 0 && alive.length <= 2 && mafia.length === 0) {
    g.winner = "maniac";
    g.winReason = "Маньяк пережил всех и остался хозяином ночи.";
    return true;
  }
  if (mafia.length === 0 && maniac.length === 0) {
    g.winner = "town";
    g.winReason = "Вся мафия обезврежена! Клуб снова спит спокойно.";
    return true;
  }
  if (mafia.length > 0 && mafia.length >= town.length + maniac.length && maniac.length === 0) {
    g.winner = "mafia";
    g.winReason = "Мафия захватила контроль над столом — мирные в меньшинстве.";
    return true;
  }
  return false;
}

function startNight(g, now) {
  g.phase = "night";
  g.nightActions = {};
  g.ready = {};
  g.votes = {};
  g.phaseEndsAt = now + PHASE_MS.night;
  pushSystem(g, `Наступает ночь ${g.day}. Город засыпает, просыпаются ночные роли…`, now, "night");
}

function startDay(g, now) {
  g.phase = "day";
  g.ready = {};
  g.votes = {};
  g.botSpokenDay = {};
  g.phaseEndsAt = now + PHASE_MS.day;
  pushSystem(g, `День ${g.day}: обсудите события ночи и найдите мафию!`, now, "day");
}

function startVote(g, now) {
  g.phase = "vote";
  g.votes = {};
  g.ready = {};
  g.phaseEndsAt = now + PHASE_MS.vote;
  pushSystem(g, "Время голосования! Нажмите на подозреваемого за 3D-столом.", now, "vote");
}

function resolveNight(g, now) {
  const alive = alivePlayers(g);
  const beauty = alive.find((p) => p.role === "beauty");
  const doctor = alive.find((p) => p.role === "doctor");
  const sheriff = alive.find((p) => p.role === "sheriff");
  const maniac = alive.find((p) => p.role === "maniac");
  const mafias = alive.filter((p) => isMafiaRole(p.role));

  // 1. Красотка блокирует ночное действие цели
  let charmedId = null;
  if (beauty && g.nightActions[beauty.id]) {
    const t = byId(g, g.nightActions[beauty.id]);
    if (t && t.alive) {
      charmedId = t.id;
      g.lastBeautyTarget = t.id;
      pushPrivate(g, beauty.id, `Вы провели ночь с ${t.name} и отвлекли от всех дел.`, "beauty");
      pushPrivate(g, t.id, "К вам заглянула Красотка! Ночь прошла ярко — ночное действие не сработало.", "beauty");
    }
  } else {
    g.lastBeautyTarget = null;
  }

  // 2. Выстрел мафии (если хотя бы один голосовавший мафиози не очарован Красоткой)
  let mafiaTargetId = null;
  const activeMafias = mafias.filter((m) => m.id !== charmedId && g.nightActions[m.id]);
  if (activeMafias.length > 0) {
    const tally = new Map();
    for (const m of activeMafias) {
      const tid = g.nightActions[m.id];
      const weight = m.role === "don" ? 1.5 : 1;
      tally.set(tid, (tally.get(tid) || 0) + weight);
    }
    let best = null;
    let bestScore = -1;
    for (const [tid, score] of tally) {
      if (score > bestScore) {
        bestScore = score;
        best = tid;
      }
    }
    mafiaTargetId = best;
  }
  const mafiaBlockedByBeauty =
    mafias.length > 0 && activeMafias.length === 0 && mafias.some((m) => m.id === charmedId);

  // 3. Доктор лечит (если не очарован)
  let savedId = null;
  if (doctor && doctor.id !== charmedId && g.nightActions[doctor.id]) {
    const t = byId(g, g.nightActions[doctor.id]);
    if (t && t.alive) {
      savedId = t.id;
      g.lastDoctorTarget = t.id;
      pushPrivate(g, doctor.id, `Вы дежурили у ${t.name}.`, "doctor");
    }
  } else if (doctor) {
    g.lastDoctorTarget = null;
  }

  // 4. Комиссар проверяет (если не очарован)
  if (sheriff && sheriff.id !== charmedId && g.nightActions[sheriff.id]) {
    const t = byId(g, g.nightActions[sheriff.id]);
    if (t) {
      const isMaf = isMafiaRole(t.role);
      g.sheriffChecks[t.id] = { isMafia: isMaf, day: g.day };
      pushPrivate(
        g,
        sheriff.id,
        `Досье на ${t.name}: ${isMaf ? "МАФИЯ! 🔴" : "Чист (не мафия) 🟢"}`,
        isMaf ? "danger" : "safe",
      );
    }
  }

  // 5. Маньяк (если не очарован)
  let maniacTargetId = null;
  if (maniac && maniac.id !== charmedId && g.nightActions[maniac.id]) {
    const t = byId(g, g.nightActions[maniac.id]);
    if (t && t.alive) maniacTargetId = t.id;
  }

  // 6. Применяем итоги выстрелов
  const attacks = new Set();
  if (mafiaTargetId) attacks.add(mafiaTargetId);
  if (maniacTargetId) attacks.add(maniacTargetId);

  const killed = [];
  let doctorSavedSomeone = false;
  for (const tid of attacks) {
    if (tid === savedId) {
      doctorSavedSomeone = true;
      continue;
    }
    const victim = byId(g, tid);
    if (victim && victim.alive) {
      victim.alive = false;
      victim.eliminatedDay = g.day;
      victim.eliminatedBy = tid === maniacTargetId && tid !== mafiaTargetId ? "maniac" : "mafia";
      killed.push(victim.id);
    }
  }

  let headline = "Утро доброе — все живы!";
  const details = [];
  if (killed.length > 0) {
    const names = killed
      .map((id) => {
        const p = byId(g, id);
        return `${p.name} (${ROLES[p.role].name})`;
      })
      .join(", ");
    headline = killed.length === 1 ? `Ночью убрали: ${names}` : `Жаркая ночь! Погибли: ${names}`;
    details.push(headline);
  } else {
    if (doctorSavedSomeone) details.push("Доктор вовремя подоспел и спас жертву!");
    if (mafiaBlockedByBeauty) details.push("Красотка спутала планы мафии — выстрел сорвался!");
    if (!doctorSavedSomeone && !mafiaBlockedByBeauty) details.push("Этой ночью никто не пострадал.");
  }
  if (charmedId && !mafiaBlockedByBeauty) {
    details.push("По клубу ходят слухи, что кто-то провёл бурную ночь с Красоткой…");
  }

  g.lastDawn = {
    killed,
    saved: doctorSavedSomeone,
    charmed: !!charmedId,
    blockedMafia: mafiaBlockedByBeauty,
    headline,
    details,
  };

  pushSystem(g, details.join(" "), now, killed.length ? "danger" : "dawn");

  if (checkWinner(g)) {
    g.phase = "over";
    g.phaseEndsAt = 0;
    pushSystem(g, `Финал! ${g.winReason}`, now, "win");
    return;
  }

  g.phase = "dawn";
  g.phaseEndsAt = now + PHASE_MS.dawn;
}

function resolveVote(g, now) {
  const alive = alivePlayers(g);
  const counts = {};
  let skips = 0;
  for (const p of alive) {
    const v = g.votes[p.id];
    if (!v || v === "skip") {
      skips++;
      continue;
    }
    counts[v] = (counts[v] || 0) + 1;
  }

  let topId = null;
  let topCount = 0;
  let tie = false;
  for (const [tid, c] of Object.entries(counts)) {
    if (c > topCount) {
      topCount = c;
      topId = tid;
      tie = false;
    } else if (c === topCount && c > 0) {
      tie = true;
    }
  }

  let eliminatedId = null;
  if (topId && !tie && topCount > skips) {
    const victim = byId(g, topId);
    if (victim && victim.alive) {
      victim.alive = false;
      victim.eliminatedDay = g.day;
      victim.eliminatedBy = "vote";
      eliminatedId = victim.id;
      pushSystem(
        g,
        `Город выгнал ${victim.name} (${topCount} гол.). Роль: ${ROLES[victim.role].icon} ${ROLES[victim.role].name}!`,
        now,
        "danger",
      );
    }
  } else {
    pushSystem(
      g,
      tie ? "Голоса разделились поровну — сегодня без казни." : "Город воздержался — сегодня все остаются за столом.",
      now,
      "info",
    );
  }

  g.lastVerdict = { eliminatedId, tie, counts, skips };

  if (checkWinner(g)) {
    g.phase = "over";
    g.phaseEndsAt = 0;
    pushSystem(g, `Финал! ${g.winReason}`, now, "win");
    return;
  }

  g.phase = "verdict";
  g.phaseEndsAt = now + PHASE_MS.verdict;
}

function allNightActionsSubmitted(g) {
  const active = alivePlayers(g).filter((p) => ROLES[p.role].night && validNightTargets(g, p).length > 0);
  return active.every((p) => !!g.nightActions[p.id]);
}

function allHumansReady(g) {
  const humans = alivePlayers(g).filter((p) => !p.bot);
  return humans.length > 0 && humans.every((p) => g.ready[p.id]);
}

function allAliveVoted(g) {
  return alivePlayers(g).every((p) => !!g.votes[p.id]);
}

export function act(g, playerId, action, payload = {}, now = Date.now()) {
  if (g.phase === "over") throw new Error("Партия уже завершена");
  const actor = byId(g, playerId);
  if (!actor) throw new Error("Игрок не найден");

  if (action === "chat") {
    if (!actor.alive) throw new Error("Выбывшие наблюдают молча");
    if (g.phase !== "day" && g.phase !== "vote" && g.phase !== "dawn") {
      throw new Error("Ночью за столом тишина");
    }
    const text = String(payload.text || "").trim().slice(0, 180);
    if (!text) return;
    g.chat.push({
      id: g.seq++,
      time: now,
      day: g.day,
      phase: g.phase,
      from: actor.id,
      name: actor.name,
      text,
      targetId: payload.targetId || null,
    });
    if (g.chat.length > 90) g.chat.splice(0, g.chat.length - 90);
    return;
  }

  if (action === "ready") {
    if (!actor.alive && g.phase !== "reveal") return;
    g.ready[actor.id] = true;
    if (g.phase === "reveal" && allHumansReady(g)) {
      startNight(g, now);
    } else if (g.phase === "day" && allHumansReady(g)) {
      startVote(g, now);
    }
    return;
  }

  if (action === "night") {
    if (g.phase !== "night") throw new Error("Сейчас не ночь");
    if (!actor.alive) throw new Error("Вы уже выбыли");
    const allowed = validNightTargets(g, actor);
    if (!allowed.includes(payload.targetId)) {
      throw new Error("Эту цель нельзя выбрать");
    }
    g.nightActions[actor.id] = payload.targetId;
    if (allNightActionsSubmitted(g)) {
      resolveNight(g, now);
    }
    return;
  }

  if (action === "vote") {
    if (g.phase !== "vote") throw new Error("Сейчас нет голосования");
    if (!actor.alive) throw new Error("Вы уже выбыли");
    const targetId = payload.targetId;
    if (targetId !== "skip") {
      const target = byId(g, targetId);
      if (!target || !target.alive || target.id === actor.id) {
        throw new Error("Нельзя голосовать за эту цель");
      }
    }
    g.votes[actor.id] = targetId;
    if (allAliveVoted(g)) {
      resolveVote(g, now);
    }
    return;
  }

  throw new Error("Неизвестное действие");
}

// Умные боты: ночные ходы, живой чат днём, голосование
const DAY_LINES = {
  suspect: [
    "Что-то {T} слишком тихо сидит… подозрительно!",
    "Мне не нравится взгляд {T}. Давайте присмотримся.",
    "Ставлю бокал шампанского, что {T} из мафии!",
    "{T} явно что-то недоговаривает, проверьте его.",
    "Интуиция кричит мне: {T} — мафия.",
  ],
  sheriffHint: [
    "Слушайте сюда: у меня есть точная инфа — {T} это МАФИЯ! Голосуем!",
    "Я проверял досье. {T} точно из семьи, выносим его сегодня!",
  ],
  defend: [
    "Эй, я вообще мирный! Не тратьте голоса зря.",
    "Спокойно, я чист как слеза. Ищите среди тех, кто давит!",
    "Очень удобно валить на меня, да? Вот кто реально палится!",
  ],
  flirt: [
    "Ночка была жаркой… кто-то точно не выспался 💋",
    "У кого тут не сработал план? Признавайтесь, пупсики 😘",
    "В нашем клубе все притворяются ангелами, а зря!",
  ],
  calm: [
    "Не спешите, давайте посмотрим, кто за кого проголосует.",
    "Слишком тихо за столом… мафия точно потирает руки.",
    "Думаю, пора переходить к голосованию, пока не стемнело.",
  ],
};

export function stepBots(g, now = Date.now(), rng = Math.random) {
  let changed = false;

  // Переход фаз по таймеру
  if (g.phase !== "over" && g.phaseEndsAt && now >= g.phaseEndsAt) {
    if (g.phase === "reveal") {
      startNight(g, now);
      return true;
    }
    if (g.phase === "night") {
      // Доделываем ходы за замешкавшихся ботов перед рассветом
      fillBotNightActions(g, rng);
      resolveNight(g, now);
      return true;
    }
    if (g.phase === "dawn") {
      startDay(g, now);
      return true;
    }
    if (g.phase === "day") {
      startVote(g, now);
      return true;
    }
    if (g.phase === "vote") {
      fillBotVotes(g, rng);
      resolveVote(g, now);
      return true;
    }
    if (g.phase === "verdict") {
      g.day += 1;
      startNight(g, now);
      return true;
    }
  }

  // Активные действия ботов внутри фаз
  if (g.phase === "night") {
    const bots = alivePlayers(g).filter(
      (p) => p.bot && ROLES[p.role].night && !g.nightActions[p.id] && validNightTargets(g, p).length > 0,
    );
    if (bots.length > 0) {
      // Делаем по одному боту за тик, чтобы выглядело живо
      const bot = bots[0];
      const targetId = pickBotNightTarget(g, bot, rng);
      if (targetId) {
        g.nightActions[bot.id] = targetId;
        changed = true;
        if (allNightActionsSubmitted(g)) {
          resolveNight(g, now);
        }
      }
    }
  } else if (g.phase === "day") {
    const quietBots = alivePlayers(g).filter((p) => p.bot && (g.botSpokenDay[p.id] || 0) < 1);
    if (quietBots.length > 0 && rng() < 0.55) {
      const bot = pick(quietBots, rng);
      g.botSpokenDay[bot.id] = (g.botSpokenDay[bot.id] || 0) + 1;
      const msg = composeBotMessage(g, bot, rng);
      if (msg) {
        g.chat.push({
          id: g.seq++,
          time: now,
          day: g.day,
          phase: g.phase,
          from: bot.id,
          name: bot.name,
          text: msg.text,
          targetId: msg.targetId || null,
        });
        if (g.chat.length > 90) g.chat.splice(0, g.chat.length - 90);
        changed = true;
      }
    }
  } else if (g.phase === "vote") {
    const unvotedBots = alivePlayers(g).filter((p) => p.bot && !g.votes[p.id]);
    if (unvotedBots.length > 0) {
      const bot = unvotedBots[0];
      g.votes[bot.id] = pickBotVote(g, bot, rng);
      changed = true;
      if (allAliveVoted(g)) {
        resolveVote(g, now);
      }
    }
  }

  return changed;
}

function pickBotNightTarget(g, bot, rng) {
  const allowed = validNightTargets(g, bot);
  if (!allowed.length) return null;
  if (isMafiaRole(bot.role)) {
    // Если союзник-мафиози уже выбрал цель, поддерживаем её
    const allyChoice = alivePlayers(g)
      .filter((p) => isMafiaRole(p.role) && g.nightActions[p.id])
      .map((p) => g.nightActions[p.id])
      .find((tid) => allowed.includes(tid));
    if (allyChoice) return allyChoice;
  }
  return pick(allowed, rng);
}

function fillBotNightActions(g, rng) {
  for (const p of alivePlayers(g)) {
    if (p.bot && ROLES[p.role].night && !g.nightActions[p.id]) {
      const tid = pickBotNightTarget(g, p, rng);
      if (tid) g.nightActions[p.id] = tid;
    }
  }
}

function pickBotVote(g, bot, rng) {
  const others = alivePlayers(g).filter((p) => p.id !== bot.id);
  if (!others.length) return "skip";

  // Комиссар голосует за найденного мафиози
  if (bot.role === "sheriff") {
    const knownMaf = others.find((p) => g.sheriffChecks[p.id]?.isMafia);
    if (knownMaf) return knownMaf.id;
  }

  // Мафия голосует за мирных (и старается поддержать голос союзника)
  if (isMafiaRole(bot.role)) {
    const innocents = others.filter((p) => !isMafiaRole(p.role));
    if (innocents.length) {
      const allyVote = alivePlayers(g)
        .filter((p) => isMafiaRole(p.role) && g.votes[p.id] && g.votes[p.id] !== "skip")
        .map((p) => g.votes[p.id])
        .find((tid) => innocents.some((i) => i.id === tid));
      return allyVote || pick(innocents, rng).id;
    }
  }

  // Остальные иногда присоединяются к текущему лидеру голосования
  const tallies = {};
  for (const v of Object.values(g.votes)) {
    if (v && v !== "skip" && v !== bot.id) tallies[v] = (tallies[v] || 0) + 1;
  }
  const top = Object.entries(tallies).sort((a, b) => b[1] - a[1])[0];
  if (top && rng() < 0.45) return top[0];
  if (rng() < 0.12) return "skip";
  return pick(others, rng).id;
}

function fillBotVotes(g, rng) {
  for (const p of alivePlayers(g)) {
    if (p.bot && !g.votes[p.id]) {
      g.votes[p.id] = pickBotVote(g, p, rng);
    }
  }
}

function composeBotMessage(g, bot, rng) {
  const others = alivePlayers(g).filter((p) => p.id !== bot.id);
  if (!others.length) return null;

  // Если на бота недавно указали в чате — защищается
  const accused = g.chat.slice(-4).some((m) => !m.system && m.targetId === bot.id);
  if (accused && rng() < 0.7) {
    return { text: pick(DAY_LINES.defend, rng) };
  }

  // Комиссар раскрывает проверенного мафиози
  if (bot.role === "sheriff") {
    const knownMaf = others.find((p) => g.sheriffChecks[p.id]?.isMafia);
    if (knownMaf) {
      return {
        text: pick(DAY_LINES.sheriffHint, rng).replace("{T}", knownMaf.name),
        targetId: knownMaf.id,
      };
    }
  }

  if (bot.role === "beauty" && rng() < 0.5) {
    return { text: pick(DAY_LINES.flirt, rng) };
  }

  if (rng() < 0.65) {
    const pool = isMafiaRole(bot.role)
      ? others.filter((p) => !isMafiaRole(p.role))
      : others;
    const target = pick(pool.length ? pool : others, rng);
    return {
      text: pick(DAY_LINES.suspect, rng).replace("{T}", target.name),
      targetId: target.id,
    };
  }

  return { text: pick(DAY_LINES.calm, rng) };
}

// Безопасная проекция состояния для конкретного игрока (скрывает чужие роли!)
export function viewFor(g, viewerId) {
  const viewer = byId(g, viewerId);
  const viewerIsMafia = viewer && isMafiaRole(viewer.role);
  const revealAll = g.phase === "over";

  const players = g.players.map((p) => {
    const showRole =
      revealAll ||
      !p.alive ||
      p.id === viewerId ||
      (viewerIsMafia && isMafiaRole(p.role));
    return {
      id: p.id,
      name: p.name,
      bot: p.bot,
      avatar: p.avatar,
      alive: p.alive,
      eliminatedDay: p.eliminatedDay,
      eliminatedBy: p.eliminatedBy,
      role: showRole ? p.role : null,
      ready: !!g.ready[p.id],
      voted: !!g.votes[p.id],
    };
  });

  // Союзники-мафиози видят выбор друг друга ночью
  const mafiaNightPicks = {};
  if (g.phase === "night" && viewerIsMafia) {
    for (const p of g.players) {
      if (isMafiaRole(p.role) && g.nightActions[p.id]) {
        mafiaNightPicks[p.id] = g.nightActions[p.id];
      }
    }
  }

  return {
    phase: g.phase,
    day: g.day,
    phaseEndsAt: g.phaseEndsAt,
    players,
    you: viewer
      ? {
          id: viewer.id,
          role: viewer.role,
          alive: viewer.alive,
          nightTarget: g.nightActions[viewer.id] || null,
          validNightTargets: g.phase === "night" ? validNightTargets(g, viewer) : [],
          vote: g.votes[viewer.id] || null,
          ready: !!g.ready[viewer.id],
          notes: g.privateNotes[viewer.id] || [],
          sheriffChecks: viewer.role === "sheriff" ? g.sheriffChecks : {},
        }
      : null,
    mafiaNightPicks,
    votes: g.phase === "vote" || g.phase === "verdict" || g.phase === "over" ? g.votes : {},
    lastDawn: g.lastDawn,
    lastVerdict: g.lastVerdict,
    chat: g.chat.slice(-45),
    winner: g.winner,
    winReason: g.winReason,
  };
}
