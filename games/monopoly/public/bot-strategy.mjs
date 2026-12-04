import {
  auctionStep, bailCost, board, buildCost, estateActions, fullSet, mortgageTurns,
  money, mortgageValue, redemptionValue, rent, streetRent, tradable, visitRent,
} from "./game.mjs";
import { tableForecast } from "./forecast.mjs";

const groups = new Map();
function group(i) {
  const color = board[i].group;
  if (!groups.has(color))
    groups.set(color, board.flatMap((t, j) => t.group === color ? [j] : []));
  return groups.get(color);
}

export function clearLeader(g) {
  const alive = g.players.filter((q) => !q.out);
  if (alive.length < 3) return null;
  const forecast = tableForecast(g);
  const [first, second] = alive.sort((a, b) => forecast[b.id].chance - forecast[a.id].chance);
  const lead = forecast[first.id].chance, next = forecast[second.id].chance;
  return lead >= next * 1.4 && lead - next >= 12 ? first.id : null;
}

function reserve(g, p) {
  let expected = 0, peak = 0;
  for (let sum = 2; sum <= 12; sum++) {
    const i = (p.position + sum) % board.length;
    const due = board[i].kind === "tax" ? 200 : board[i].kind === "luxury" ? 100 :
      g.owned[i] && g.owned[i] !== p.id ? visitRent(g, i, sum, p.id).amount : 0;
    expected += due * (6 - Math.abs(7 - sum)) / 36;
    peak = Math.max(peak, due);
  }
  return Math.round(Math.min(950, 90 + 1.5 * expected + peak * 0.2));
}

function priorityMortgage(g, p, i) {
  return mortgageTurns(g, i) <= 3 || fullSet(g, i, p.id);
}

function spendingCash(g, p, cushion = reserve(g, p)) {
  let reserved = cushion;
  for (const key of Object.keys(g.mortgaged || {})) {
    const i = Number(key);
    if (g.mortgaged[i] && g.owned[i] === p.id && priorityMortgage(g, p, i))
      reserved += redemptionValue(i);
  }
  return Math.max(0, p.balance - reserved);
}

// Extra value beyond individual deed prices, including the right to build.
function groupBonus(g, tiles, n) {
  if (n < 2) return 0;
  const type = board[tiles[0]].kind;
  if (type === "station") return 35 * n * (n - 1);
  if (type === "utility") return 75;
  const face = tiles.reduce((v, i) => v + board[i].price, 0);
  if (n < tiles.length) return face * 0.18;
  const rents = tiles.reduce((v, i) => v + board[i].rent, 0);
  return (face * 0.75 + rents * 5) * (tiles.some((i) => g.mortgaged?.[i]) ? 0.7 : 1);
}

function ownedCount(g, tiles, id) {
  return tiles.filter((i) => g.owned[i] === id).length;
}

function buyValue(g, p, i, leader) {
  const tiles = group(i), n = ownedCount(g, tiles, p.id);
  const face = board[i].price;
  let value = face + groupBonus(g, tiles, n + 1) - groupBonus(g, tiles, n);
  if (board[i].kind === "street" && tiles.some((j) => {
    const rival = g.owned[j];
    return rival && rival !== p.id && ownedCount(g, tiles, rival) === tiles.length - 1;
  })) {
    const blocksLeader = leader && leader !== p.id && ownedCount(g, tiles, leader) === tiles.length - 1;
    value += face * (blocksLeader ? 0.9 : 0.4);
  }
  return value;
}

export function botBidLimit(g, p, i, leader) {
  return Math.min(spendingCash(g, p), buyValue(g, p, i, leader));
}

export function botBid(g, bidder) {
  const a = g.auction;
  const limit = Math.floor(botBidLimit(g, bidder, a.tile, clearLeader(g)) / auctionStep) * auctionStep;
  if (a.price + auctionStep > limit) return null;
  const step = Math.max(auctionStep, Math.floor(board[a.tile].price / 8 / auctionStep) * auctionStep);
  return Math.min(limit, a.price ? a.price + step :
    Math.max(auctionStep, Math.floor(board[a.tile].price / 2 / auctionStep) * auctionStep));
}

// Count the entire package before pricing a group. Two deeds in one offer
// can complete a monopoly even when neither deed would do so on its own.
function exchangeValue(g, id, incoming, outgoing) {
  const changes = new Map();
  let value = 0, gained = 0, lost = 0;
  for (const [side, sign] of [[incoming, 1], [outgoing, -1]]) {
    for (const i of side) {
      const tiles = group(i);
      value += sign * board[i].price;
      changes.set(tiles, (changes.get(tiles) || 0) + sign);
    }
  }
  for (const [tiles, delta] of changes) {
    const n = ownedCount(g, tiles, id);
    const bonus = groupBonus(g, tiles, n + delta) - groupBonus(g, tiles, n);
    value += bonus;
    if (board[tiles[0]].kind === "street" && delta) {
      if (n + delta === tiles.length) gained += bonus;
      if (n === tiles.length) lost -= bonus;
    }
  }
  return { value, gained, lost };
}

function strategicValue(me, peer, myId, peerId, leader) {
  // Both challengers benefit when a second income-producing group opens
  // behind a runaway leader. Giving that same group to the leader costs more.
  const ally = leader && myId !== leader && peerId !== leader;
  const threat = peerId === leader ? 0.9 : ally ? 0.12 : 0.45;
  return me.value - threat * peer.gained;
}

