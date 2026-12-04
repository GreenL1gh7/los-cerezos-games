import { board, money, buildCost, streetRent, upgradeWinChance, upgradeSpinMs, upgradeShowMs,
  latestSlotBet, canUseUpgrader, cashBetLimit, canImproveStreet, activeTrade } from "./game.mjs";
import { escapeHtml, playerLabel } from "./player-identity.mjs";
import { icon } from "./icons.mjs";

const house = '<img src="/monopoly/miniatures/house.webp" alt="">';
const hotel = '<img src="/monopoly/miniatures/hotel.webp" alt="">';
const seven = '<b class="slot-seven">7</b>';
const deed = icon("deed", 31);
const chance = Math.round(upgradeWinChance * 100) + "%";
const rub = n => money(n) + " ₽";
const cashVerdict = e => e.won ? "Выплата " + rub(e.amount * 2) + " · прибыль +" + rub(e.amount) : "Проигрыш · −" + rub(e.amount);
const levelName = n => ["Без построек", "1 дом", "2 дома", "3 дома", "4 дома", "Отель"][n];
const reelWindow = '<div class="slot-reels" aria-hidden="true"><i></i><i></i><i></i></div>';

export function liveStreetUpgrade(g, now) {
  const last = latestSlotBet(g);
  if (!Number.isFinite(last?.startsAt) || last.startsAt + upgradeShowMs <= now) return null;
  if (last.startsAt <= now) return last;
  for (const entry of g.log) {
    const u = entry.cashBet || entry.streetUpgrade;
    if (u?.startsAt <= now) return now < u.startsAt + upgradeShowMs ? u : null;
  }
  return null;
}

