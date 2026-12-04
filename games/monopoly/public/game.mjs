import { matchSnapshot } from "./match-snapshots.mjs";
import {
  botBid, botBidLimit, botCanAffordBail, botInvestment, botLiquidation,
  botOffer, botTradeReply, clearLeader,
} from "./bot-strategy.mjs";
const gameId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
const street = (name, short, group, price, rent) => ({
  kind: "street",
  name,
  short,
  group,
  price,
  rent,
});
const station = (name, short) => ({
  kind: "station",
  name,
  short,
  price: 200,
  group: "rail",
});
const utility = (name, short, icon) => ({
  kind: "utility",
  name,
  short,
  icon,
  price: 150,
  group: "utility",
});
const event = (kind, name, icon, short = name) => ({ kind, name, icon, short });
export const colors = [
  "#9f7052",
  "#79b4be",
  "#bc77a2",
  "#e39c53",
  "#d77866",
  "#dfbd57",
  "#6a9a73",
  "#6688a5",
];
export const board = [
  event("start", "Старт", "start"),
  street("Житная улица", "Житная", 0, 60, 2),
  event("chest", "Общественная казна", "chest", "Казна"),
  street("Нагатинская улица", "Нагатинская", 0, 60, 4),
  event("tax", "Подоходный налог", "deed", "Налог"),
  station("Рижский вокзал", "Рижский"),
  street("Варшавское шоссе", "Варшавское", 1, 100, 6),
  event("chance", "Шанс", "chance"),
  street("Огарёва улица", "Огарёва", 1, 100, 6),
  street("Первая Парковая улица", "Парковая", 1, 120, 8),
  event("jail", "В тюрьме", "jail", "Тюрьма"),
  street("Улица Полянка", "Полянка", 2, 140, 10),
  utility("Электростанция", "Энергия", "bulb"),
  street("Сретенка", "Сретенка", 2, 140, 10),
  street("Ростовская набережная", "Ростовская", 2, 160, 12),
  station("Курский вокзал", "Курский"),
  street("Рязанский проспект", "Рязанский", 3, 180, 14),
  event("chest", "Общественная казна", "chest", "Казна"),
  street("Улица Вавилова", "Вавилова", 3, 180, 14),
  street("Рублёвское шоссе", "Рублёвка", 3, 200, 16),
  event("park", "Бесплатная парковка", "car", "Парковка"),
  street("Тверская улица", "Тверская", 4, 220, 18),
  event("chance", "Шанс", "chance"),
  street("Пушкинская улица", "Пушкинская", 4, 220, 18),
  street("Площадь Маяковского", "Маяковская", 4, 240, 20),
  station("Казанский вокзал", "Казанский"),
  street("Улица Грузинский Вал", "Груз. Вал", 5, 260, 22),
  street("Улица Чайковского", "Чайковского", 5, 260, 22),
  utility("Водопровод", "Водоканал", "drop"),
  street("Смоленская площадь", "Смоленская", 5, 280, 24),
  event("arrest", "Отправляйтесь в тюрьму", "whistle", "В тюрьму"),
  street("Улица Щусева", "Щусева", 6, 300, 26),
  street("Гоголевский бульвар", "Гоголевский", 6, 300, 26),
  event("chest", "Общественная казна", "chest", "Казна"),
  street("Кутузовский проспект", "Кутузовский", 6, 320, 28),
  station("Ленинградский вокзал", "Ленинград."),
  event("chance", "Шанс", "chance"),
  street("Улица Арбат", "Арбат", 7, 350, 35),
  event("luxury", "Налог на роскошь", "ring", "Роскошь"),
  street("Малая Бронная улица", "М. Бронная", 7, 400, 50),
];
export function boardCoordinates(i) {
  if (i <= 10) return [10 - i, 10];
  if (i <= 20) return [0, 20 - i];
  if (i <= 30) return [i - 20, 0];
  return [10, i - 30];
}
export const tokenNames = [
  "Цилиндр",
  "Автомобиль",
  "Корабль",
  "Терьер",
  "Напёрсток",
  "Ботинок",
  "Кот",
];
export const tokenIcons = ["hat", "car", "ship", "dog", "thimble", "boot", "cat"];
export const hues = [
  "#ca6047",
  "#42749b",
  "#b68b31",
  "#638768",
  "#916694",
  "#7b716b",
];
export const tokenOf = (p) => p?.token ?? p?.slot ?? 0;
export const colorOf = (p) => p?.color ?? p?.slot ?? 0;
export const colorNames = [
  "Коралловый",
  "Синий",
  "Золотой",
  "Зелёный",
  "Сиреневый",
  "Графитовый",
];
export const portraitPath = (token, color) =>
  "/monopoly/miniatures/" + token + (color === token ? "" : "-" + color) + ".webp";
export function appearanceTaken(players, except) {
  const others = players.filter((p) => p.id !== except);
  return { tokens: others.map(tokenOf), colors: others.map(colorOf) };
}
export const practiceSetup = (g) =>
  g.phase === "roll" && !g.lastRoll && g.players.some((p) => p.bot);
export function chooseAppearance(p, input, players) {
  const taken = appearanceTaken(players, p.id);
  const pick = (value, list, takenValues, label) => {
    const chosen =
      value === undefined
        ? list.findIndex((_, i) => !takenValues.includes(i))
        : value;
    requireThat(
      Number.isInteger(chosen) &&
        chosen >= 0 &&
        chosen < list.length &&
        !takenValues.includes(chosen),
      label + " уже занят или недоступен. Выберите другой вариант.",
    );
    return chosen;
  };
  const token = pick(input.token, tokenNames, taken.tokens, "Вариант фигурки"),
    color = pick(input.color, hues, taken.colors, "Цвет");
  Object.assign(p, { token, color });
}
export const bailCost = 50;
export const jailAttempts = 3;
export const jailRemaining = (p) =>
  Math.max(0, jailAttempts - (p?.jailFailures || 0));
function releaseFromJail(p) {
  p.jail = 0;
  p.jailFailures = 0;
}
export const mortgageTerm = 12;
export const shakeThreshold = 200;
function offerSlam(g, p, cause, ticket) {
  if (p.out || g.players[g.turn]?.id !== p.id || g.slamOffer?.used) return;
  g.slamOffer = { actor: p.id, turn: g.turnSerial || 0, cause, ticket };
}
export function shakeTicket(g, p) {
  const offer = g.slamOffer;
  return p &&
    !p.out &&
    g.players[g.turn]?.id === p.id &&
    g.phase === "end" &&
    !g.again &&
    offer?.cause &&
    offer.actor === p.id &&
    offer.turn === (g.turnSerial || 0) &&
    !offer.used
    ? offer.ticket
    : null;
}
export function apologyCost(g, actor) {
  return g.players.filter((p) => p.id !== actor && !p.out).length;
}
function gatherTable(g) {
  const strike = g.scattered;
  const payer = g.players.find((p) => p.id === strike.actor);
  const recipients = g.players.filter((p) => !p.out && p !== payer);
  requireThat(
    payer && payer.balance >= recipients.length,
    "Не хватает денег на извинение.",
  );
  for (const other of recipients) {
    const flow = transfer(g, payer, other, 1, "Извинение за удар по столу");
    note(
      g,
      [payer, " платит 1 ₽ игроку ", other, " в знак извинения."],
      "coins",
      flow,
    );
  }
  note(g, [payer, " извиняется и собирает стол."], "flag");
  g.lastSlam = { ...strike, gatheredAt: Date.now() };
  g.scattered = null;
}
export const mortgageTurns = (g, i) =>
  g.mortgaged?.[i] ? (g.mortgageClock?.[i]?.left ?? mortgageTerm) : 0;
