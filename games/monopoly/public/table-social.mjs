import {
  tradeExchange,
  tradeReview,
  updateExchangeTotals,
  wireExchange,
} from "./trade-map.mjs";
import { journalParticipants } from "./estate-history.mjs";
import { estateText } from "./estate-names.mjs";
import { playerLabel, mentionedText } from "./player-identity.mjs";
import { propertyGroups } from "./portfolio.mjs";
import { cashLines, signedText } from "./money-feedback.mjs";
import { board, hues, money, tradeContents, tradable, incomingOffer, activeTrade, canStartTrade } from "./game.mjs";
import { icon } from "./icons.mjs";

const time = (ms) =>
  new Date(ms).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
const $ = (sel) => document.querySelector(sel);
export const holdings = (g, id) =>
  Object.keys(g.owned)
    .filter((i) => g.owned[i] === id)
    .map(Number);
const statusLabels = {
  countered: "Встречное предложение",
  accepted: "Принято",
  declined: "Отклонено",
  withdrawn: "Отозвано",
  expired: "Условия изменились",
};
const logIcons = new Set([
  "dice",
  "bank",
  "flag",
  "coins",
  "clock",
  "house",
  "deed",
  "people",
  "trophy",
  "exchange",
]);
export function logRow(entry, esc, players = []) {
  return (
    '<div class="log-row"><span>' +
    icon(
      entry.icon === "coins"
        ? "deed"
        : logIcons.has(entry.icon)
          ? entry.icon
          : "pin",
      15,
    ) +
    "</span><p>" +
    (entry.flow
      ? (entry.flow.pending
          ? "К оплате"
          : entry.icon === "exchange"
            ? mentionedText(entry, players, estateText)
            : "Оплачено") +
        (entry.icon === "exchange"
          ? ""
          : " · " + estateText(entry.flow.reason, esc)) +
        cashLines(entry.flow, esc, players)
      : mentionedText(entry, players, (s) =>
          estateText(s, (plain) => signedText(plain, esc)),
        )) +
    "</p><time>" +
    time(entry.time) +
    "</time></div>"
  );
}
export function assetPreview(g, p, esc) {
  const groups = propertyGroups(g, p.id);
  if (!groups.length) return '<span class="empty-assets">Нет владений</span>';
  const items = groups.map((group) => {
    const names = group.tiles.map((i) => board[i].name).join(", ");
    const label = (group.monopoly ? "Монополия · " : "") + names;
    return (
      '<i class="mini-deed' +
      (group.monopoly ? " complete" : "") +
      '" style="--color:' +
      group.color +
      '" title="' +
      esc(label) +
      '" aria-label="' +
      esc(label) +
      '">' +
      (group.monopoly ? icon("check", 11) : "") +
      "<b>" +
      group.tiles.length +
      "</b>" +
      "</i>"
    );
  });
  return '<span class="mini-assets">' + items.join("") + "</span>";
}
export function tableSocial({
  state,
  modal,
  openModal,
  closeModal,
  action,
  escape: esc,
  read,
  save,
  invite,
  notice,
}) {
  let draft,
    tradeKey = "",
    chatKey = "",
    historyEntries = new Map(),
    historyLimit = 60,
    historyFilter = "",
    historyMode = "round",
    historyMore = false,
    historyRun = 0,
    historyBusy = false;
  let displayedOffer = "", counterDraft;
  const readerKey = (room) => "chat-read:" + room;
  const seqOf = (g, c, i) =>
    c.seq ?? (g.chatSeq ?? g.chats.length) - g.chats.length + i + 1;
  function unread() {
    const { g, you, room } = state();
    if (!room) return 0;
    const seen = read(readerKey(room)) || 0,
      me = g.players.find((p) => p.id === you);
    return g.chats.filter(
      (c, i) =>
        seqOf(g, c, i) > seen &&
        (c.sender ? c.sender !== you : c.slot !== me?.slot),
    ).length;
  }
  function count(id, n) {
    const b = document.getElementById(id);
    if (b) {
      b.textContent = n > 99 ? "99+" : String(n);
      b.hidden = n === 0;
    }
  }
  function markChatRead() {
    const { g, room } = state();
    if (!room) return;
    const n = g.chatSeq ?? g.chats.length;
    if ((read(readerKey(room)) || 0) < n) save(readerKey(room), n);
    count("chatBadge", 0);
  }
  function refresh() {
    const { g, you } = state();
    const incoming = (g.trades || []).filter(
      (t) => t.status === "pending" && t.to === you,
    );
    count("tradeBadge", incoming.length);
    count("chatBadge", unread());
    const dock = $('[data-social="trades"]');
    if (dock) dock.classList.toggle("has-incoming", incoming.length > 0);
    if (modal() === "trades") paintTrade();
    if (modal() === "chat") paintChat();
    if (modal() === "history") {
      mergeHistory(g.log, g.logCount ?? g.log.length);
      paintHistory();
    }
  }
  function blankDraft(peer) {
    return {
      peer,
      side: "give",
      focus: {},
      give: { cash: "", tiles: [] },
      take: { cash: "", tiles: [] },
    };
  }
  let draftStoreKey = "",
    drafts = {};
  function openDraftStore() {
    const { g, you, room } = state();
    const key =
      "trade-drafts:" + g.host + ":" + (room || "practice") + ":" + you;
    if (key !== draftStoreKey) {
      draftStoreKey = key;
      drafts = read(key) || {};
    }
  }
  function saveDraft() {
    if (!draft?.peer || draft.counterTo) return;
    const value = JSON.stringify(draft);
    if (drafts.peer === draft.peer && drafts[draft.peer] === value) return;
    drafts.peer = draft.peer;
    drafts[draft.peer] = value;
    save(draftStoreKey, drafts);
  }
  function restoreDraft(g, you, peer) {
    const latest = (g.trades || []).find(
      (t) => t.from === you && t.to === peer && !t.pledge,
    );
    if (drafts[peer]) {
      const saved = JSON.parse(drafts[peer]);
      if (
        !latest ||
        latest.status !== "accepted" ||
        latest.id !== saved.offerId
      )
        return saved;
      return blankDraft(peer);
    }
    const fresh = blankDraft(peer);
    if (
      latest &&
      ["pending", "declined", "withdrawn", "expired"].includes(latest.status)
    ) {
      for (const side of ["give", "take"])
        fresh[side] = {
          cash: latest[side].cash ? String(latest[side].cash) : "",
          tiles: [...latest[side].tiles],
        };
      fresh.offerId = latest.id;
    }
    return fresh;
  }
  function trades(peer, tile) {
    const { g, you } = state();
    if (incomingOffer(g, you)) return syncIncoming(true);
    const players = g.players.filter((p) => p.id !== you && !p.out);
    openDraftStore();
    draft = restoreDraft(
      g,
      you,
      peer ||
        (players.some((p) => p.id === drafts.peer) ? drafts.peer : null) ||
        (g.trades || []).find(
          (t) =>
            t.from === you &&
            ["pending", "declined"].includes(t.status) &&
            players.some((p) => p.id === t.to),
        )?.to ||
        players.find((p) => holdings(g, p.id).length)?.id ||
        players[0]?.id,
    );
    if (Number.isInteger(tile) && tradable(g, tile)) {
      const side =
        g.owned[tile] === you
          ? draft.give
          : g.owned[tile] === draft.peer
            ? draft.take
            : null;
      if (side && !side.tiles.includes(tile)) side.tiles.push(tile);
    }
    const blocked = Number.isInteger(tile) && !tradable(g, tile);
    if (Number.isInteger(tile)) {
      draft.side = g.owned[tile] === you ? "give" : "take";
      draft.focus[draft.side] = tile;
    }
    tradeKey = "";
    openModal("trades", "Обмен между игроками", '<div id="tradeBody"></div>');
    paintTrade();
    if (blocked)
      notice(
        g.mortgaged?.[tile]
          ? "Чтобы обменять участок, сначала снимите залог."
          : "Чтобы обменять участок, сначала продайте постройки в его группе.",
      );
  }
  function partnerName(g, id) {
    return playerLabel(g.players.find((p) => p.id === id));
  }
  function pledgeTerms(t) {
    if (!t.pledge) return "";
    const price = t.give.cash || t.take.cash;
    return "<small>Владельцу " + money(price) + " ₽ · Банку " +
      money(t.pledge.fee) + " ₽ · Всего с покупателя " +
      money(price + t.pledge.fee) + " ₽</small>";
  }
  function syncIncoming(force = false) {
    const { g, you } = state(), offer = incomingOffer(g, you);
    const reviewing = ["reviewOffer", "counter"].includes(modal());
    if (!offer) {
      if (reviewing) closeModal();
      displayedOffer = "";
      counterDraft = null;
      return;
    }
    if (displayedOffer === offer.id && !force) return;
    if (counterDraft?.counterTo !== offer.id) counterDraft = null;
    displayedOffer = offer.id;
    openModal("reviewOffer", "Предложение обмена",
      '<div class="review-sender">От ' + partnerName(g, offer.from) + '</div>' +
      tradeReview(g, offer) + (offer.pledge ? '<p class="review-fee">' + pledgeTerms(offer) + '</p>' : "") +
      '<div class="review-actions"><button class="fill-action" data-social="acceptOffer" data-id="' + offer.id +
      '">Принять</button><button class="outline-action" data-social="counter">Изменить условия</button>' +
      '<button class="outline-action" data-social="declineOffer" data-id="' + offer.id + '">Отказаться</button>' +
      '<button type="button" class="outline-action" data-do="inspectOfferBoard">' + icon("grid", 16) + ' Осмотреть поле</button></div>');
    wireExchange($(".offer-review"), g);
  }
  function editCounter() {
    const { g, you } = state(), offer = incomingOffer(g, you);
    if (!offer || offer.id !== displayedOffer) return syncIncoming(true);
    if (!counterDraft) {
      counterDraft = { ...blankDraft(offer.from), counterTo: offer.id,
        give: { cash: offer.take.cash || "", tiles: [...offer.take.tiles] },
        take: { cash: offer.give.cash || "", tiles: [...offer.give.tiles] } };
    }
    draft = counterDraft;
    const intro = '<div class="review-sender">Для ' + partnerName(g, offer.from) + '</div>';
    const buttons = '<div class="review-actions"><button class="fill-action" type="submit">Отправить встречное</button>' +
      '<button type="button" class="outline-action" data-social="reviewOffer">Назад к предложению</button>' +
      '<button type="button" class="outline-action" data-do="inspectOfferBoard">Осмотреть поле</button></div>';
    if (offer.pledge) {
      const buyer = g.players.find(p => p.id === (offer.give.tiles.length ? you : offer.from));
      openModal("counter", "Встречное предложение", intro +
        '<form id="pledgeCounter"><p>' + estateText(board[offer.pledge.tile].name) +
        ' · Выкуп у банка ' + money(offer.pledge.fee) + ' ₽</p><label>Цена владельцу, ₽ ' +
        '<input name="price" type="number" required step="1" min="1" max="' + (buyer.balance - offer.pledge.fee) +
        '" value="' + (counterDraft.price ?? (offer.give.cash || offer.take.cash)) + '"></label>' + buttons + '</form>');
      return;
    }
    openModal("counter", "Встречное предложение", intro + '<form id="tradeForm">' +
      tradeExchange(g, { ...draft, id: "draftExchange", giver: you, taker: draft.peer, edit: true }) +
      '<p class="trade-hint" hidden></p>' + buttons + '</form>');
    wireExchange($("#draftExchange"), g, (side, index) => {
      draft.side = side;
      if (index !== undefined) draft.focus[side] = index;
    });
    updateDraft();
  }
  function paintTrade() {
    const { g, you } = state(),
      body = $("#tradeBody");
    if (!body) return;
    const mine = (g.trades || []).filter((t) => t.to === you || t.from === you);
    const waiting = activeTrade(g);
    const sig = JSON.stringify([
      g.owned,
      g.levels,
      g.mortgaged,
      g.mortgageClock,
      g.players.map((p) => [p.id, p.name, p.token, p.color, p.balance, p.out]),
      mine,
      waiting?.id,
      g.scattered?.id,
      g.phase === "lobby",
      g.phase,
      draft.peer,
    ]);
    if (sig === tradeKey) return;
    tradeKey = sig;
    if (waiting) {
      const sent = waiting.from === you;
      body.innerHTML = '<div class="review-sender">Ответ за игроком ' + partnerName(g, waiting.to) + '</div>' +
        (sent ? tradeReview(g, { ...waiting, give: waiting.take, take: waiting.give }) + pledgeTerms(waiting)
          : '<p>Предложение отправил игрок ' + partnerName(g, waiting.from) + '.</p>') +
        '<p class="muted-note">Партия продолжится после ответа.</p>';
      const review = body.querySelector(".offer-review");
      if (review) wireExchange(review, g);
      return;
    }
    const focus = document.activeElement,
      focusId = body.contains(focus) ? focus.id : "";
    const pending = mine.filter((t) => t.status === "pending" && t.from === you),
      last = mine.find((t) => t.status !== "pending");
    const peers = g.players.filter((p) => p.id !== you && !p.out),
      me = g.players.find((p) => p.id === you);
    if (!peers.some((p) => p.id === draft.peer))
      draft = restoreDraft(g, you, peers[0]?.id);
    if (
      draft.offerId &&
      mine.some((t) => t.id === draft.offerId && t.status === "accepted")
    ) {
      draft = blankDraft(draft.peer);
      saveDraft();
    }
    let html = "";
    if (last)
      html +=
        '<section class="recent-deal"><b>' +
        esc(statusLabels[last.status]) +
        "</b> · " +
        partnerName(g, last.from === you ? last.to : last.from) +
        "<small>" +
        estateText(tradeContents(last.from === you ? last.give : last.take)) +
        " ⇄ " +
        estateText(tradeContents(last.from === you ? last.take : last.give)) +
        "</small>" +
        pledgeTerms(last) + (last.reason ? "<small>" + esc(last.reason) + "</small>" : "") +
        "</section>";
    if (!canStartTrade(g, me) || !peers.length)
      html +=
        '<p class="muted-note">' +
        (g.scattered?.at
          ? "Обмен продолжится, когда фигурки вернутся на места."
          : g.phase === "lobby"
            ? "Обмен откроется после начала партии."
            : g.phase === "auction"
              ? "Новые обмены откроются перед следующим броском."
              : g.phase !== "roll" ? "Предложить обмен можно до броска кубиков."
              : "Обмен доступен игрокам, которые продолжают партию.") +
        "</p>";
    else if (!pending.some((t) => t.from === you)) {
      html +=
        '<form id="tradeForm"><fieldset class="trade-peers"><legend>Партнёр по обмену</legend>' +
        peers
          .map(
            (p) =>
              '<label><input type="radio" name="peer" id="trade-peer-' +
              esc(p.id) +
              '" value="' +
              p.id +
              '" ' +
              (p.id === draft.peer ? "checked" : "") +
              ">" +
              playerLabel(p) +
              "</label>",
          )
          .join("") +
        "</fieldset>" +
        tradeExchange(g, {
          ...draft,
          id: "draftExchange",
          giver: you,
          taker: draft.peer,
          edit: true,
        }) +
        '<p class="trade-hint" hidden></p><button class="modal-primary" type="submit">' +
        icon("exchange", 17) +
        "Предложить обмен</button></form>";
    }
    body.innerHTML = html;
    for (const exchange of body.querySelectorAll(".trade-exchange")) {
      wireExchange(exchange, g, (side, i) => {
        const switched = draft.side !== side;
        draft.side = side;
        if (i !== undefined) draft.focus[side] = i;
        if (switched) saveDraft();
      });
    }
    updateDraft();
    if (focusId)
      document.getElementById(focusId)?.focus({ preventScroll: true });
  }
  function updateDraft() {
    const f = $("#tradeForm");
    if (!f) return;
    const data = new FormData(f);
    for (const side of ["give", "take"])
      draft[side] = {
        cash: String(data.get(side + "Cash") || ""),
        tiles: data.getAll(side + "Tile").map(Number),
      };
    saveDraft();
    updateExchangeTotals(f.querySelector(".trade-exchange"), draft);
    const g = draft.give,
      t = draft.take,
      hasAsset = g.tiles.length || t.tiles.length;
    const valid = !!(
      hasAsset &&
      (g.tiles.length || Number(g.cash) > 0) &&
      (t.tiles.length || Number(t.cash) > 0) &&
      f.checkValidity()
    );
    f.querySelector('[type="submit"]').disabled = !valid;
    const hint = f.querySelector(".trade-hint");
    hint.hidden =
      !!hasAsset || !!f.querySelector("input[type=checkbox]:not(:disabled)");
    if (!hint.hidden)
      hint.textContent =
        "Для сделки нужны владения без залога и без построек в группе.";
  }
  function openChat() {
    const { online, lab } = state();
    chatKey = "";
    if (!online && !lab) {
      openModal(
        "chat",
        "Чат комнаты",
        '<p class="muted-note">Сейчас вы играете с ботами. Создайте комнату, чтобы переписываться с друзьями за столом.</p><button class="modal-primary" data-social="invite">' +
          icon("invite", 16) +
          "Пригласить друзей</button>",
      );
      return;
    }
    openModal(
      "chat",
      lab ? "Чат проверочного стола" : "Чат комнаты",
      '<div id="roomMessages" class="room-messages" role="log" aria-live="polite"></div><form id="chatForm" class="chat-compose"><input id="chatMessage" name="message" maxlength="320" autocomplete="off" aria-label="Сообщение" placeholder="Сообщение игрокам…" required><button type="submit" aria-label="Отправить сообщение" disabled>' +
        icon("send", 19) +
        "</button></form>",
    );
    paintChat(true);
    $("#chatMessage").focus({ preventScroll: true });
  }
  function paintChat(force = false) {
    const list = $("#roomMessages");
    if (!list) return;
    const { g, you } = state(),
      last = g.chats.at(-1),
      key =
        (g.chatSeq ?? g.chats.length) +
        "/" +
        (last?.time || 0) +
        "/" +
        g.players.map((p) => [p.token, p.color].join("-")).join(",");
    if (!force && chatKey === key) return;
    const atEnd =
      force || list.scrollHeight - list.clientHeight - list.scrollTop < 35;
    chatKey = key;
    const me = g.players.find((p) => p.id === you);
    const markup = g.chats
      .map((c) => {
        const mine = c.sender ? c.sender === you : c.slot === me?.slot;
        const sender =
          g.players.find((p) =>
            c.sender ? p.id === c.sender : p.slot === c.slot,
          ) || c;
        return (
          '<article class="chat-message ' +
          (mine ? "mine" : "") +
          '" style="--pc:' +
          hues[c.color ?? c.slot] +
          '"><div><b>' +
          playerLabel(sender, c.name) +
          (mine ? " · вы" : "") +
          "</b><time>" +
          time(c.time) +
          "</time></div><p>" +
          estateText(c.text) +
          "</p></article>"
        );
      })
      .join("");
    list.innerHTML =
      markup ||
      '<p class="chat-empty">' +
        icon("chat", 26) +
        "Напишите первое сообщение.<br>Его увидят все игроки комнаты.</p>";
    if (atEnd) {
      list.scrollTop = list.scrollHeight;
      markChatRead();
    }
    list.onscroll = () => {
      if (list.scrollHeight - list.clientHeight - list.scrollTop < 24)
        markChatRead();
    };
  }
  function mergeHistory(entries, first) {
    entries.forEach((v, i) => historyEntries.set(first - i, v));
  }
  function history() {
    const { g } = state();
    historyEntries = new Map();
    historyLimit = 60;
    historyRun++;
    historyBusy = false;
    historyFilter = "";
    historyMode = "round";
    mergeHistory(g.log, g.logCount ?? g.log.length);
    historyMore = (g.logCount ?? g.log.length) > g.log.length;
    openModal(
      "history",
      "История партии",
      '<div class="history-filters"><label>Показывать<select id="historyFilter"><option value="">Все участники</option>' +
        g.players
          .map(
            (p) => '<option value="' + p.id + '">' + esc(p.name) + "</option>",
          )
          .join("") +
        '</select></label><label>Группировка<select id="historyMode"><option value="round">По раундам</option><option value="players">По игрокам</option></select></label></div><div class="history-scroll" id="historyScroll"><div id="historyRows"></div><button class="modal-secondary" data-social="older" id="olderRows">Показать более ранние</button></div>',
    );
    $("#historyMode").onchange = (e) => {
      historyMode = e.target.value;
      paintHistory();
    };
    $("#historyFilter").onchange = (e) => {
      const { g } = state();
      historyFilter = e.target.value;
      historyEntries = new Map();
      historyLimit = 60;
      historyRun++;
      historyBusy = false;
      mergeHistory(g.log, g.logCount ?? g.log.length);
      historyMore = (g.logCount ?? g.log.length) > g.log.length;
      paintHistory();
      if (historyFilter && historyMore && visibleHistory().length < 60)
        older(false);
    };
    paintHistory();
  }
  function visibleHistory() {
    const ps = state().g.players;
    return [...historyEntries]
      .sort((a, b) => b[0] - a[0])
      .filter(
        ([, e]) =>
          !historyFilter || journalParticipants(e, ps).includes(historyFilter),
      );
  }
  function paintHistory() {
    const body = $("#historyRows");
    if (!body) return;
    const all = visibleHistory(),
      rows = all.slice(0, historyLimit),
      ps = state().g.players;
    const signature = [
      historyMode,
      historyFilter,
      rows[0]?.[0],
      rows.at(-1)?.[0],
      rows.length,
      ps.map((p) => p.name).join("/"),
      historyBusy,
    ].join("|");
    if (body.dataset.range !== signature) {
      body.dataset.range = signature;
      if (historyMode === "players") {
        const buckets = new Map();
        for (const [, e] of rows) {
          const ids = historyFilter
            ? [historyFilter]
            : journalParticipants(e, ps);
          for (const id of ids.length ? ids : [""]) {
            if (!buckets.has(id)) buckets.set(id, []);
            buckets.get(id).push(e);
          }
        }
        const ids = [...new Set([...ps.map((p) => p.id), ...buckets.keys()])];
        body.innerHTML = ids
          .filter((id) => buckets.has(id))
          .map((id) => {
            const p = ps.find((p) => p.id === id),
              ref = buckets
                .get(id)
                .flatMap((e) => e.mentions || [])
                .find((m) => m.id === id);
            return (
              "<h3>" +
              (id
                ? playerLabel(
                    p || ref,
                    p?.name || ref?.name || id.replace(/^name:/, ""),
                  )
                : "Общие события") +
              "</h3>" +
              buckets
                .get(id)
                .map((e) => logRow(e, esc, ps))
                .join("")
            );
          })
          .join("");
      } else {
        let prev;
        body.innerHTML = rows
          .map(([, e]) => {
            const title =
              e.round !== prev ? "<h3>Раунд " + e.round + "</h3>" : "";
            prev = e.round;
            return title + logRow(e, esc, ps);
          })
          .join("");
      }
      if (!rows.length)
        body.textContent = historyBusy
          ? "Загружаем события…"
          : "Событий пока нет.";
    }
    const more = $("#olderRows");
    more.hidden = all.length <= historyLimit && !historyMore;
    more.disabled = historyBusy;
  }
  async function older(expand = true) {
    if (historyBusy) return;
    const { room, key, online } = state(),
      run = historyRun;
    if (expand) historyLimit += 60;
    if (online && historyMore && visibleHistory().length < historyLimit) {
      historyBusy = true;
      paintHistory();
      try {
        const all = [...historyEntries.keys()],
          before = all.length
            ? all.reduce((min, n) => Math.min(min, n))
            : undefined;
        const url =
          "/api/table?room=" +
          encodeURIComponent(room) +
          "&view=history" +
          (before ? "&before=" + before : "") +
          (historyFilter ? "&player=" + encodeURIComponent(historyFilter) : "");
        const res = await fetch(url, {
          headers: { Authorization: "Bearer " + key },
          cache: "no-store",
        });
        if (!res.ok) throw Error();
        const page = await res.json();
        if (run !== historyRun || modal() !== "history") return;
        page.entries.forEach((e, i) =>
          historyEntries.set(page.indices?.[i] ?? page.first - i, e),
        );
        historyMore = page.more ?? page.first - page.entries.length > 0;
      } catch {
        if (run === historyRun && modal() === "history")
          notice("Не удалось загрузить историю. Попробуйте ещё раз.");
      } finally {
        if (run === historyRun) historyBusy = false;
      }
    }
    if (run === historyRun) paintHistory();
  }
  async function click(el) {
    const op = el.dataset.social;
    if (op === "reviewOffer") return syncIncoming(true);
    if (op === "counter") return editCounter();
    if (op === "trades")
      return trades(
        el.dataset.peer,
        el.hasAttribute("data-index") ? Number(el.dataset.index) : undefined,
      );
    if (op === "history") return history();
    if (op === "chat") return openChat();
    if (op === "invite") return invite();
    if (op === "older") return older();
    if (["acceptOffer", "declineOffer"].includes(op))
      await action(op, { offerId: el.dataset.id });
  }
  async function submit(f) {
    if (f.id === "pledgeCounter") {
      const { g, you } = state(), offer = incomingOffer(g, you);
      if (!offer || offer.id !== counterDraft?.counterTo) return syncIncoming(true);
      const give = { ...offer.take }, take = { ...offer.give };
      (give.tiles.length ? take : give).cash = Number(f.elements.price.value);
      await action("offer", { to: offer.from, counterTo: offer.id, give, take });
      return;
    }
    if (f.id === "chatForm") {
      const input = f.elements.message,
        text = input.value.trim();
      if (!text) return;
      const send = f.querySelector("button");
      send.disabled = true;
      if (await action("chat", { message: text })) {
        if (input.value.trim() === text) input.value = "";
        input.focus();
        const list = $("#roomMessages");
        if (list) {
          list.scrollTop = list.scrollHeight;
          markChatRead();
        }
      }
      send.disabled = !input.value.trim();
      return;
    }
    updateDraft();
    const to = draft.peer;
    const payload = Object.fromEntries(
      ["give", "take"].map((k) => [
        k,
        { cash: Number(draft[k].cash) || 0, tiles: draft[k].tiles },
      ]),
    );
    const sender = state().you;
    openDraftStore();
    const senderKey = draftStoreKey, senderDrafts = drafts;
    const { counterTo, ...sentDraft } = draft;
    if (await action("offer", { to, ...payload, counterTo })) {
      const { g } = state();
      sentDraft.offerId = g.trades.find(t => t.from === sender && t.to === to)?.id;
      senderDrafts.peer = to;
      senderDrafts[to] = JSON.stringify(sentDraft);
      save(senderKey, senderDrafts);
      tradeKey = "";
      if (state().you === sender && modal() === "trades") {
        draft = restoreDraft(g, sender, to);
        paintTrade();
      }
    }
  }
  document.addEventListener("change", (e) => {
    if (e.target.name === "peer" && e.target.closest("#tradeForm")) {
      saveDraft();
      const { g, you } = state();
      draft = restoreDraft(g, you, e.target.value);
      saveDraft();
      paintTrade();
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.closest("#pledgeCounter") && counterDraft) counterDraft.price = Number(e.target.value);
    if (e.target.closest("#tradeForm") && e.target.id !== "tradePeer")
      updateDraft();
    if (e.target.id === "chatMessage")
      e.target.form.querySelector("button").disabled = !e.target.value.trim();
  });
  return { refresh, click, submit, trades, openChat, syncIncoming };
}