export function mountStreetUpgrader(root, { state, action, sound }) {
  root.innerHTML =
    '<details class="street-slot"><summary><span class="slot-mark" aria-hidden="true">777</span>' +
    '<strong>Апгрейдер</strong>' + icon("chevron", 17) + '</summary>' +
    '<div class="slot-body">' + reelWindow +
    '<div class="slot-modes" role="group" aria-label="Что поставить"><button type="button" data-mode="street" aria-pressed="true">Улица</button>' +
    '<button type="button" data-mode="cash" aria-pressed="false">Деньги</button></div>' +
    '<label class="slot-label">Улица для ставки<select></select></label>' +
    '<div class="slot-cash" hidden><label class="slot-label">Сумма ставки, ₽<input type="number" inputmode="numeric" min="1" step="1" value="50"></label>' +
    '<div class="slot-chips" role="group" aria-label="Быстрый выбор суммы">' +
    [10, 50, 100].map(n => '<button type="button" data-amount="' + n + '">' + rub(n) + '</button>').join("") + '</div></div>' +
    '<p class="slot-terms" aria-live="polite"></p><div class="slot-controls"></div>' +
    '<div class="slot-result" role="status" aria-live="polite"></div></div></details>';
  const panel = root.querySelector("details"), select = root.querySelector("select"),
    modes = root.querySelector(".slot-modes"), cashFields = root.querySelector(".slot-cash"), input = cashFields.querySelector("input"),
    terms = root.querySelector(".slot-terms"), controls = root.querySelector(".slot-controls"),
    result = root.querySelector(".slot-result"), reels = [...root.querySelectorAll(".slot-reels i")];
  const broadcast = document.createElement("section");
  broadcast.className = "slot-broadcast";
  broadcast.setAttribute("popover", "manual");
  broadcast.setAttribute("role", "status");
  broadcast.setAttribute("aria-live", "polite");
  broadcast.hidden = true;
  broadcast.innerHTML = '<div class="slot-broadcast-who"></div><strong class="slot-broadcast-street"></strong>' +
    reelWindow + '<div class="slot-verdict"></div>';
  document.body.append(broadcast);
  const sharedReels = [...broadcast.querySelectorAll(".slot-reels i")];
  let session, choicesKey = "", mode = "street", confirmed, openingClick, shownKey, busy = false, spinning = false, stopTimer;
  const choice = () => select.value === "" ? -1 : Number(select.value);
  const quote = (g, i) => ({ index: i, expectedLevel: g.levels[i] || 0, turn: g.turnSerial || 0, roll: g.lastRoll || null });
  function showReels(targets, symbols, elapsed = null) {
    targets.forEach((reel, i) => {
      reel.replaceChildren();
      const strip = document.createElement("span");
      const travel = elapsed === null ? [] : [house, seven, deed, hotel, seven, house, deed, hotel, seven, house, seven, hotel].slice(i);
      for (const symbol of [...travel, symbols[i]]) {
        const cell = document.createElement("span");
        cell.innerHTML = symbol;
        strip.append(cell);
      }
      reel.append(strip);
      strip.style.transform = "translateY(calc(-100% + var(--reel-size)))";
      if (elapsed !== null) {
        const animation = strip.animate([{ transform: "translateY(0)" }, { transform: strip.style.transform }],
          { duration: upgradeSpinMs - (2 - i) * 260, easing: "cubic-bezier(.22,.4,.25,1)" });
        animation.currentTime = elapsed;
      }
    });
  }
  function displayResult(g, event) {
    if (!event) { result.replaceChildren(); return; }
    const player = g.players.find(p => p.id === event.actor);
    if (event.kind === "cash") {
      result.innerHTML = '<strong>' + cashVerdict(event) + '</strong>' + playerLabel(player) + ' · ставка ' + rub(event.amount);
      return;
    }
    result.innerHTML = '<strong>' + (event.won ? 'Выигрыш!' : 'Улица у банка') + '</strong> ' +
      playerLabel(player) + ' · ' + escapeHtml(board[event.tile].name) + ' · ' +
      (event.won ? levelName(event.level + 1) : 'клетка свободна');
  }
  function sync() {
    const { g, you, table, ready, lab, now, showLive } = state(), me = g.players.find(p => p.id === you);
    if (table !== session) {
      session = table;
      choicesKey = "";
      confirmed = null;
      mode = "street";
      input.value = "50";
      busy = false;
      shownKey = null;
      panel.open = lab === "upgrader";
    }
    root.hidden = !me || g.phase === "lobby";
    syncShow(g, !!me && showLive && !document.hidden, now);
    const choices = ready ? board.flatMap((_, i) => canImproveStreet(g, me, i) ? [i] : []) : [];
    const key = JSON.stringify(choices);
    if (key !== choicesKey) {
      const previous = choice();
      choicesKey = key;
      select.replaceChildren(...choices.map(i => new Option(board[i].name, String(i))));
      if (choices.includes(previous)) select.value = String(previous);
    }
    const i = choice(), level = g.levels[i] || 0;
    const cash = mode === "cash", limit = cashBetLimit(me), amount = input.valueAsNumber;
    const allowed = ready && canUseUpgrader(g, me);
    const validAmount = Number.isSafeInteger(amount) && amount >= 1 && amount <= limit;
    const canBet = allowed && (cash ? validAmount : i >= 0);
    if (confirmed && (!canBet || confirmed.turn !== (g.turnSerial || 0) || confirmed.roll !== (g.lastRoll || null) ||
      (cash ? confirmed.amount !== amount || confirmed.previousBet !== (g.lastCashBet?.id || null) :
        confirmed.index !== i || confirmed.expectedLevel !== level))) confirmed = null;
    const waitingForReels = spinning || latestSlotBet(g)?.startsAt > now;
    const locked = busy || waitingForReels || !!confirmed;
    for (const button of modes.children) {
      button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
      button.disabled = locked;
    }
    select.closest("label").hidden = cash || !choices.length;
    select.disabled = locked;
    cashFields.hidden = !cash;
    input.max = String(limit);
    input.disabled = locked || !allowed || !limit;
    for (const b of cashFields.querySelectorAll("[data-amount]")) b.disabled = input.disabled || Number(b.dataset.amount) > limit;
    if (!allowed) {
      terms.textContent = g.phase === "won" ? "Партия завершена." : activeTrade(g) ? "Стол на паузе до ответа на обмен." :
        me?.out ? "Вы завершили партию." : g.players[g.turn] !== me ? "Ставка доступна перед вашим броском." :
        me?.jail ? "Апгрейдер откроется после выхода из тюрьмы." : "Ставку можно сделать до броска.";
    } else if (cash) {
      terms.textContent = !limit ? "Для ставки нужен хотя бы 1 ₽." : !validAmount ? "Введите целую сумму от 1 до " + rub(limit) + "." :
        (confirmed ? "Подтвердить ставку " + rub(amount) + "? " : "") + "Шанс " + chance + ". Выплата " + rub(amount * 2) +
        " с учётом ставки. При проигрыше вы потеряете " + rub(amount) + ".";
    } else if (i < 0) {
      terms.textContent = "Для ставки улицей нужна полная монополия без залогов и со свободным улучшением на этот ход.";
    } else if (confirmed) {
      terms.textContent = "Поставить «" + board[i].name + "»? При проигрыше банк заберёт улицу" +
        (level ? " со всеми постройками" : "") + ". Под риском " + money(board[i].price + level * buildCost(i)) +
        " ₽. Любой исход использует улучшение этой монополии на ход.";
    } else {
      terms.textContent = levelName(level) + " → " + levelName(level + 1) + " · аренда " +
        money(streetRent(i, level, true)) + " → " + money(streetRent(i, level + 1, true)) +
        " ₽. Шанс " + chance + ". При проигрыше улица уходит банку.";
    }
    const buttons = !allowed || (!cash && i < 0) ? "" : confirmed ?
      '<button type="button" data-slot="cancel">Отмена</button><button type="button" data-slot="spin">Крутить · ' + chance + '</button>' :
      '<button type="button" data-slot="stake">' + (cash ? "Поставить деньги" : "Поставить улицу") + '</button>';
    if (controls.dataset.view !== buttons) { controls.innerHTML = buttons; controls.dataset.view = buttons; }
    for (const b of controls.children) b.disabled = busy || waitingForReels || !canBet;
  }
  function syncShow(g, visible, now) {
    clearTimeout(stopTimer);
    const event = visible ? liveStreetUpgrade(g, now) : null;
    const last = latestSlotBet(g);
    const elapsed = event ? now - event.startsAt : 0;
    spinning = !!event && elapsed < upgradeSpinMs;
    const phase = spinning ? "spin" : event ? "result" : "idle";
    const key = phase + "/" + (event?.id || last?.id || "");
    const nextAt = event ? event.startsAt + (spinning ? upgradeSpinMs : upgradeShowMs) : last?.startsAt;
    if (visible && nextAt > now) stopTimer = setTimeout(sync, nextAt - now + 1);
    if (shownKey === key) return;
    const wasSpinning = event && shownKey === "spin/" + event.id;
    shownKey = key;
    if (!event) {
      broadcast.hidePopover?.();
      broadcast.hidden = true;
      showReels(reels, last ? outcome(last) : [house, seven, hotel]);
      displayResult(g, last);
      return;
    }
    const actor = g.players.find(p => p.id === event.actor);
    const cash = event.kind === "cash";
    broadcast.querySelector(".slot-broadcast-who").innerHTML = playerLabel(actor) + (cash ? " ставит деньги" : " ставит улицу");
    broadcast.querySelector(".slot-broadcast-street").textContent = cash ? rub(event.amount) : board[event.tile].name;
    broadcast.dataset.phase = phase;
    broadcast.dataset.outcome = spinning ? "" : event.won ? "win" : "loss";
    broadcast.dataset.spin = event.id;
    broadcast.hidden = false;
    if (broadcast.showPopover && !broadcast.matches(":popover-open")) broadcast.showPopover();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const symbols = spinning && reduced ? [house, seven, hotel] : outcome(event);
    const offset = spinning && !reduced ? elapsed : null;
    showReels(sharedReels, symbols, offset);
    showReels(reels, symbols, offset);
    const message = spinning ? "Крутим · шанс " + chance : cash ? cashVerdict(event) :
      event.won ? "Выигрыш! " + levelName(event.level + 1) : "Проигрыш · улица уходит банку";
    broadcast.querySelector(".slot-verdict").textContent = message;
    if (spinning) {
      result.textContent = "Барабаны вращаются…";
      sound("step");
    } else {
      displayResult(g, event);
      if (wasSpinning) sound(event.won ? "start-land" : "step");
    }
  }
  function outcome(event) {
    if (event.kind === "cash") return event.won ? [seven, seven, seven] : [seven, deed, seven];
    const next = event.level === 4 ? hotel : house;
    return event.won ? [next, next, next] : [deed, seven, house];
  }
  select.addEventListener("change", sync);
  modes.addEventListener("click", e => {
    const button = e.target.closest("[data-mode]");
    if (!button || button.disabled) return;
    mode = button.dataset.mode;
    sync();
  });
  cashFields.addEventListener("click", e => {
    const button = e.target.closest("[data-amount]");
    if (!button || button.disabled) return;
    input.value = button.dataset.amount;
    sync();
  });
  input.addEventListener("input", sync);
  controls.addEventListener("click", async e => {
    const button = e.target.closest("[data-slot]");
    if (!button || busy || spinning) return;
    const { g, you, ready } = state(), i = choice();
    const me = g.players.find(p => p.id === you), cash = mode === "cash", amount = input.valueAsNumber;
    if (!ready || (cash ? !canUseUpgrader(g, me) || !Number.isSafeInteger(amount) || amount < 1 || amount > cashBetLimit(me) :
        !canImproveStreet(g, me, i))) { sync(); return; }
    if (button.dataset.slot === "stake") {
      confirmed = cash ? { amount, turn: g.turnSerial || 0, roll: g.lastRoll || null, previousBet: g.lastCashBet?.id || null } : quote(g, i);
      openingClick = e;
      sync();
      controls.querySelector("[data-slot=cancel]")?.focus({ preventScroll: true });
    } else if (button.dataset.slot === "cancel") {
      confirmed = null;
      sync();
      controls.querySelector("[data-slot=stake]")?.focus({ preventScroll: true });
    } else if (confirmed) {
      if (openingClick?.detail && e.detail && e.timeStamp - openingClick.timeStamp < 550 &&
          Math.hypot(e.clientX - openingClick.clientX, e.clientY - openingClick.clientY) < 12) return;
      const bet = confirmed;
      confirmed = null;
      busy = true;
      sync();
      try { await action(cash ? "stakeCash" : "stakeStreet", bet); }
      finally { busy = false; sync(); }
    }
  });
  return sync;
}