export function mortgageLabel(g, i) {
  const n = mortgageTurns(g, i);
  return "В залоге · " + n + " " + (n === 1 ? "ход" : n < 5 ? "хода" : "ходов");
}
function ageMortgages(g, owner) {
  for (const key of Object.keys(g.mortgaged || {})) {
    if (!g.mortgaged[key] || g.owned[key] !== owner.id) continue;
    const clock = g.mortgageClock?.[key],
      serial = g.turnSerial || 0;
    if (clock?.opened === serial) continue;
    const left = mortgageTurns(g, key) - 1;
    if (left > 0) {
      (g.mortgageClock ||= {})[key] = { ...clock, left };
      continue;
    }
    delete g.owned[key];
    delete g.levels[key];
    delete g.mortgaged[key];
    if (g.mortgageClock) delete g.mortgageClock[key];
    const tile = Number(key);
    note(
      g,
      [
        owner,
        " теряет владение «" +
          board[tile].name +
          "». Срок залога истёк, клетка свободна.",
      ],
      "deed",
      undefined,
      { expiredEstate: { tile, from: owner.id } },
    );
  }
}
export const money = (n) => n.toLocaleString("ru-RU");
export function player(name, slot, bot = false) {
  return {
    id: gameId(),
    name,
    slot,
    bot,
    balance: 1500,
    position: 0,
    jail: 0,
    out: false,
  };
}
export function note(g, message, icon = "flag", flow, context) {
  const mentions = [];
  let text = "";
  for (const part of Array.isArray(message) ? message : [message]) {
    if (typeof part === "object" && part?.id) {
      mentions.push({
        at: text.length,
        id: part.id,
        name: part.name,
        token: tokenOf(part),
        color: colorOf(part),
      });
      text += part.name;
    } else text += part;
  }
  g.log.unshift({
    text,
    mentions,
    icon,
    time: Date.now(),
    round: g.round,
    ...(flow ? { flow } : {}),
    ...context,
  });
}
export function newGame(players, practice = false) {
  const g = {
    players,
    phase: practice ? "roll" : "lobby",
    turn: 0,
    round: 1,
    dice: null,
    doubles: 0,
    again: false,
    owned: {},
    levels: {},
    builtGroups: [],
    mortgaged: {},
    debt: null,
    log: [],
    chats: [],
    lastRoll: null,
    updated: Date.now(),
    host: players[0].id,
  };
  note(
    g,
    practice
      ? "Партия началась. Все фишки на старте."
      : "Комната открыта. Можно приглашать друзей.",
    "flag",
  );
  if (practice) {
    note(g, "Банк выдал каждому по 1 500 ₽.", "bank");
    g.graphHistory = [matchSnapshot(g, "Старт")];
  }
  return g;
}
export function fullSet(g, index, id) {
  const tile = board[index];
  return (
    tile.kind === "street" &&
    board.every((t, i) => t.group !== tile.group || g.owned[i] === id)
  );
}
export const buildCost = (index) =>
  50 * (1 + Math.floor(board[index].group / 2));
export function streetRent(i, level, monopoly = false) {
  return (
    board[i].rent * (level ? [0, 5, 15, 35, 43, 50][level] : monopoly ? 2 : 1)
  );
}
export function rent(g, i, sum = 7) {
  if (g.mortgaged?.[i]) return 0;
  const t = board[i],
    owner = g.owned[i];
  const count = board.filter(
    (v, j) => v.group === t.group && g.owned[j] === owner,
  ).length;
  if (t.kind === "station") return owner ? 25 * 2 ** (count - 1) : 25;
  if (t.kind === "utility") return sum * (owner && count === 2 ? 10 : 4);
  if (t.kind !== "street") return 0;
  const lv = g.levels[i] || 0;
  return streetRent(i, lv, owner && fullSet(g, i, owner));
}
function requireThat(value, message) {
  if (!value) throw Error(message);
}
function next(g) {
  const old = g.turn;
  if (!g.players[old].out && collectDueCleaning(g, g.players[old])) return;
  g.slamOffer = null;
  ageMortgages(g, g.players[old]);
  g.turnSerial = (g.turnSerial || 0) + 1;
  g.builtGroups = [];
  do {
    g.turn = (g.turn + 1) % g.players.length;
  } while (g.players[g.turn].out);
  if (g.turn <= old) g.round++;
  g.doubles = 0;
  g.again = false;
  g.phase = "roll";
  const incoming = g.players[g.turn];
  if (incoming.jail && jailRemaining(incoming) === 0) {
    invoice(g, incoming, bailCost, "Выкуп из тюрьмы");
    g.debt.bail = true;
    g.debt.jailLimit = true;
  }
}
function victory(g) {
  const living = g.players.filter((p) => !p.out);
  if (living.length === 1) {
    g.phase = "won";
    g.turn = g.players.indexOf(living[0]);
    note(g, [living[0], " выигрывает партию!"], "trophy");
    return true;
  }
  return false;
}
export function transfer(g, from, to, amount, reason, estate) {
  if (!amount) return;
  if (from) from.balance -= amount;
  if (to) to.balance += amount;
  const recent = (g.transactions ||= []);
  const seq = (recent.at(-1)?.seq || 0) + 1;
  recent.push({
    seq,
    reason,
    ...(estate ? { estate } : {}),
    amount,
    payer: from?.name || "Банк",
    payee: to?.name || "Банк",
    from: from?.id || null,
    to: to?.id || null,
    time: Date.now(),
  });
  if (recent.length > 48) recent.shift();
  return recent.at(-1);
}
function bankrupt(g, p, owner, rentTile) {
  p.out = true;
  if (g.cleaningBills)
    g.cleaningBills = g.cleaningBills.filter((bill) => bill.debtor !== p.id);
  const flow = transfer(
    g,
    p,
    owner,
    p.balance,
    "Банкротство",
    owner && board[rentTile]?.price
      ? { tile: rentTile, kind: "rent", partial: true }
      : undefined,
  );
  for (const [i, id] of Object.entries(g.owned))
    if (id === p.id) {
      if (owner) g.owned[i] = owner.id;
      else delete g.owned[i];
      if (!owner) {
        delete g.levels[i];
        if (g.mortgaged) delete g.mortgaged[i];
        if (g.mortgageClock) delete g.mortgageClock[i];
      }
    }

  note(g, [p, " выбывает из игры."], "bank", flow);
  if (!victory(g) && g.players[g.turn].id === p.id) next(g);
}
export const auctionStep = 10;
export const auctionFee = (amount) => Math.floor(amount / 10);
function auctionEvent(a, kind, actor = null, amount = 0) {
  if (!a.events) {
    a.events = [{ kind: "open", actor: a.initiator }];
    if (a.leader)
      a.events.push({ kind: "bid", actor: a.leader, amount: a.price });
    for (const pid of a.passed) a.events.push({ kind: "pass", actor: pid });
  }
  a.events.push({ kind, actor, amount, at: Date.now() });
}
function auctionNext(g, after) {
  const a = g.auction,
    players = g.players,
    seat = players.findIndex((p) => p.id === after);
  for (let n = 1; n <= players.length; n++) {
    const p = players[(seat + n) % players.length];
    if (
      !p.out &&
      p.id !== a.leader &&
      !a.passed.includes(p.id) &&
      p.balance >= a.price + auctionStep
    ) {
      a.bidder = p.id;
      a.since = Date.now();
      return;
    }
  }
  const winner = players.find((p) => p.id === a.leader),
    owner = players.find((p) => p.id === a.initiator && !p.out);
  if (winner) {
    const title = board[a.tile].name;
    const flow = transfer(
      g,
      winner,
      null,
      a.price,
      "Покупка на аукционе · " + title,
      { tile: a.tile, kind: "auction" },
    );
    g.owned[a.tile] = winner.id;
    note(g, [winner, " выигрывает торги за «" + title + "»."], "deed", flow);
    if (owner) {
      const fee = transfer(
        g,
        null,
        owner,
        auctionFee(a.price),
        "Комиссия 10% за аукцион · " + title,
        { tile: a.tile, kind: "fee" },
      );
      note(g, [owner, " получает комиссию за торги."], "coins", fee);
    }
  } else
    note(
      g,
      "Торги без ставок · " +
        board[a.tile].name +
        ". Участок остаётся у банка.",
      "deed",
    );
  auctionEvent(a, winner ? "won" : "unsold", winner?.id, winner ? a.price : 0);
  g.lastAuction = {
    ...a,
    finished: true,
    commission: winner && owner ? auctionFee(a.price) : 0,
  };
  g.phase = a.resume;
  g.auction = null;
}
function startAuction(g, p, tile, resume = "end") {
  requireThat(board[tile]?.price && !g.owned[tile], "Участок уже продан.");
  g.auction = {
    id: gameId(),
    tile,
    initiator: p.id,
    leader: null,
    price: 0,
    passed: [],
    events: [{ kind: "open", actor: p.id, at: Date.now() }],
    resume,
  };
  g.phase = "auction";
  note(g, [p, " выставляет на торги «" + board[tile].name + "»."], "deed");
  auctionNext(g, p.id);
}
function auctionAction(g, p, action, input) {
  const a = g.auction;
  requireThat(
    g.phase === "auction" && a && input.auction === a.id,
    "Эти торги уже завершены.",
  );
  const timed = action === "auctionTimeout",
    bidder = g.players.find((q) => q.id === a.bidder);
  requireThat(
    !p.out &&
      (timed
        ? p.id !== a.bidder && Date.now() - a.since > 180000
        : p.id === a.bidder),
    "Сейчас очередь другого участника.",
  );
  if (action === "bid") {
    const amount = input.amount;
    requireThat(
      Number.isSafeInteger(amount) &&
        amount % auctionStep === 0 &&
        amount >= a.price + auctionStep &&
        amount <= p.balance,
      "Ставка должна быть выше предыдущей, кратна 10 ₽ и в пределах вашего баланса.",
    );
    auctionEvent(a, "bid", p.id, amount);
    a.price = amount;
    a.leader = p.id;
    note(
      g,
      [
        p,
        " предлагает " + money(amount) + " ₽ за «" + board[a.tile].name + "».",
      ],
      "deed",
    );
  } else {
    auctionEvent(a, timed ? "timeout" : "pass", bidder.id);
    a.passed.push(bidder.id);
    note(
      g,
      [bidder, timed ? " пропускает ставку по таймеру." : " пасует на торгах."],
      "deed",
    );
  }
  auctionNext(g, bidder.id);
  g.updated = Date.now();
}
export const mortgageValue = (i) => Math.floor(board[i].price / 2);
export const redemptionValue = (i) => Math.ceil((mortgageValue(i) * 110) / 100);
const groupIndices = (i) =>
  board.flatMap((t, j) => (t.group === board[i].group ? [j] : []));
