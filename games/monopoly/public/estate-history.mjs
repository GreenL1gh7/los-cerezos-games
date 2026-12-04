import { board } from "./game.mjs";
const kinds = {
  Покупка: "purchase",
  "Покупка на аукционе": "auction",
  Аренда: "rent",
  "Строительство дома": "build",
  "Строительство отеля": "build",
  "Продажа дома": "sale",
  "Продажа отеля": "sale",
  Залог: "mortgage",
  "Выкуп из залога": "redeem",
  "Комиссия 10% за аукцион": "fee",
};
export const estateKindForReason = (reason) => kinds[reason?.split(" · ")[0]];
const propertyIds = new Map(
  board.flatMap((t, i) =>
    t.price
      ? [
          [t.name, i],
          [t.short, i],
        ]
      : [],
  ),
);
const num = (s) => Number(String(s).replace(/\s/g, ""));
const literal = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function nameId(name, players) {
  if (!name || name === "Банк") return null;
  const matches = players.filter((p) => p.name === name);
  return matches.length === 1 ? matches[0].id : "name:" + name;
}
export function journalParticipants(entry, players) {
  const found = new Set(
    [
      ...(entry.actors || []),
      ...(entry.mentions || []).map((m) => m.id),
      entry.flow?.from,
      entry.flow?.to,
      entry.deal?.from,
      entry.deal?.to,
    ].filter(Boolean),
  );
  for (const key of ["payer", "payee"]) {
    const flow = entry.flow;
    if (
      flow &&
      flow[key] &&
      flow[key] !== "Банк" &&
      !flow[key === "payer" ? "from" : "to"]
    ) {
      const id = nameId(flow[key], players);
      if (id) found.add(id);
    }
  }
  if (!found.size)
    for (const p of players) {
      if (
        p.name &&
        players.filter((q) => q.name === p.name).length === 1 &&
        new RegExp(
          "(?<![\\p{L}\\p{N}_])" + literal(p.name) + "(?![\\p{L}\\p{N}_])",
          "u",
        ).test(entry.text)
      )
        found.add(p.id);
    }
  return [...found];
}
export function journalPage(game, before, filter = "") {
  const total = game.log.length;
  const entries = [],
    indices = [];
  let more = false;
  for (let n = Math.min(total, before - 1); n >= 1; n--) {
    const e = game.log[total - n];
    if (filter && !journalParticipants(e, game.players).includes(filter))
      continue;
    if (entries.length === 60) {
      more = true;
      break;
    }
    entries.push(e);
    indices.push(n);
  }
  return { entries, indices, first: indices[0] || 0, more };
}
export function legacyFlow(e, i, players) {
  const title = board[i].name,
    txt = e.text;
  if (!txt.includes(title)) return null;
  let m = txt.match(
    /^Оплачено · (.+?) → (.+?) · ([\d\s]+) ₽ · Аренда · (.+)\.$/u,
  );
  if (m && m[4] === title)
    return {
      kind: "rent",
      from: nameId(m[1], players),
      to: nameId(m[2], players),
      amount: num(m[3]),
    };
  m = txt.match(/^(.+) покупает «(.+)» за ([\d\s]+) ₽\.$/u);
  if (m && m[2] === title)
    return {
      kind: "purchase",
      from: nameId(m[1], players),
      to: null,
      amount: num(m[3]),
    };
  m = txt.match(
    /^(.+?) (строит дом|строит отель|продаёт дом|продаёт отель, остаются четыре дома|закладывает владение|выкупает владение) · (.+) · ([+−])([\d\s]+) ₽\.$/u,
  );
  if (!m || m[3] !== title) return null;
  const kind = m[2].startsWith("строит")
      ? "build"
      : m[2].startsWith("продаёт")
        ? "sale"
        : m[2].startsWith("закладывает")
          ? "mortgage"
          : "redeem",
    p = nameId(m[1], players);
  return {
    kind,
    from: m[4] === "−" ? p : null,
    to: m[4] === "+" ? p : null,
    amount: num(m[5]),
  };
}
export function oldDeal(e, g) {
  if (!e.text.startsWith("Обмен заключён. ")) return null;
  const mentions = e.mentions || [],
    prefix = "Обмен заключён. ",
    cut = e.text.indexOf(" передаёт ", prefix.length);
  if (cut === -1) return null;
  const left = e.text.slice(prefix.length, cut),
    rest = e.text.slice(cut + 10, -1);
  const right =
    mentions[1]?.name ||
    g.players.find((p) => rest.includes(", " + p.name + " — "))?.name;
  if (!right) return null;
  const split = rest.indexOf(", " + right + " — ");
  if (split < 0) return null;
  const side = (text) => {
    const tiles = [],
      chunks = text.split(", ");
    let cash = 0;
    for (const part of chunks) {
      if (propertyIds.has(part)) tiles.push(propertyIds.get(part));
      else if (/^[\d\s]+ ₽$/u.test(part)) cash = num(part.slice(0, -2));
      else return null;
    }
    return { tiles, cash };
  };
  const give = side(rest.slice(0, split)),
    take = side(rest.slice(split + right.length + 5));
  return give && take
    ? {
        from: mentions[0]?.id || nameId(left, g.players),
        to: mentions[1]?.id || nameId(right, g.players),
        give,
        take,
      }
    : null;
}
export function estateEvents(g, i) {
  const rows = [];
  for (const e of g.log) {
    if (e.flow?.pending) continue;
    const f = e.flow;
    let record = null;
    const deal = e.deal || (e.icon === "exchange" ? oldDeal(e, g) : null);
    if (deal) {
      const give = deal.give.tiles.includes(i),
        take = deal.take.tiles.includes(i);
      if (!give && !take) continue;
      const received = give ? deal.to : deal.from,
        previous = give ? deal.from : deal.to;
      const sole = deal.give.tiles.length + deal.take.tiles.length === 1;
      const cash = sole
        ? Math.max(
            0,
            give
              ? deal.take.cash - deal.give.cash
              : deal.give.cash - deal.take.cash,
          )
        : 0;
      record = {
        kind: "exchange",
        from: previous,
        to: received,
        amount: cash,
        bundle: !sole,
      };
    } else if (e.streetUpgrade?.tile === i) {
      const u = e.streetUpgrade;
      record = { kind: u.won ? "upgradeWin" : "upgradeLoss", from: u.actor,
        to: u.won ? u.actor : null, level: u.level, amount: 0 };
    } else if (e.expiredEstate?.tile === i) {
      record = {
        kind: "expiry",
        from: e.expiredEstate.from,
        to: null,
        amount: 0,
      };
    } else if (f) {
      const [reason, title] = String(f.reason || "").split(" · ");
      const estate =
        f.estate ||
        (title === board[i].name && kinds[reason]
          ? { tile: i, kind: kinds[reason] }
          : null);
      if (estate?.tile !== i) continue;
      record = {
        kind: estate.kind,
        partial: !!estate.partial,
        from: f.from ?? nameId(f.payer, g.players),
        to: f.to ?? nameId(f.payee, g.players),
        amount: f.amount,
      };
    } else record = legacyFlow(e, i, g.players);
    if (record) rows.push({ ...record, time: e.time, round: e.round });
  }
  return rows;
}
export function ownerFigures(rows, owner) {
  let purchase = 0,
    building = 0,
    income = 0;
  const payers = new Map();
  for (const r of rows) {
    if (r.from === owner) {
      if (r.kind === "purchase" || r.kind === "auction") purchase += r.amount;
      if (r.kind === "build") building += r.amount;
    }
    if (r.to !== owner) continue;
    if (r.kind === "exchange") purchase += r.amount;
    if (r.kind === "rent") {
      income += r.amount;
      const item = payers.get(r.from) || { count: 0, total: 0 };
      item.count++;
      item.total += r.amount;
      payers.set(r.from, item);
    }
  }
  return {
    purchase,
    building,
    income,
    payers: [...payers].sort((a, b) => b[1].total - a[1].total),
  };
}
