import { estateText } from "./estate-names.mjs";
import { playerLabel } from "./player-identity.mjs";
import { money, visitDiscounts } from "./game.mjs";

const rub = (n) => money(n) + " ₽";
const signed = (n) => (n > 0 ? "+" : "−") + rub(Math.abs(n));

export function cashLines(flow, esc, players = []) {
  const party = (id, label) =>
    playerLabel(
      id === null
        ? null
        : players.find((p) => (id ? p.id === id : p.name === label)),
      label,
    );
  return (
    '<span class="transfer-line"><span class="transfer-parties"><span class="transfer-party">' +
    party(flow.from, flow.payer) +
    '</span> <span class="transfer-arrow" aria-label="переводит">→</span> <span class="transfer-party">' +
    party(flow.to, flow.payee) +
    '</span></span> <b class="transfer-sum">' +
    rub(flow.amount) +
    "</b></span>"
  );
}
export function receiptBody(flow, players, status, esc) {
  const ref = flow.seq
    ? "№ " + String(flow.seq).padStart(4, "0")
    : flow.id
      ? "№ " + String(flow.id).slice(-5).toUpperCase()
      : "";
  return (
    '<div class="slip-head"><small>' +
    status +
    "</small><small>" +
    esc(ref) +
    "</small></div><strong>" +
    estateText(flow.reason, esc) +
    "</strong>" +
    (flow.discount
      ? '<small class="rent-discount">' + rub(flow.discount.base) + " · " +
        flow.discount.kinds.map((kind) =>
          ({ puddle: "лужа", pile: "кучка", slippers: "тапочки гостя" })[kind] + " −" + visitDiscounts[kind] + "%"
        ).join(" · ") + "</small>"
      : "") +
    cashLines(flow, esc, players)
  );
}
export function signedText(text, esc) {
  return esc(text).replace(
    /([+−])(\d[\d\s]* ₽)/g,
    (_, s, n) =>
      '<b class="' +
      (s === "+" ? "cash-plus" : "cash-minus") +
      '">' +
      s +
      n +
      "</b>",
  );
}
export function createMoneyFeedback(container, sound, esc) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let session,
    cursor = 0,
    frame = 0;
  let pendingId = "",
    pendingNode = null,
    waiting = [];
  const highlights = new Map(),
    receipts = new Set();
  function clearReceipts() {
    pendingNode?.remove();
    pendingNode = null;
    pendingId = "";
    waiting = [];
    for (const receipt of receipts) {
      clearTimeout(receipt.timer);
      receipt.node.remove();
    }
    receipts.clear();
    container.hidePopover?.();
  }
  function display() {
    if (container.childElementCount) {
      if (container.showPopover && !container.matches(":popover-open"))
        container.showPopover();
    } else container.hidePopover?.();
  }
  function ticket(event, players, pending) {
    const node = document.createElement("div");
    node.className = "cash-receipt" + (pending ? " invoice-ticket" : "");
    const name = (id) => players.find((p) => p.id === id)?.name || "Банк";
    node.innerHTML = receiptBody(
      {
        ...event,
        payer: event.payer || name(event.from),
        payee: event.payee || name(event.to),
      },
      players,
      pending ? "Выставлен счёт" : "Оплачено",
      esc,
    );
    return node;
  }
  function pump() {
    while (receipts.size < 2 && waiting.length) {
      const { event, players, you } = waiting.shift(),
        node = ticket(event, players, false);
      container.append(node);
      const item = { node };
      receipts.add(item);
      sound(
        event.from === you ? "debit" : event.to === you ? "credit" : "transfer",
      );
      item.timer = setTimeout(() => {
        node.remove();
        receipts.delete(item);
        pump();
      }, 3500);
    }
    display();
  }
  function syncInvoice(g, you) {
    const d = g.debt;
    if ((d?.id || "") === pendingId) return;
    pendingNode?.remove();
    pendingNode = null;
    pendingId = d?.id || "";
    if (d) {
      if (d.debtor !== you) {
        pendingNode = ticket(
          {
            id: d.id,
            amount: d.amount,
            reason: d.reason,
            discount: d.discount,
            from: d.debtor,
            to: d.creditor,
          },
          g.players,
          true,
        );
        container.prepend(pendingNode);
      }
      if (g.rolls?.at(-1)?.messBill !== d.id) sound("invoice");
    }
    display();
  }
  function paint() {
    frame = 0;
    const now = performance.now();
    let animating = false;
    for (const [id, h] of highlights) {
      const rows = document.querySelectorAll(
        '#roster [data-player="' + id + '"],[data-wallet-for="' + id + '"]',
      );
      if (now >= h.end) {
        highlights.delete(id);
        for (const row of rows) {
          delete row.dataset.cash;
          row.querySelector(".cash-delta")?.remove();
          for (const amount of row.querySelectorAll(".balance-value"))
            amount.textContent = money(h.to);
        }
        continue;
      }
      const t = reduced.matches ? 1 : Math.min(1, (now - h.start) / 1050);
      h.display = Math.round(h.from + (h.to - h.from) * (1 - (1 - t) ** 3));
      for (const row of rows) {
        row.dataset.cash = h.delta < 0 ? "out" : "in";
        for (const amount of row.querySelectorAll(".balance-value"))
          amount.textContent = money(h.display);
        let chip = row.querySelector(".cash-delta");
        if (chip && chip.dataset.started !== String(h.start)) {
          chip.remove();
          chip = null;
        }
        if (!chip) {
          chip = document.createElement("span");
          chip.className = "cash-delta";
          chip.dataset.started = String(h.start);
          chip.style.setProperty(
            "--cash-age",
            Math.min(0, h.start - now) + "ms",
          );
          row.querySelector("[data-cash-notice], .balance").append(chip);
        }
        if (chip.dataset.label !== h.label) {
          chip.dataset.label = h.label;
          chip.innerHTML = h.label
            .split(" / ")
            .map(
              (s) =>
                '<b class="' +
                (s.startsWith("+") ? "cash-plus" : "cash-minus") +
                '">' +
                s +
                "</b>",
            )
            .join(" ");
        }
      }
      if (t < 1) animating = true;
    }
    if (animating) frame = requestAnimationFrame(paint);
  }
  let cleanup;
  function scheduleCleanup() {
    clearTimeout(cleanup);
    if (highlights.size)
      cleanup = setTimeout(
        () => {
          cancelAnimationFrame(frame);
          paint();
          scheduleCleanup();
        },
        Math.max(
          1,
          Math.min(...[...highlights.values()].map((h) => h.end)) -
            performance.now() +
            1,
        ),
      );
  }
  function show(g, key, you, ready) {
    const events = g.transactions || [],
      head = events.at(-1)?.seq || 0;
    if (session !== key || head < cursor) {
      session = key;
      cursor = head;
      clearReceipts();
      highlights.clear();
      clearTimeout(cleanup);
      cancelAnimationFrame(frame);
      if (ready && !document.hidden) syncInvoice(g, you);
      return;
    }
    if (!ready || document.hidden) return;
    syncInvoice(g, you);
    const fresh = events.filter((e) => e.seq > cursor);
    cursor = head;
    if (fresh.length) {
      const deltas = new Map();
      for (const e of fresh) {
        for (const [id, delta] of [
          [e.from, -e.amount],
          [e.to, e.amount],
        ]) {
          if (id) {
            if (!deltas.has(id)) deltas.set(id, []);
            deltas.get(id).push(delta);
          }
        }
      }
      const now = performance.now();
      for (const [id, values] of deltas) {
        const p = g.players.find((q) => q.id === id);
        if (!p) continue;
        const total = values.reduce((a, b) => a + b, 0),
          last = values.at(-1);
        const plus = values.filter((x) => x > 0).reduce((a, b) => a + b, 0),
          minus = total - plus;
        highlights.set(id, {
          from: highlights.get(id)?.display ?? p.balance - total,
          to: p.balance,
          delta: total || last,
          label: [plus, minus].filter(Boolean).map(signed).join(" / "),
          display: p.balance - total,
          start: now,
          end: now + 2900,
        });
      }
      waiting.push(
        ...fresh.map((event) => ({ event, players: g.players, you })),
      );
      pump();
    }
    cancelAnimationFrame(frame);
    clearTimeout(cleanup);
    paint();
    scheduleCleanup();
  }
  return show;
}