const developedGroup = (g, i) =>
  board[i].kind === "street" && groupIndices(i).some((j) => g.levels[j] > 0);
export const tradable = (g, i) => !g.mortgaged?.[i] && !developedGroup(g, i);
export const buildLimitMessage = "В этой монополии уже использована попытка улучшения. Снова можно в следующий ход или перед дополнительным броском за дубль.";
export function groupsBuiltThisTurn(g) {
  if (g.builtGroups) return g.builtGroups;
  // Before this rule, builds were recorded in the journal. Each seat plays once per round.
  const groups = new Set(), playerId = g.players[g.turn]?.id;
  for (const entry of g.log || []) {
    if (entry.round < g.round) break;
    if (entry.icon === "dice" && entry.text?.startsWith("Дубль! ") && entry.mentions?.[0]?.id === playerId) break;
    if (entry.round === g.round && entry.streetUpgrade?.actor === playerId)
      groups.add(board[entry.streetUpgrade.tile].group);
    const flow = entry.flow;
    if (entry.round === g.round && flow?.from === playerId && flow?.estate?.kind === "build") {
      const tile = board[flow.estate.tile];
      if (tile?.kind === "street") groups.add(tile.group);
    }
  }
  return [...groups];
}
export function canUseUpgrader(g, p) {
  return !!p && !p.out && !p.jail && p === g.players[g.turn] && g.phase === "roll" &&
    !g.debt && !g.scattered?.at && !activeTrade(g);
}
export function canImproveStreet(g, p, i) {
  if (!canUseUpgrader(g, p) || !Number.isInteger(i) ||
      board[i]?.kind !== "street" || g.owned[i] !== p.id) return false;
  const level = g.levels[i] || 0;
  return level < 5 && !groupsBuiltThisTurn(g).includes(board[i].group) &&
    fullSet(g, i, p.id) &&
    groupIndices(i).every(j => !g.mortgaged?.[j] && (g.levels[j] || 0) >= level);
}
export const upgradeWinChance = 0.5;
export const upgradeSpinMs = 3200;
export const upgradeShowMs = upgradeSpinMs + 3000;
export function latestSlotBet(g) {
  if (!g.lastCashBet) return g.lastStreetUpgrade;
  return (g.lastStreetUpgrade?.startsAt ?? -Infinity) > g.lastCashBet.startsAt ? g.lastStreetUpgrade : g.lastCashBet;
}
function slotDraw(g, p, random) {
  const startsAt = Math.max(Date.now(), (latestSlotBet(g)?.startsAt ?? -Infinity) + upgradeShowMs);
  return { id: gameId(), actor: p.id, won: random() < upgradeWinChance, startsAt };
}
export function cashBetLimit(p) {
  const balance = p?.balance;
  return Number.isSafeInteger(balance) ? Math.max(0, Math.min(balance, Number.MAX_SAFE_INTEGER - balance)) : 0;
}
function stakeCash(g, p, payload, random) {
  requireThat(canUseUpgrader(g, p), "Денежную ставку можно сделать перед своим броском.");
  const amount = payload.amount;
  requireThat(Number.isSafeInteger(amount) && amount > 0 && amount <= cashBetLimit(p),
    "Введите целую сумму в пределах игрового баланса.");
  requireThat(payload.turn === (g.turnSerial || 0) && payload.roll === (g.lastRoll || null) &&
    payload.previousBet === (g.lastCashBet?.id || null), "Ставка устарела. Подтвердите сумму ещё раз.");
  const event = { ...slotDraw(g, p, random), kind: "cash", amount };
  g.lastCashBet = event;
  const stake = transfer(g, p, null, amount, "Денежная ставка в апгрейдере");
  if (event.won) {
    note(g, [p, " ставит в апгрейдере " + money(amount) + " ₽."], "bank", stake);
    const prize = transfer(g, null, p, amount * 2, "Выплата апгрейдера");
    note(g, [p, " получает " + money(prize.amount) + " ₽ по ставке " + money(amount) + " ₽."],
      "bank", prize, { cashBet: event });
  } else {
    note(g, [p, " теряет ставку " + money(amount) + " ₽ в апгрейдере."], "bank", stake, { cashBet: event });
  }
}
function stakeStreet(g, p, payload, random) {
  const i = payload.index;
  requireThat(canImproveStreet(g, p, i), "Эту улицу сейчас нельзя поставить в апгрейдер.");
  const level = g.levels[i] || 0;
  requireThat(payload.expectedLevel === level && payload.turn === (g.turnSerial || 0) &&
    payload.roll === (g.lastRoll || null), "Условия ставки изменились. Выберите улицу ещё раз.");
  const result = { ...slotDraw(g, p, random), tile: i, level };
  const { won } = result;
  g.builtGroups = [...groupsBuiltThisTurn(g), board[i].group];
  if (won) g.levels[i] = level + 1;
  else {
    delete g.owned[i];
    delete g.levels[i];
  }
  g.lastStreetUpgrade = result;
  note(g, [p, won ? " выигрывает в апгрейдере · " : " проигрывает в апгрейдере · ",
    board[i].name, won ? (level === 4 ? " получает отель." : " получает ещё один дом.") : " возвращается банку без построек."],
    won ? "house" : "bank", undefined, { streetUpgrade: result });
}
export function estateActions(g, p, i) {
  if (
    !p ||
    p.out ||
    activeTrade(g) ||
    p !== g.players[g.turn] ||
    ["lobby", "won", "auction"].includes(g.phase) ||
    !board[i]?.price ||
    g.owned[i] !== p.id
  )
    return [];
  const lv = g.levels[i] || 0,
    group = groupIndices(i),
    actions = [];
  if (g.mortgaged?.[i]) {
    if (!g.debt && p.balance >= redemptionValue(i)) actions.push("redeem");
    return actions;
  }
  if (
    lv > 0 &&
    group.every((j) => g.owned[j] !== p.id || (g.levels[j] || 0) <= lv)
  )
    actions.push("sellBuilding");
  if (!developedGroup(g, i)) actions.push("mortgage");
  if (canImproveStreet(g, p, i) && p.balance >= buildCost(i))
    actions.push("build");
  return actions;
}
function manageEstate(g, p, i, op) {
  requireThat(
    Number.isInteger(i) && estateActions(g, p, i).includes(op),
    op === "build" && groupsBuiltThisTurn(g).includes(board[i]?.group)
      ? buildLimitMessage : "Сейчас это действие с владением недоступно.",
  );
  const lv = g.levels[i] || 0;
  let delta, verb;
  if (op === "build") {
    g.builtGroups = [...groupsBuiltThisTurn(g), board[i].group];
    g.levels[i] = lv + 1;
    delta = -buildCost(i);
    verb = lv === 4 ? "строит отель" : "строит дом";
  }
  if (op === "sellBuilding") {
    g.levels[i] = lv - 1;
    delta = buildCost(i) / 2;
    verb = lv === 5 ? "продаёт отель, остаются четыре дома" : "продаёт дом";
  }
  if (op === "mortgage") {
    (g.mortgaged ||= {})[i] = true;
    (g.mortgageClock ||= {})[i] = {
      left: mortgageTerm,
      opened: g.turnSerial || 0,
      angleSeed: Math.imul((g.transactions?.at(-1)?.seq || 0) + 1, 1597334677),
    };
    delta = mortgageValue(i);
    verb = "закладывает владение";
  }
  if (op === "redeem") {
    delete g.mortgaged[i];
    if (g.mortgageClock) delete g.mortgageClock[i];
    delta = -redemptionValue(i);
    verb = "выкупает владение";
  }
  const reason = {
    build: lv === 4 ? "Строительство отеля" : "Строительство дома",
    sellBuilding: lv === 5 ? "Продажа отеля" : "Продажа дома",
    mortgage: "Залог",
    redeem: "Выкуп из залога",
  }[op];
  const flow = transfer(
    g,
    delta < 0 ? p : null,
    delta > 0 ? p : null,
    Math.abs(delta),
    reason + " · " + board[i].name,
    { tile: i, kind: op === "sellBuilding" ? "sale" : op },
  );
  note(
    g,
    p.name +
      " " +
      verb +
      " · " +
      board[i].name +
      " · " +
      (delta > 0 ? "+" : "−") +
      money(Math.abs(delta)) +
      " ₽.",
    "bank",
    flow,
  );
}
function invoice(g, p, amount, reason, owner, { cleanup, discount } = {}) {
  const bill = {
    id: gameId(),
    debtor: p.id,
    creditor: owner?.id || null,
    amount,
    reason,
    tile: p.position,
    ...(discount && { discount }),
  };
  if (cleanup) deferCleaning(g, bill, cleanup);
  else {
    g.debt = bill;
    g.phase = "payment";
  }
  note(
    g,
    "К оплате · " +
      p.name +
      " → " +
      (owner?.name || "Банк") +
      " · " +
      money(amount) +
      " ₽ · " +
      reason +
      ".",
    "coins",
    {
      pending: true,
      from: p.id,
      to: owner?.id || null,
      amount,
      payer: p.name,
      payee: owner?.name || "Банк",
      reason,
      ...(discount && { discount }),
    },
  );
}
export function liquidationValue(g, p) {
  let available = p.balance;
  for (const id of Object.keys(g.owned)) {
    const i = Number(id);
    if (g.owned[i] !== p.id) continue;
    if (g.levels[i]) available += (g.levels[i] * buildCost(i)) / 2;
    if (
      !g.mortgaged?.[i] &&
      !groupIndices(i).some((j) => g.owned[j] !== p.id && g.levels[j] > 0)
    )
      available += mortgageValue(i);
  }
  return available;
}
export const cleaningFees = { puddle: 25, pile: 50 };
export const visitDiscounts = { puddle: 1, pile: 3, slippers: 4 };
export function visitRent(g, tile, sum, guest) {
  const base = rent(g, tile, sum);
  const marks = new Set(
    (g.cleaningBills || []).filter((b) => b.tile === tile).map((b) => b.cleanup),
  );
  if (guest && g.slippers?.some((s) => s.tile === tile && s.guest === guest))
    marks.add("slippers");
  const kinds = Object.keys(visitDiscounts).filter((kind) => marks.has(kind));
  const percent = kinds.reduce((n, kind) => n + visitDiscounts[kind], 0);
  return { base, kinds, percent, amount: Math.round((base * (100 - percent)) / 100) };
}
export const cleaningTerm = 5;
function deferCleaning(g, bill, kind) {
  const bills = (g.cleaningBills ||= []);
  const slots = new Set(
    bills
      .filter((other) => other.tile === bill.tile)
      .map((other) => other.slot),
  );
  let slot = 0;
  while (slots.has(slot)) slot++;
  Object.assign(bill, {
    cleanup: kind,
    left: cleaningTerm,
    opened: g.turnSerial || 0,
    slot,
  });
  bills.push(bill);
}
export function migrateCleaning(g) {
  if (g.phase === "payment" && g.debt?.cleanup && g.debt.opened == null) {
    deferCleaning(g, g.debt, g.debt.cleanup);
    g.debt = null;
    g.phase = "end";
  }
}
function collectDueCleaning(g, p) {
  const serial = g.turnSerial || 0;
  const bills = (g.cleaningBills || []).filter((bill) => bill.debtor === p.id);
  for (const bill of bills) {
    if (bill.opened !== serial && bill.agedAt !== serial) {
      bill.left = Math.max(0, bill.left - 1);
      bill.agedAt = serial;
    }
  }
  const due = bills.find((bill) => bill.left === 0);
  if (!due) return false;
  g.debt = due;
  g.phase = "payment";
  return true;
}
export const visitStamp = (g) =>
  (g.turnSerial || 0) + ":" + (g.lastRoll || "start");