export function botTradeReply(g, offer, p, sender) {
  const mine = exchangeValue(g, p.id, offer.give.tiles, offer.take.tiles);
  const theirs = exchangeValue(g, sender.id, offer.take.tiles, offer.give.tiles);
  const buyingPledge = offer.pledge && offer.give.tiles.includes(offer.pledge.tile);
  const cash = offer.give.cash - offer.take.cash - (buyingPledge ? offer.pledge.fee : 0);
  const leader = clearLeader(g);
  const margin = cash + (buyingPledge ? 0 : offer.pledge?.fee || 0) + strategicValue(mine, theirs, p.id, sender.id, leader);
  const shortage = cash < 0 ? Math.max(0, -cash - spendingCash(g, p)) : 0;
  if (margin >= 0 && !shortage) return "";
  const extra = Math.ceil(Math.max(-margin, Math.min(shortage, -cash)) / 5) * 5;
  let reason = "Получаемые владения и доплата стоят для меня меньше, чем я отдаю.";
  if (shortage) reason = "После доплаты не хватит запаса на аренду.";
  if (theirs.gained) reason = sender.id === leader
    ? "У лидера появится монополия в этой группе." : "У партнёра соберётся монополия.";
  if (mine.lost) reason = "За потерю своей монополии нужна компенсация.";
  return reason + " Разница в цене — " + money(extra) + " ₽ в мою пользу.";
}

export function botOffer(g, p) {
  const offers = g.trades || [];
  if (offers.some((t) => t.from === p.id &&
    (t.status === "pending" || t.round >= g.round - 1))) return null;
  const mine = board.flatMap((t, i) => g.owned[i] === p.id && tradable(g, i) ? [i] : []);
  const leader = clearLeader(g);
  const myBudget = spendingCash(g, p);
  let best = null, bestScore = 0;
  for (const peer of g.players) {
    if (peer.out || p === peer || offers.some((t) => t.status === "pending" && t.to === peer.id)) continue;
    const ally = leader && p.id !== leader && peer.id !== leader;
    const peerBudget = spendingCash(g, peer);
    const neededByPeer = mine.filter((i) => ownedCount(g, group(i), peer.id) > 0);
    for (const [i, tile] of board.entries()) {
      if (!tile.price || g.owned[i] !== peer.id || !tradable(g, i)) continue;
      if (!ownedCount(g, group(i), p.id) && !neededByPeer.length) continue;
      if (offers.some((t) => t.from === p.id && t.to === peer.id &&
        t.round >= g.round - 5 && t.take.tiles.includes(i))) continue;
      for (const outgoing of [[], ...neededByPeer.map((j) => [j])]) {
        const a = exchangeValue(g, p.id, [i], outgoing);
        const b = exchangeValue(g, peer.id, outgoing, [i]);
        const av = strategicValue(a, b, p.id, peer.id, leader);
        const bv = strategicValue(b, a, peer.id, p.id, leader);
        // Share the surplus; a positive payment is cash paid by the proposer.
        const cash = Math.max(-peerBudget, Math.min(myBudget, Math.round((av - bv) / 10) * 5));
        if ((!outgoing.length && cash <= 0) || av - cash < 5 || bv + cash < 0) continue;
        const score = av - cash + (ally ? 0.55 * b.gained : 0);
        if (score <= bestScore) continue;
        bestScore = score;
        best = { to: peer.id, give: { tiles: outgoing, cash: Math.max(0, cash) },
          take: { tiles: [i], cash: Math.max(0, -cash) } };
      }
    }
  }
  return best;
}

export function botInvestment(g, p) {
  let best = null, bestScore = 0;
  const cushion = reserve(g, p), budget = spendingCash(g, p, cushion);
  const due = (g.cleaningBills || []).filter((bill) => bill.debtor === p.id && bill.left <= 1)
    .reduce((total, bill) => total + bill.amount, p.jail ? bailCost : 0);
  for (const key of Object.keys(g.owned)) {
    const i = Number(key);
    if (g.owned[i] !== p.id) continue;
    const actions = estateActions(g, p, i), level = g.levels[i] || 0;
    let op, score;
    if (actions.includes("redeem")) {
      const left = mortgageTurns(g, i), cost = redemptionValue(i);
      const floor = left <= 1 ? 0 : priorityMortgage(g, p, i) ? cushion / 2 : cushion;
      if (p.balance - cost < due + floor) continue;
      op = "redeem";
      const active = { ...g, mortgaged: { ...g.mortgaged, [i]: false } };
      score = (board[i].price / Math.max(1, left) + 2 * rent(active, i)) / cost +
        (fullSet(g, i, p.id) ? 2 : 0);
    } else if (actions.includes("build") && buildCost(i) <= budget - due) {
      op = "build";
      score = (streetRent(i, level + 1, true) - rent(g, i)) / buildCost(i);
    }
    if (op && score > bestScore) {
      best = { op, index: i };
      bestScore = score;
    }
  }
  return best;
}

export function botLiquidation(g, p) {
  let best, lowest = Infinity;
  for (const key of Object.keys(g.owned)) {
    const i = Number(key);
    if (g.owned[i] !== p.id) continue;
    const options = estateActions(g, p, i);
    const sell = options.includes("sellBuilding");
    if (!sell && !options.includes("mortgage")) continue;
    const proceeds = sell ? buildCost(i) / 2 : mortgageValue(i);
    const risk = sell ? rent(g, i) - streetRent(i, g.levels[i] - 1, true)
      : rent(g, i) + (fullSet(g, i, p.id) ? buildCost(i) / 2 : 0);
    const score = (risk + 1) / proceeds;
    if (score < lowest) {
      best = { op: sell ? "sellBuilding" : "mortgage", index: i };
      lowest = score;
    }
  }
  return best;
}

export function botCanAffordBail(g, p, cost) {
  const cushion = reserve(g, p);
  return p.balance - cost >= cushion && cushion < 350;
}
