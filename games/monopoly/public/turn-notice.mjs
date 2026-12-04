// Polls, card animations and chat all repaint the table during the same turn.
export function createTurnNotice(onTurn) {
  const title = document.title;
  const icon = document.querySelector('link[rel="icon"]');
  const normalIcon = icon.getAttribute("href");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let session, lastTurn, lastOffer, mine = false, highlighted = false, timer;
  let message = "";

  function mark(active) {
    if (highlighted === active) return;
    highlighted = active;
    document.title = active ? message + " · " + title : title;
    icon.setAttribute("href", active ? "/monopoly/turn-favicon.svg" : normalIcon);
  }
  function stop() {
    clearInterval(timer);
    timer = undefined;
    mark(false);
  }
  function syncTab() {
    if (!mine || (!document.hidden && document.hasFocus())) return stop();
    if (reducedMotion.matches) {
      clearInterval(timer);
      timer = undefined;
      mark(true);
    } else if (timer === undefined) {
      mark(true);
      timer = setInterval(() => mark(!highlighted), 1200);
    }
  }
  document.addEventListener("visibilitychange", syncTab);
  window.addEventListener("blur", syncTab);
  window.addEventListener("focus", syncTab);
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", syncTab);
  reducedMotion.addEventListener("change", syncTab);

  return function update(game, you, table, connected, offer) {
    const player = game?.players[game.turn];
    const turn = player && !["lobby", "won"].includes(game.phase)
      ? [game.turnSerial || 0, game.round, player.id].join("/") : null;
    const offerId = offer?.id;
    const began = table === session && lastTurn !== undefined &&
      (offer ? lastOffer !== offerId : turn !== lastTurn);
    const nextMessage = offer ? "Обмен · Ваш ответ" : "🎲 Ваш ход!";
    if (message !== nextMessage) stop();
    message = nextMessage;
    session = table;
    lastTurn = game ? turn : undefined;
    lastOffer = offerId;
    mine = !!turn && connected && (offer ? offer.to === you : player.id === you && !player.out);
    syncTab();
    if (mine && began) onTurn(() => mine && session === table && lastTurn === turn && lastOffer === offerId);
  };
}