const rentKey = (tile, guest, host) => [tile, guest, host].join(":");

export function guestRent(g, tile, guest, host) {
  const key = rentKey(tile, guest, host);
  if (g.guestBook?.[key]) return g.guestBook[key];
  // Rooms from before the guest book already have settled receipts in their journal.
  let count = 0,
    total = 0;
  for (const entry of g.log) {
    const f = entry.flow;
    if (
      !f ||
      f.pending ||
      f.estate?.partial ||
      f.from !== guest ||
      f.to !== host
    )
      continue;
    if (
      (f.estate?.kind === "rent" && f.estate.tile === tile) ||
      f.reason === "Аренда · " + board[tile].name
    ) {
      count++;
      total += f.amount;
    }
  }
  return { count, total };
}

// Older rooms only recorded landings and their rent receipts in the journal.
export function streetVisitRun(g, tile) {
  if (g.streetVisitors?.[tile]) return g.streetVisitors[tile];
  let run = null,
    receipt = null;
  for (const entry of g.log) {
    const f = entry.flow;
    if (f?.pending && f.reason === "Аренда · " + board[tile].name) receipt = f;
    if (entry.landing !== tile) continue;
    const guest = entry.mentions?.[0]?.id;
    const host = guest && receipt?.from === guest ? receipt.to : null;
    if (!guest || !host) break;
    if (!run) run = { guest, host, count: 1 };
    else {
      if (run.guest === guest && run.host === host) run.count++;
      break;
    }
    receipt = null;
  }
  return run;
}
export function visitOptions(g, p, tile) {
  const options = { slippers: false, prank: false };
  if (
    !p ||
    p.out ||
    p.position !== tile ||
    g.scattered?.at ||
    ["won", "lobby"].includes(g.phase)
  )
    return options;
  const host = g.owned[tile];
  if (g.phase !== "end" || g.players[g.turn] !== p || !host || host === p.id)
    return options;
  const stamp = visitStamp(g);
  options.prank = g.lastPrank !== stamp;
  if (
    board[tile].kind === "street" &&
    !(g.slippers || []).some((s) => s.tile === tile && s.guest === p.id)
  ) {
    const key = rentKey(tile, p.id, host),
      paid = g.lastPayment;
    const justPaid = g.paidVisit
      ? g.paidVisit.key === key && g.paidVisit.stamp === stamp
      : paid?.roll === g.lastRoll &&
        paid?.flow?.from === p.id &&
        paid?.flow?.to === host &&
        paid?.flow?.reason === "Аренда · " + board[tile].name;
    const run = streetVisitRun(g, tile);
    options.slippers = Boolean(
      justPaid && run?.guest === p.id && run.host === host && run.count >= 2,
    );
  }
  return options;
}

function visitAction(g, p, action, payload) {
  const tile = p.position,
    host = g.owned[tile],
    stamp = visitStamp(g);
  requireThat(
    tile === payload.tile && stamp === payload.visit,
    "Фишки уже переместились.",
  );
  const options = visitOptions(g, p, tile);
  requireThat(host === payload.host, "У клетки сменился владелец.");
  if (action === "leaveSlippers") {
    requireThat(
      options.slippers,
      "Тапочки можно оставить, если вы дважды подряд были гостем этой улицы и оплатили аренду.",
    );
    (g.slippers ||= []).push({ tile, guest: p.id, host });
    note(
      g,
      [p, " оставляет свои тапочки · " + board[tile].name + ". Скидка на следующие визиты −4%."],
      "house",
      undefined,
      { visitSound: "slippers" },
    );
    return;
  }
  requireThat(
    options.prank &&
      typeof payload.kind === "string" &&
      Object.hasOwn(cleaningFees, payload.kind),
    "Эта выходка доступна только на чужой клетке один раз за визит.",
  );
  const puddle = payload.kind === "puddle";
  note(
    g,
    [
      p,
      puddle ? " оставляет лужу" : " оставляет кучку",
      " · " + board[tile].name + ".",
    ],
    "pin",
    undefined,
    { visitSound: payload.kind },
  );
  invoice(
    g,
    p,
    cleaningFees[payload.kind],
    "Уборка " + (puddle ? "лужи" : "кучки") + " · " + board[tile].name,
    null,
    { cleanup: payload.kind },
  );
  g.lastPrank = stamp;
  g.updated = Date.now();
}
function settle(g, p) {
  const bill = g.debt;
  requireThat(
    g.phase === "payment" && bill?.debtor === p.id && p.balance >= bill.amount,
    "Для оплаты нужно пополнить баланс.",
  );
  recordPayment(g, p, bill);
  g.debt = null;
  if (bill.bail) {
    releaseFromJail(p);
    g.phase = "roll";
  } else g.phase = "end";
  if (bill.cleanup) collectDueCleaning(g, p);
}
function recordPayment(g, p, bill) {
  const owner = g.players.find((q) => q.id === bill.creditor);
  if (owner && board[bill.tile]?.kind === "street") {
    const key = rentKey(bill.tile, p.id, owner.id);
    const { count, total } = guestRent(g, bill.tile, p.id, owner.id);
    (g.guestBook ||= {})[key] = {
      count: count + 1,
      total: total + bill.amount,
    };
    g.paidVisit = { key, stamp: visitStamp(g) };
  }
  const flow = transfer(
    g,
    p,
    owner,
    bill.amount,
    bill.reason,
    owner && board[bill.tile]?.price
      ? { tile: bill.tile, kind: "rent" }
      : undefined,
  );
  const text =
    p.name +
    " → " +
    (owner?.name || "Банк") +
    " · " +
    money(bill.amount) +
    " ₽ · " +
    bill.reason;
  if (bill.discount) flow.discount = bill.discount;
  if (!bill.cleanup && !bill.bail && bill.amount >= shakeThreshold)
    offerSlam(g, p, "loss", "p" + flow.seq);
  g.lastPayment = { id: bill.id, roll: g.lastRoll, text, flow };
  note(g, "Оплачено · " + text + ".", "coins", flow);
  if (bill.cleanup)
    g.cleaningBills = g.cleaningBills.filter((other) => other.id !== bill.id);
}
function defaultDebt(g, p) {
  const bill = g.debt,
    owner = g.players.find((q) => q.id === bill.creditor);
  note(
    g,
    [
      p,
      " объявляет банкротство. Получатель — ",
      owner || "Банк",
      ", остаток " + money(p.balance) + " ₽ и владения.",
    ],
    "bank",
  );
  g.debt = null;
  bankrupt(g, p, owner, bill.tile);
}
function automaticPayment(g, p) {
  const bill = g.debt.id;
  if (p.balance >= g.debt.amount) return act(g, p.id, "payDebt", { bill });
  if (liquidationValue(g, p) < g.debt.amount)
    return act(g, p.id, "declareBankruptcy", { bill });
  for (const op of ["sellBuilding", "mortgage"]) {
    const index = Object.keys(g.owned)
      .map(Number)
      .find((i) => estateActions(g, p, i).includes(op));
    if (index !== undefined) return act(g, p.id, op, { index });
  }
  throw Error("Не удалось завершить расчёт.");
}
export function timeoutSalePlan(g) {
  if (g.phase !== "payment" || !g.debt) return null;
  const debtor = g.players.find((p) => p.id === g.debt.debtor);
  if (
    !debtor ||
    debtor.balance >= g.debt.amount ||
    !Object.keys(g.levels).some(
      (i) => g.owned[i] === debtor.id && g.levels[i] > 0,
    ) ||
    liquidationValue(g, debtor) < g.debt.amount
  )
    return null;
  const preview = {
    ...g,
    players: g.players.map((p) => ({ ...p })),
    owned: { ...g.owned },
    levels: { ...g.levels },
    mortgaged: { ...g.mortgaged },
    graphHistory: [...(g.graphHistory || [])],
    mortgageClock: { ...g.mortgageClock },
    slamOffer: g.slamOffer && { ...g.slamOffer },
    log: [],
    trades: [],
    transactions: [],
  };
  const p = preview.players.find((q) => q.id === debtor.id);
  while (preview.debt && p.balance < g.debt.amount)
    automaticPayment(preview, p);
  const sales = Object.keys(g.levels)
    .map(Number)
    .filter((i) => g.levels[i] > preview.levels[i])
    .map((i) => ({ index: i, from: g.levels[i], to: preview.levels[i] }));
  if (!sales.length) return null;
  const mortgages = Object.keys(preview.mortgaged)
    .map(Number)
    .filter((i) => preview.mortgaged[i] && !g.mortgaged?.[i]);
  return { bill: g.debt.id, sales, mortgages };
}
function jail(g, p, roll) {
  roll.arrested = true;
  p.position = 10;
  p.jail = 1;
  p.jailFailures = 0;
  offerSlam(g, p, "arrest", "j" + roll.id);
  g.again = false;
  g.doubles = 0;
  g.phase = "end";
  note(g, [p, " отправляется в тюрьму."], "jail", undefined, { arrival: 10 });
}
const chanceCards = [
  ["Премия за проект", 100],
  ["Ремонт автомобиля", -50],
  ["Выигрыш в лотерее", 150],
  ["Билет до старта", "go"],
  ["Штраф за парковку", -30],
  ["Ордер на арест", "jail"],
];
const chestCards = [
  ["Возврат налога", 75],
  ["Дивиденды банка", 100],
  ["Взнос на ремонт", -40],
  ["Наследство", 200],
  ["Оплата страховки", -50],
  ["Прибыль от выставки", 50],
];
export function cardDeckFor(title) {
  if (chanceCards.some(([name]) => name === title)) return "chance";
  if (chestCards.some(([name]) => name === title)) return "chest";
  return null;
}
function rewardStart(g, p, roll, kind) {
  const amount = kind === "pass" ? 200 : 400;
  const reason =
    kind === "pass"
      ? "Проход через старт"
      : kind === "card"
        ? "Билет до старта"
        : "Остановка на старте";
  const flow = transfer(g, null, p, amount, reason);
  (roll.startRewards ||= []).push({ kind, amount });
  note(
    g,
    [
      p,
      kind === "pass"
        ? " проходит старт"
        : kind === "card"
          ? " приезжает на старт по карте"
          : " попадает на старт",
      " · +" + amount + " ₽.",
    ],
    "flag",
    flow,
    kind === "card" ? { arrival: 0 } : undefined,
  );
}
function land(g, p, sum, random, roll) {
  const t = board[p.position];
  if (t.kind === "street") {
    const prev = streetVisitRun(g, p.position),
      host = g.owned[p.position] || null;
    (g.streetVisitors ||= {})[p.position] = {
      guest: p.id,
      host,
      count: prev?.guest === p.id && prev.host === host ? 2 : 1,
    };
  }
  g.phase = "end";
  note(g, [p, " — " + t.name + "."], t.icon || "pin", undefined, {
    landing: p.position,
  });
  if (t.price) {
    const id = g.owned[p.position];
    if (!id) {
      g.phase = "buy";
      return;
    }
    if (id !== p.id) {
      const quote = visitRent(g, p.position, sum, p.id),
        owner = g.players.find((q) => q.id === id);
      if (quote.amount) {
        invoice(g, p, quote.amount, "Аренда · " + t.name, owner, {
          discount: quote.percent ? quote : undefined,
        });
        if (g.cleaningBills?.some((b) => b.tile === p.position && b.debtor !== p.id))
          roll.messBill = g.debt.id;
      }
      else
        note(g, t.name + " в залоге. Аренда не взимается.", "bank", undefined, {
          actors: [p.id, id],
        });
    }
    return;
  }
  if (t.kind === "arrest") return jail(g, p, roll);
  if (t.kind === "tax" || t.kind === "luxury") {
    const amount = t.kind === "tax" ? 200 : 100;
    invoice(g, p, amount, t.name);
    return;
  }
  if (t.kind === "chance" || t.kind === "chest") {
    const pack = t.kind === "chance" ? chanceCards : chestCards;
    const [title, value] = pack[Math.floor(random() * pack.length)];
    roll.card = { kind: t.kind, title, value };
    if (value === "jail") return jail(g, p, roll);
    if (value === "go") {
      p.position = 0;
      rewardStart(g, p, roll, "card");
      return;
    }
    const flow = value > 0 ? transfer(g, null, p, value, title) : null;
    note(
      g,
      title + " · " + (value > 0 ? "+" : "−") + Math.abs(value) + " ₽.",
      t.icon,
      flow,
      { actors: [p.id] },
    );
    if (value < 0) {
      invoice(g, p, -value, title);
      if (-value >= shakeThreshold || -value * 4 >= p.balance)
        offerSlam(g, p, "card", "c" + roll.id);
    }
  }
}
function makeTradeSide(g, input, owner, pledgedTile) {
  requireThat(
    input && Array.isArray(input.tiles) && input.tiles.length <= board.length,
    "Выберите владения для обмена.",
  );
  const { cash, tiles } = input;
  requireThat(
    Number.isSafeInteger(cash) && cash >= 0 && cash <= owner.balance,
    "Проверьте сумму и доступный баланс.",
  );
  requireThat(
    tiles.every(
      (i) =>
        Number.isInteger(i) &&
        board[i]?.price &&
        g.owned[i] === owner.id &&
        (i === pledgedTile ? !!g.mortgaged?.[i] : tradable(g, i)),
    ) && new Set(tiles).size === tiles.length,
    "Одно из владений недоступно.",
  );
  return {
    cash,
    tiles: [...tiles],
    levels: tiles.map((i) => g.levels[i] || 0),
  };
}

function sideAvailable(g, id, side, pledgedTile, extraCash = 0) {
  const owner = g.players.find((p) => p.id === id);
  return (
    owner &&
    !owner.out &&
    owner.balance >= side.cash + extraCash &&
    side.tiles.every(
      (i, k) =>
        g.owned[i] === id &&
        (i === pledgedTile ? !!g.mortgaged?.[i] : tradable(g, i)) &&
        (g.levels[i] || 0) === side.levels[k],
    )
  );
}
function offerAvailable(g, t) {
  const tile = t.pledge?.tile, fee = t.pledge?.fee || 0;
  const selling = t.give.tiles.includes(tile);
  return sideAvailable(g, t.from, t.give, selling ? tile : undefined, selling ? 0 : fee) &&
    sideAvailable(g, t.to, t.take, selling ? undefined : tile, selling ? fee : 0);
}

export function activeTrade(g) {
  if (!g?.trades?.length || g.scattered?.at || ["lobby", "won", "auction"].includes(g.phase)) return null;
  const first = g.tradePause?.offerId;
  return (first && g.trades.find(t => t.id === first && t.status === "pending")) ||
    g.trades.findLast(t => t.status === "pending") || null;
}
export function incomingOffer(g, id) {
  const offer = activeTrade(g);
  return offer?.to === id ? offer : null;
}

export function canStartTrade(g, p) {
  return !!p && !p.out && g.phase === "roll" && !g.scattered?.at && !activeTrade(g);
}

export function hasEndAction(g) {
  const p = g.players[g.turn], visit = visitOptions(g, p, p.position);
  return visit.slippers || visit.prank || (!!shakeTicket(g, p) && p.balance >= apologyCost(g, p.id));
}
export function turnEndsAt(g) {
  if (g.phase !== "end" || g.scattered?.at || activeTrade(g) || g.debt) return null;
  return (g.updated || 0) + (hasEndAction(g) ? 16000 : 900);
}

export function advanceFinishedTurn(g, now = Date.now()) {
  const due = turnEndsAt(g);
  if (due === null || now < due) return false;
  act(g, g.players[g.turn].id, "end");
  return true;
}

export function tradeContents(side) {
  const items = side.tiles.map((i) => board[i].name);
  if (side.cash) items.push(money(side.cash) + " ₽");
  return items.join(", ");
}

function closeTrade(g, offer, status) {
  const from = g.players.find((p) => p.id === offer.from),
    to = g.players.find((p) => p.id === offer.to);
  if (status === "accepted") {
    // Validate both legs against the same room revision before transferring anything.
    requireThat(
      offerAvailable(g, offer),
      "Условия обмена изменились.",
    );
    if (offer.pledge) {
      const { tile, fee } = offer.pledge;
      const reason = "Выкуп из залога · " + board[tile].name;
      const buyer = offer.give.tiles.includes(tile) ? to : from;
      const payment = transfer(g, buyer, null, fee, reason, { tile, kind: "redeem" });
      delete g.mortgaged[tile];
      if (g.mortgageClock) delete g.mortgageClock[tile];
      note(g, [buyer, " платит банку " + money(fee) + " ₽ · " + reason + "."], "bank", payment);
    }
    const cash = offer.take.cash - offer.give.cash;
    const flow = transfer(
      g,
      cash > 0 ? to : from,
      cash > 0 ? from : to,
      Math.abs(cash),
      "Доплата при обмене",
    );
    for (const i of offer.give.tiles) g.owned[i] = to.id;
    for (const i of offer.take.tiles) g.owned[i] = from.id;
    note(
      g,
      [
        "Обмен заключён. ",
        from,
        " передаёт " + tradeContents(offer.give) + ", ",
        to,
        " — " + tradeContents(offer.take) + ".",
      ],
      "exchange",
      flow,
      {
        deal: {
          from: from.id,
          to: to.id,
          give: { tiles: [...offer.give.tiles], cash: offer.give.cash },
          take: { tiles: [...offer.take.tiles], cash: offer.take.cash },
        },
      },
    );
  } else {
    const msg =
      status === "countered" ? [to, " предлагает свои условия игроку ", from]
      : status === "declined"
        ? [to, " отклоняет предложение игрока ", from]
        : status === "withdrawn"
          ? [from, " отзывает предложение игроку ", to]
          : ["Предложение ", from, " для ", to, " утратило силу"];
    note(g, [...msg, "."], "exchange");
  }
  offer.status = status;
}
function tradeAction(g, p, action, payload) {
  requireThat(
    !p.out && !["lobby", "won"].includes(g.phase),
    "Обмен доступен участникам начатой партии.",
  );
  const offers = (g.trades ||= []);
  if (action === "offer") {
    const other = g.players.find(
      (q) => q.id === payload.to && q.id !== p.id && !q.out,
    );
    requireThat(other, "Выберите другого игрока.");
    const original = payload.counterTo && offers.find(t => t.id === payload.counterTo &&
      t.status === "pending" && t.to === p.id && t.from === other.id);
    if (payload.counterTo) requireThat(original, "Исходное предложение уже недоступно.");
    requireThat(original || canStartTrade(g, p), "Новый обмен можно предложить до броска кубиков.");
    requireThat(
      original || !offers.some((t) => t.status === "pending" && t.from === p.id),
      "Сначала отзовите своё предыдущее предложение.",
    );
    const pledgedTile = original?.pledge?.tile ?? payload.pledgeTile;
    const selling = original?.pledge && g.owned[pledgedTile] === p.id;
    let pledge;
    if (pledgedTile !== undefined) {
      const price = selling ? payload.take : payload.give, asset = selling ? payload.give : payload.take;
      const buyer = selling ? other : p, owner = selling ? p : other;
      requireThat(Number.isInteger(pledgedTile) && board[pledgedTile]?.price &&
        g.owned[pledgedTile] === owner.id && g.mortgaged?.[pledgedTile] &&
        price?.tiles?.length === 0 && price.cash > 0 &&
        asset?.tiles?.length === 1 && asset.tiles[0] === pledgedTile &&
        asset.cash === 0, "Выберите заложенный участок владельца и укажите цену.");
      pledge = { tile: pledgedTile, fee: redemptionValue(pledgedTile) };
      requireThat(buyer.balance >= price.cash + pledge.fee,
        "На оплату владельцу и выкуп у банка не хватает денег.");
    }
    const give = makeTradeSide(g, payload.give, p, selling ? pledgedTile : undefined),
      take = makeTradeSide(g, payload.take, other, selling ? undefined : pledgedTile);
    requireThat(
      (give.tiles.length || give.cash) &&
        (take.tiles.length || take.cash) &&
        (give.tiles.length || take.tiles.length),
      "Укажите, что отдаёт каждый игрок. В сделке должно быть владение.",
    );
    requireThat(
      (g.debt?.debtor !== p.id || take.cash >= give.cash) &&
        (g.debt?.debtor !== other.id || give.cash >= take.cash),
      "Должник не может уменьшить баланс обменом.",
    );
    const offer = {
      id: gameId(),
      from: p.id,
      to: other.id,
      give,
      take,
      status: "pending",
      time: Date.now(),
      round: g.round,
      ...(pledge && { pledge }),
    };
    if (original) closeTrade(g, original, "countered");
    offers.unshift(offer);
    g.tradePause = { offerId: offer.id, since: g.tradePause?.since ?? offer.time };
    note(
      g,
      [
        p,
        " предлагает обмен. Отдаёт " +
          tradeContents(give) +
          ", запрашивает " +
          tradeContents(take) +
          ". Адресат — ",
        other,
        ".",
      ],
      "exchange",
    );
    const closed = offers.filter((t) => t.status !== "pending").slice(0, 24);
    g.trades = offers.filter(
      (t) => t.status === "pending" || closed.includes(t),
    );
    return;
  }
  const offer = offers.find(
    (t) => t.id === payload.offerId && t.status === "pending",
  );
  requireThat(offer, "Это предложение уже закрыто.");
  if (action === "withdrawOffer") {
    requireThat(
      offer.from === p.id,
      "Отозвать предложение может только отправитель.",
    );
    closeTrade(g, offer, "withdrawn");
  } else {
    requireThat(offer.to === p.id, "Ответить может только получатель.");
    closeTrade(g, offer, action === "acceptOffer" ? "accepted" : "declined");
  }
}

export function act(g, actor, action, payload = {}, random = Math.random) {
  migrateCleaning(g);
  const waiting = activeTrade(g);
  // Older saved rooms can already have offers in flight when loaded for the first time.
  const pausedSince = g.tradePause?.since ?? (waiting && Math.max(waiting.time, g.updated));
  if (waiting && !["chat", "rename", "leave"].includes(action)) {
    const response = ["acceptOffer", "declineOffer"].includes(action) && payload.offerId === waiting.id;
    const counter = action === "offer" && payload.counterTo === waiting.id && payload.to === waiting.from;
    requireThat(actor === waiting.to && (response || counter),
      actor === waiting.to ? "Сначала ответьте на предложение обмена." : "Партия на паузе. Ответить может только получатель предложения.");
  }
  const struck = g.scattered?.at ? g.scattered : null;
  if (action === "shakeTable") {
    const p = g.players.find((q) => q.id === actor),
      ticket = shakeTicket(g, p);
    requireThat(
      !struck && ticket && ticket === payload.ticket,
      "Удар доступен только перед завершением своего хода.",
    );
    requireThat(
      p.balance >= apologyCost(g, actor),
      "Для извинения нужен 1 ₽ на каждого соперника.",
    );
    g.slamOffer = { ...g.slamOffer, used: true };
    g.scattered = { id: gameId(), actor, at: Date.now() };
    g.lastSlam = { ...g.scattered };
    g.updated = g.scattered.at;
    note(g, [p, " бьёт по столу!"], "flag");
    return;
  }
  if (action === "collectTable") {
    requireThat(
      struck && struck.id === payload.shake && actor === struck.actor,
      "Собрать стол может только тот, кто по нему ударил.",
    );
    gatherTable(g);
    g.updated = Date.now();
    return;
  }
  if (struck)
    requireThat(
      ["chat", "rename", "leave", "timeout"].includes(action),
      "Сначала извинитесь и соберите стол.",
    );
  const beforeRound = g.round,
    beforeTurn = g.turnSerial || 0,
    beforePhase = g.phase;
  const first =
    !g.graphHistory?.length && !["lobby", "won"].includes(beforePhase)
      ? matchSnapshot(g, "Раунд " + g.round + " · запись начата")
      : null;
  applyAction(g, actor, action, payload, random);
  if (first && !g.graphHistory?.length) g.graphHistory = [first];
  if (action === "start") g.graphHistory = [matchSnapshot(g, "Старт")];
  if (g.scattered && !g.scattered.at) g.scattered = null;
  for (const t of g.trades || []) {
    if (
      t.status === "pending" &&
      ((t.from === g.debt?.debtor && t.give.cash > t.take.cash) ||
        (t.to === g.debt?.debtor && t.take.cash > t.give.cash) ||
        g.phase === "won" ||
        !offerAvailable(g, t))
    )
      closeTrade(g, t, "expired");
  }
  const pending = activeTrade(g);
  if (pending) {
    g.tradePause = { offerId: pending.id, since: pausedSince ?? g.tradePause?.since ?? Date.now() };
  } else if (waiting || g.tradePause) {
    if (waiting && beforeTurn === (g.turnSerial || 0) && beforePhase === g.phase) {
      g.updated = Date.now() - Math.max(0, pausedSince - g.updated);
    }
    delete g.tradePause;
  }
  const finished = beforePhase !== "won" && g.phase === "won";
  if (
    (finished && g.graphHistory?.at(-1)?.label !== "Финиш") ||
    (!finished && beforeTurn !== (g.turnSerial || 0))
  ) {
    const label = finished
      ? "Финиш"
      : "Раунд " + beforeRound + " · ход " + (beforeTurn + 1);
    (g.graphHistory ||= []).push(matchSnapshot(g, label));
  }
}
function applyAction(g, actor, action, payload, random) {
  const p = g.players.find((q) => q.id === actor);
  requireThat(p, "Игрок не найден.");
  if (
    ["offer", "acceptOffer", "declineOffer", "withdrawOffer"].includes(action)
  ) {
    requireThat(
      g.phase !== "auction" ||
        ["declineOffer", "withdrawOffer"].includes(action),
      "Обмен можно провести после торгов.",
    );
    return tradeAction(g, p, action, payload);
  }
  if (["bid", "auctionPass", "auctionTimeout"].includes(action))
    return auctionAction(g, p, action, payload);
  if (["leaveSlippers", "prank"].includes(action))
    return visitAction(g, p, action, payload);
  if (action === "appearance") {
    const practice = practiceSetup(g) && !p.bot;
    requireThat(
      g.phase === "lobby" || practice,
      "Выбор фигурок завершён. Партия уже началась.",
    );
    const oldToken = tokenOf(p),
      oldColor = colorOf(p);
    chooseAppearance(
      p,
      payload,
      practice ? g.players.filter((q) => !q.bot) : g.players,
    );
    if (practice) {
      const model = g.players.find((q) => q.bot && tokenOf(q) === p.token),
        paint = g.players.find((q) => q.bot && colorOf(q) === p.color);
      if (model) model.token = oldToken;
      if (paint) paint.color = oldColor;
    }
    return;
  }
  if (action === "chat") {
    const msg = String(payload.message || "")
      .trim()
      .slice(0, 320);
    requireThat(msg, "Введите сообщение.");
    g.chatSeq = (g.chatSeq ?? g.chats.length) + 1;
    g.chats.push({
      seq: g.chatSeq,
      sender: p.id,
      name: p.name,
      slot: p.slot,
      color: colorOf(p),
      token: tokenOf(p),
      text: msg,
      time: Date.now(),
    });
    g.chats = g.chats.slice(-70);
    return;
  }
  if (action === "rename") {
    const s = String(payload.name || "")
      .trim()
      .slice(0, 20);
    requireThat(s, "Введите имя.");
    p.name = s;
    return;
  }
  if (action === "ready") {
    requireThat(
      g.phase === "lobby" &&
        g.lobby &&
        actor !== g.host &&
        typeof payload.ready === "boolean",
      "Готовность можно изменить до старта.",
    );
    p.ready = payload.ready;
    return;
  }
  if (action === "start") {
    requireThat(
      g.phase === "lobby" && actor === g.host && g.players.length >= 2,
      "Для старта нужны ведущий и минимум два игрока.",
    );
    requireThat(
      !g.lobby || g.players.every((q) => q.id === g.host || q.ready),
      "Дождитесь готовности всех игроков.",
    );
    g.phase = "roll";
    note(g, "Партия началась. Стартовый капитал — 1 500 ₽.");
    g.updated = Date.now();
    return;
  }
  if (action === "leave") {
    requireThat(g.phase !== "won" && !p.out, "Партия завершена.");
    if (
      g.scattered?.at &&
      (actor === g.scattered.actor ||
        g.players.filter((q) => !q.out).length === 2)
    )
      gatherTable(g);
    const auction = g.auction,
      pendingBuy = g.phase === "buy" && p === g.players[g.turn];
    if (g.phase === "lobby") {
      g.players = g.players.filter((q) => q !== p);
      if (actor === g.host) g.host = g.players[0]?.id ?? null;
      if (g.lobby && !g.players.length) g.lobby.closed = true;
    } else if (g.debt?.debtor === p.id) {
      defaultDebt(g, p);
    } else {
      if (g.debt?.creditor === p.id) {
        note(g, "Аренда отменена. Владелец покинул партию.", "bank");
        g.debt = null;
        g.phase = "end";
      }
      bankrupt(g, p);
    }
    if (auction) {
      if (g.phase === "won") {
        auctionEvent(auction, "cancel");
        g.lastAuction = { ...auction, price: 0, finished: true, commission: 0 };
        g.auction = null;
      } else {
        if (g.phase === "roll") auction.resume = "roll";
        g.phase = "auction";
        auctionEvent(
          auction,
          auction.leader === p.id ? "reset" : "leave",
          p.id,
        );
        if (auction.leader === p.id) {
          auction.leader = null;
          auction.price = 0;
          auction.passed = [];
          note(g, "Лидер покинул торги. Ставки открыты заново.", "deed");
          auctionNext(g, p.id);
        } else if (auction.bidder === p.id) auctionNext(g, p.id);
      }
    } else if (pendingBuy && g.phase !== "won")
      startAuction(g, p, p.position, "roll");
    note(g, [p, " покидает стол."], "flag");
    return;
  }
  if (action === "timeout") {
    requireThat(
      g.phase !== "lobby" &&
        g.phase !== "won" &&
        !p.out &&
        g.players[g.turn] !== p &&
        Date.now() - g.updated > 180000,
      "Время хода ещё не истекло.",
    );
    requireThat(g.phase !== "auction", "Используйте таймер ставки.");
    if (g.scattered?.at) gatherTable(g);
    if (g.phase === "buy") {
      startAuction(g, g.players[g.turn], g.players[g.turn].position);
      g.updated = Date.now();
      return;
    }
    if (g.phase === "payment") {
      const debtor = g.players[g.turn],
        plan = timeoutSalePlan(g);
      if (plan)
        requireThat(
          payload.approval === JSON.stringify(plan),
          "Подтвердите список построек для продажи.",
        );
      note(g, "Время оплаты истекло. Банк проводит расчёт.", "clock");
      while (g.phase === "payment" && g.debt?.debtor === debtor.id)
        automaticPayment(g, debtor);
      if (g.phase === "end" && g.players[g.turn] === debtor) next(g);
    } else {
      note(g, "Ход пропущен по таймеру.", "clock", undefined, {
        actors: [g.players[g.turn].id],
      });
      next(g);
    }
    g.updated = Date.now();
    return;
  }
  requireThat(
    g.phase !== "lobby" &&
      g.phase !== "won" &&
      !p.out &&
      p === g.players[g.turn],
    "Сейчас ходит другой игрок.",
  );
  if (action === "bail") {
    requireThat(
      g.phase === "roll" && p.jail > 0,
      "Выкуп доступен до броска, пока фишка под арестом.",
    );
    if (p.balance < bailCost) {
      invoice(g, p, bailCost, "Выкуп из тюрьмы");
      g.debt.bail = true;
      g.updated = Date.now();
      return;
    }
    const flow = transfer(g, p, null, bailCost, "Выкуп из тюрьмы");
    releaseFromJail(p);
    note(
      g,
      p.name + " платит банку " + money(bailCost) + " ₽ и выходит из тюрьмы.",
      "jail",
      flow,
    );
  } else if (action === "roll") {
    requireThat(g.phase === "roll", "Кубики уже брошены.");
    requireThat(
      !p.jail || jailRemaining(p) > 0,
      "Три броска уже сделаны. Оплатите выход из тюрьмы · 50 ₽.",
    );
    const dice = [1 + Math.floor(random() * 6), 1 + Math.floor(random() * 6)],
      sum = dice[0] + dice[1],
      double = dice[0] === dice[1];
    g.dice = dice;
    g.lastRoll = gameId();
    const roll = {
      id: g.lastRoll,
      actor: p.id,
      jailBefore: p.jail,
      from: p.position,
      to: p.position,
      dice,
      steps: 0,
      card: null,
    };
    g.rolls = [...(g.rolls || []).slice(-7), roll];
    g.again = false;
    note(
      g,
      [p, " бросает кубики: " + dice.join(" + ") + "."],
      "dice",
      undefined,
      { dice },
    );
    if (p.jail) {
      roll.escapeAttempt = (p.jailFailures || 0) + 1;
      g.doubles = 0;
      if (!double) {
        p.jailFailures = roll.escapeAttempt;
        g.phase = "end";
        note(
          g,
          [
            p,
            " остаётся в тюрьме. Без дубля · бросок " +
              roll.escapeAttempt +
              " из " +
              jailAttempts +
              ".",
          ],
          "jail",
        );
        g.updated = Date.now();
        return;
      }
      releaseFromJail(p);
      note(g, [p, " бросает дубль и выходит из тюрьмы бесплатно."], "jail");
    }
    g.again = double && !roll.escapeAttempt;
    g.doubles = g.again ? g.doubles + 1 : 0;
    if (g.doubles >= 3) jail(g, p, roll);
    else {
      if (p.position + sum >= 40)
        rewardStart(g, p, roll, p.position + sum === 40 ? "land" : "pass");
      p.position = (p.position + sum) % 40;
      roll.steps = sum;
      land(g, p, sum, random, roll);
    }
    roll.to = p.position;
  } else if (action === "buy" || action === "pass") {
    requireThat(g.phase === "buy", "Покупка недоступна.");
    const t = board[p.position];
    if (action === "buy") {
      requireThat(p.balance >= t.price, "Не хватает денег.");
      const flow = transfer(g, p, null, t.price, "Покупка · " + t.name, {
        tile: p.position,
        kind: "purchase",
      });
      g.owned[p.position] = p.id;
      note(
        g,
        p.name + " покупает «" + t.name + "» за " + t.price + " ₽.",
        "deed",
        flow,
      );
      g.phase = "end";
    } else startAuction(g, p, p.position);
  } else if (action === "end") {
    requireThat(g.phase === "end", "Сначала завершите действие.");
    if (g.again) {
      g.phase = "roll";
      g.again = false;
      g.builtGroups = [];
      note(g, ["Дубль! ", p, " бросает ещё раз."], "dice");
    } else next(g);
  } else if (action === "stakeStreet") {
    stakeStreet(g, p, payload, random);
  } else if (action === "stakeCash") {
    stakeCash(g, p, payload, random);
  } else if (["build", "sellBuilding", "mortgage", "redeem"].includes(action)) {
    if (["build", "sellBuilding"].includes(action) && payload.expectedLevel !== undefined)
      requireThat(
        (g.levels[payload.index] || 0) === payload.expectedLevel,
        "За время подтверждения застройка изменилась.",
      );
    manageEstate(g, p, payload.index, action);
  } else if (action === "payCleaning") {
    const bill = g.cleaningBills?.find(
      (other) => other.id === payload.bill && other.debtor === actor,
    );
    requireThat(
      bill && !g.debt && ["end", "roll", "buy"].includes(g.phase),
      "Этот счёт сейчас недоступен.",
    );
    requireThat(p.balance >= bill.amount, "Для оплаты нужно пополнить баланс.");
    recordPayment(g, p, bill);
  } else if (action === "payDebt" || action === "declareBankruptcy") {
    requireThat(
      g.phase === "payment" && g.debt?.id === payload.bill,
      "Этот счёт уже закрыт.",
    );
    if (action === "payDebt") settle(g, p);
    else {
      requireThat(
        liquidationValue(g, p) < g.debt.amount,
        "Можно погасить долг за счёт владений.",
      );
      defaultDebt(g, p);
    }
  } else throw Error("Неизвестное действие.");
  g.updated = Date.now();
}
export function addPlayer(g, name, appearance = {}) {
  requireThat(g.phase === "lobby", "Партия уже началась.");
  requireThat(!g.lobby?.closed, "Это лобби закрыто.");
  requireThat(g.players.length < (g.lobby?.capacity || 6), "Стол заполнен.");
  const slot = [0, 1, 2, 3, 4, 5].find(
      (s) => !g.players.some((p) => p.slot === s),
    ),
    p = player(name, slot);
  chooseAppearance(p, appearance, g.players);
  g.players.push(p);
  if (!g.host) g.host = p.id;
  note(g, [p, " за столом."], "people");
  return p;
}
export function botMove(g, random = Math.random) {
  const waiting = activeTrade(g);
  if (waiting) {
    const recipient = g.players.find(p => p.id === waiting.to);
    if (!recipient?.bot) return;
    const sender = g.players.find(p => p.id === waiting.from);
    const reason = botTradeReply(g, waiting, recipient, sender);
    act(g, recipient.id, reason ? "declineOffer" : "acceptOffer", { offerId: waiting.id });
    if (reason) waiting.reason = reason;
    return;
  }
  if (g.phase === "auction") {
    const a = g.auction,
      bidder = g.players.find((q) => q.id === a.bidder);
    if (!bidder?.bot) return;
    const amount = botBid(g, bidder);
    act(g, bidder.id, amount !== null ? "bid" : "auctionPass", {
      auction: a.id,
      amount,
    });
    return;
  }
  const p = g.players[g.turn];
  if (!p.bot || p.out || g.phase === "won" || g.scattered?.at) return;
  if (g.phase === "payment") {
    if (p.balance < g.debt.amount && liquidationValue(g, p) >= g.debt.amount) {
      const move = botLiquidation(g, p);
      if (move) return act(g, p.id, move.op, { index: move.index });
    }
    return automaticPayment(g, p);
  }
  if (g.phase === "buy") {
    const limit = botBidLimit(g, p, p.position, clearLeader(g));
    return act(g, p.id, limit >= board[p.position].price ? "buy" : "pass");
  }
  if (g.phase === "end") return act(g, p.id, "end");
  if (g.phase !== "roll") return;
  const investment = botInvestment(g, p);
  if (investment) return act(g, p.id, investment.op, { index: investment.index });
  if (g.phase === "roll" && p.jail) {
    const bail = !jailRemaining(p) || botCanAffordBail(g, p, bailCost);
    return act(g, p.id, bail ? "bail" : "roll", {}, random);
  }
  const offer = botOffer(g, p);
  if (offer) return act(g, p.id, "offer", offer);
  return act(g, p.id, "roll", {}, random);
}
