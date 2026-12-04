import { createScatter } from "./table-scatter.mjs";
import { startCelebration } from "./start-reward.mjs";
import { playerLabel } from "./player-identity.mjs";
import { createBuildings } from "./building-layout.mjs";
import {
  board,
  boardCoordinates,
  hues,
  tokenNames,
  tokenOf,
  colorOf,
  portraitPath,
} from "./game.mjs";

const tau = Math.PI * 2;
const unit = (n) => Math.max(0, Math.min(n, 1));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const squareCenter = (n) =>
  n === 0
    ? 0.77 / 12.08
    : n === 10
      ? 1 - 0.77 / 12.08
      : (1.54 + n - 0.5) / 12.08;
function center(i) {
  const [col, row] = boardCoordinates(i);
  return [squareCenter(col), squareCenter(row)];
}
function placement(index, slot, players) {
  const group = players
    .filter((p) => p.position === index && !p.out)
    .sort((a, b) => a.slot - b.slot);
  const count = group.length,
    rank = Math.max(
      0,
      group.findIndex((p) => p.slot === slot),
    );
  const [x, y] = center(index);
  if (count < 2) return { x, y: y + 0.015, size: 6.8 };
  const cols = count > 4 ? 3 : 2,
    rows = Math.ceil(count / cols),
    row = Math.floor(rank / cols);
  const rowSize = Math.min(cols, count - row * cols);
  return {
    x: x + ((rank % cols) - (rowSize - 1) / 2) * (count > 4 ? 0.033 : 0.044),
    y: y + 0.018 + (row - (rows - 1) / 2) * 0.039,
    size: count > 4 ? 3.65 : 4.65,
  };
}
export const cardResult = (value) =>
  value === "go"
    ? "Перейдите на старт и получите 400 ₽."
    : value === "jail"
      ? "Отправляйтесь в тюрьму."
      : (value >= 0 ? "Получите " : "Заплатите ") + Math.abs(value) + " ₽.";
function bounce(t) {
  if (t < 0.34) {
    const s = t / 0.34;
    return 22 * (1 - s * s);
  }
  const beats = [
    [0.34, 0.62, 6.1],
    [0.62, 0.82, 2.65],
    [0.82, 0.95, 0.9],
    [0.95, 1, 0.18],
  ];
  for (const [a, b, h] of beats)
    if (t <= b) {
      const u = (t - a) / (b - a);
      return 4 * h * u * (1 - u);
    }
  return 0;
}
function dicePose(t, kind, i, face, id) {
  const seed = (parseInt(id?.slice(-4) || "0", 16) % 97) / 97;
  const left = i === 0,
    done = kind !== "dice";
  const u = done ? 1 : unit((t - (left ? 0 : 0.07)) / (left ? 0.91 : 0.93)),
    coast = (1 - u) ** 2;
  const x = (left ? 0.455 : 0.551) + (seed - 0.5) * 0.014,
    y = left ? 0.777 : 0.786;
  return {
    x: x + (left ? -0.17 : 0.14) * coast,
    y: y - 0.19 * coast,
    lift: bounce(u),
    face,
    size: 6.15,
    yaw: (left ? -0.37 : 0.45) + seed * 0.2,
    spinX: coast * tau * (left ? 2.2 : -1.7),
    spinZ: coast * tau * (left ? -1.1 : 1.7),
  };
}
const pipCodes = ["", "5", "19", "159", "1379", "13579", "134679"];
function cssCube() {
  const item = document.createElement("div");
  item.className = "css-die";
  const box = document.createElement("div");
  box.className = "css-cube";
  item.append(box);
  for (let v = 1; v <= 6; v++) {
    const side = document.createElement("div");
    side.className = "cube-side side-" + v;
    for (let n = 1; n <= 9; n++) {
      const cell = document.createElement("i");
      if (pipCodes[v].includes(String(n))) cell.className = "pip";
      side.append(cell);
    }
    box.append(side);
  }
  return item;
}
function fallbackPainter(root) {
  const cages = new Map(),
    structures = new Map();
  const pawns = new Map(),
    dice = [cssCube(), cssCube()];
  root.append(...dice);
  const rot = [
    [0, 0],
    [-90, 0],
    [0, -90],
    [0, 90],
    [90, 0],
    [0, 180],
  ];
  return ({ pawns: values, dice: poses, buildings }) => {
    const occupied = new Set();
    for (const b of buildings) {
      occupied.add(b.key);
      let img = structures.get(b.key);
      if (!img) {
        img = new Image();
        img.alt = "";
        img.className = "pawn-render building-render";
        img.src =
          "/monopoly/miniatures/" +
          (b.model === "slippers"
            ? "slippers-" + b.color
            : b.model === "lock"
              ? "lock-flat"
              : b.model) +
          ".webp";
        root.append(img);
        structures.set(b.key, img);
      }
      img.hidden = false;
      img.style.width =
        b.size * (b.spread ?? 1) * (b.model === "house" ? 1.55 : 1.98) + "%";
      img.style.left = b.x * 100 + "%";
      img.style.top = (b.y - b.lift * 0.006) * 100 + "%";
      img.style.transform =
        b.model === "lock" || b.model === "slippers"
          ? "translate(-50%,-50%) rotate(" + (-b.yaw + (b.tilt || 0)) + "rad)"
          : "translate(-50%,-76%) rotate(" + (b.tilt || 0) + "rad)";
      if (b.bill)
        img.style.transform =
          "translate(-50%," +
          (b.model === "puddle" ? "-50%" : "-70%") +
          ") scaleY(" +
          (b.squash ?? 1) +
          ")";
      img.style.zIndex = String(Math.round(100 * b.y) + 8);
    }
    for (const [key, img] of structures)
      if (!occupied.has(key)) img.hidden = true;
    const used = new Set();
    for (const p of values) {
      let img = pawns.get(p.slot);
      if (!img) {
        img = new Image();
        img.alt = "";
        img.className = "pawn-render";

        root.append(img);
        pawns.set(p.slot, img);
      }
      const src = portraitPath(p.token, p.colorIndex);
      if (img.getAttribute("src") !== src) img.src = src;
      used.add(p.slot);
      img.hidden = false;
      img.style.left = p.x * 100 + "%";
      img.style.top = (p.y - p.lift * 0.006) * 100 + "%";
      img.style.width = p.size * 1.15 + "%";
      img.style.transform =
        "translate(-50%,-76%) rotate(" + (p.tilt || 0) + "rad)";
      img.style.zIndex = String(Math.round(100 * p.y) + 10);
      let cage = cages.get(p.slot);
      if (p.cageHeight != null) {
        if (!cage) {
          cage = document.createElement("span");
          cage.className = "fallback-cage";
          cage.innerHTML = "<i></i><b></b><em></em>";
          root.append(cage);
          cages.set(p.slot, cage);
        }
        cage.hidden = false;
        cage.style.left = (p.cageX ?? p.x) * 100 + "%";
        cage.style.rotate = (p.cageTilt || 0) + "rad";
        cage.style.top = ((p.cageY ?? p.y) - p.cageHeight * 0.006) * 100 + "%";
        cage.style.width = p.size * 1.18 + "%";
        cage.style.zIndex = String(Math.round(100 * (p.cageY ?? p.y)) + 11);
      } else if (cage) cage.hidden = true;
    }
    for (const [slot, node] of pawns) if (!used.has(slot)) node.hidden = true;
    for (const [slot, node] of cages) if (!used.has(slot)) node.hidden = true;
    poses.forEach((p, i) => {
      const die = dice[i],
        [rx, ry] = rot[p.face - 1];
      die.style.left = p.x * 100 + "%";
      die.style.top = (p.y - p.lift * 0.006) * 100 + "%";
      die.style.setProperty("--ds", p.size * 0.9 + "cqw");
      die.firstChild.style.transform =
        "rotateX(-24deg) rotateY(" +
        p.yaw * 0.6 +
        "rad) rotateX(" +
        p.spinX +
        "rad) rotateZ(" +
        p.spinZ +
        "rad) rotateX(" +
        rx +
        "deg) rotateY(" +
        ry +
        "deg)";
      die.style.filter =
        "drop-shadow(2px " +
        (3 + p.lift / 2) +
        "px " +
        (1 + p.lift * 0.22) +
        "px rgba(43,36,19,.32))";
    });
  };
}
export function createStage(container, onPhase, onFinish, onSound) {
  const software = container.querySelector(".piece-fallback"),
    canvas = container.querySelector("canvas"),
    badge = container.querySelector(".throw-result"),
    spot = container.querySelector(".step-spot"),
    drawn = container.querySelector(".draw-event");
  const soft = fallbackPainter(software),
    buildings = createBuildings(center, reduced),
    scatter = createScatter(reduced);
  const rewardsSeen = new Set();
  let seenLogCount = 0;
  const announcement =
    container.parentElement.querySelector(".slam-announcement");
  let seenSlam = "",
    seenGather = "",
    hitTime = 0,
    gatherSound,
    bannerTimer;
  function clearBanner() {
    clearTimeout(bannerTimer);
    announcement.replaceChildren();
  }
  function showBanner(game, strike) {
    clearTimeout(bannerTimer);
    const actor = game.players.find((p) => p.id === strike.actor);
    const name = actor?.name || "Игрок";
    announcement.innerHTML =
      '<div class="slam-poster">' +
      playerLabel(actor, name) +
      "<strong>Ёбнул по столу!</strong></div>";
  }
  function bindSlam(next, reset) {
    const now = performance.now(),
      strike = next.scattered?.at ? next.scattered : null,
      last = strike || next.lastSlam,
      newHit = last && last.id !== seenSlam;
    container.classList.toggle("scattered", !!strike);
    if (reset) {
      clearTimeout(gatherSound);
      if (strike) showBanner(next, strike);
      else clearBanner();
      scatter.bind(strike?.id, now, true);
      seenSlam = last?.id || "";
      seenGather = last?.gatheredAt ? last.id : "";
      return;
    }
    if (newHit) {
      seenSlam = last.id;
      clearTimeout(gatherSound);
      if (strike || Date.now() - (last.gatheredAt || last.at) < 6500) {
        showBanner(next, last);
        if (!strike) bannerTimer = setTimeout(clearBanner, 2300);
        hitTime = now;
        scatter.bind(last.id, now, document.hidden);
        if (!document.hidden) {
          onSound("table-slam");
          if (!reduced.matches)
            for (const el of document.querySelectorAll(
              "#game > header, .board-area, .layout > aside, #game dialog[open], #moneyNotices:popover-open",
            )) {
              const power = el.matches(".board-area") ? 1 : 0.63;
              const jolts = [
                [0, 0, 0, 0],
                [-10, 7, -0.9, 0.055],
                [8, -6, 0.65, 0.14],
                [-6, 3, -0.46, 0.25],
                [5, -2, 0.34, 0.37],
                [-3, 1, -0.22, 0.51],
                [1.5, -1, 0.08, 0.68],
                [-0.7, 0.3, -0.03, 0.83],
                [0, 0, 0, 1],
              ];
              el.animate(
                jolts.map(([x, y, r, offset]) => ({
                  translate: x * power + "px " + y * power + "px",
                  rotate: r * power + "deg",
                  offset,
                })),
                { duration: 510, easing: "linear" },
              );
            }
        }
      }
    }
    if (!strike && last?.gatheredAt && seenGather !== last.id) {
      seenGather = last.id;
      if (!newHit) clearBanner();
      scatter.bind(null, now);
      if (!document.hidden && Date.now() - last.gatheredAt < 6500)
        gatherSound = setTimeout(
          () => onSound("table-gather"),
          reduced.matches ? 0 : Math.max(0, 740 - (now - hitTime)),
        );
    }
  }
  let gpu,
    lastFrame,
    game,
    active = null,
    queue = [],
    raf = 0,
    lastPhase = "",
    lastStep = -1,
    cursor = null,
    start = 0;
  import("./table-scene.mjs")
    .then(({ createTableScene }) => {
      gpu = createTableScene(canvas, () => {
        gpu = null;
        container.classList.remove("gpu");
        if (lastFrame) soft(lastFrame);
      });
      if (lastFrame) gpu(lastFrame);
      container.classList.add("gpu");
    })
    .catch(() => {
      gpu = null;
      container.classList.remove("gpu");
    });
  function clear() {
    cancelAnimationFrame(raf);
    active = null;
    queue = [];
    container
      .querySelectorAll(".start-celebration")
      .forEach((el) => el.remove());
    lastPhase = "";
    lastStep = -1;
    drawn.hidden = true;
    spot.hidden = true;
    container.classList.remove("in-motion");
  }
  function stateFor(now) {
    if (!active) return { kind: "idle", t: 1, index: 0 };
    const fast = reduced.matches,
      rt = fast ? 80 : 1160,
      hold = fast ? 310 : 550,
      stepTime = fast ? 28 : 239,
      walk = active.steps * stepTime,
      showCard = active.card ? (fast ? 1050 : 2200) : 0;
    const landed = (active.from + active.steps) % 40,
      travel = landed !== active.to ? (fast ? 50 : 690) : 0;
    let ms = now - start;
    if (ms < rt) return { kind: "dice", t: ms / rt, index: 0 };
    ms -= rt;
    if (ms < hold) return { kind: "total", t: ms / hold, index: 0 };
    ms -= hold;
    if (ms < walk)
      return {
        kind: "walk",
        t: (ms % stepTime) / stepTime,
        index: Math.floor(ms / stepTime),
      };
    ms -= walk;
    if (ms < showCard)
      return { kind: "draw", t: ms / showCard, index: active.steps };
    ms -= showCard;
    if (ms < travel)
      return { kind: "transfer", t: ms / travel, index: active.steps };
    ms -= travel;
    if (active.arrested) {
      const drop = fast ? 0 : 470,
        lock = fast ? 700 : 940;
      if (ms < drop)
        return { kind: "cageDrop", t: ms / drop, index: active.steps };
      if (ms < drop + lock)
        return { kind: "arrest", t: (ms - drop) / lock, index: active.steps };
    }
    return { kind: "done", t: 1, index: active.steps };
  }
  function paint(now) {
    if (!game) return;
    const s = stateFor(now),
      event = active;
    for (const reward of event?.startRewards || []) {
      const crossing =
        reward.kind !== "card" &&
        s.kind === "walk" &&
        s.index + 1 >= 40 - event.from &&
        s.t > 0.55;
      const arrival =
        reward.kind === "card" && s.kind === "transfer" && s.t > 0.55;
      if (
        !rewardsSeen.has(reward.kind) &&
        (crossing || arrival || s.kind === "done")
      ) {
        rewardsSeen.add(reward.kind);
        startCelebration(container, reward, onSound, reduced);
      }
    }
    if (s.kind === "done") {
      if (event.messBill && !document.hidden) onSound("mess-landing");
      active = null;
      spot.hidden = true;
      drawn.hidden = true;
      lastPhase = "";
      lastStep = -1;
      if (queue.length) {
        begin();
        return;
      }
      container.classList.remove("in-motion");
      onFinish();
      return;
    }
    const all = game.players.map((p) => ({ ...p }));
    // Until a queued roll plays, leave that player's miniature at its starting square.
    for (let n = queue.length - 1; n >= 0; n--) {
      const next = queue[n],
        p = all.find((p) => p.id === next.actor);
      if (p) {
        p.position = next.from;
        p.jail = next.jailBefore ?? p.jail;
        p.out = false;
      }
    }
    const mover = event && all.find((p) => p.id === event.actor);
    let index = event ? (event.from + s.index) % 40 : null;
    const locking = s.kind === "cageDrop" || s.kind === "arrest";
    if (mover) {
      if (locking) index = event.to;
      mover.jail = locking ? 3 : (event.jailBefore ?? 0);
      if (
        (event.steps > 0 || s.kind === "transfer") &&
        !locking &&
        !["dice", "total"].includes(s.kind)
      )
        mover.jail = 0;
      mover.position = index;
      mover.out = false;
    }
    const pawnFrames = all
      .filter((p) => !p.out)
      .map((p) => {
        let pos = placement(p.position, p.slot, all),
          lift = 0,
          yaw = -0.38;
        if (p === mover && (s.kind === "walk" || s.kind === "transfer")) {
          const to = s.kind === "transfer" ? event.to : (index + 1) % 40;
          const next = placement(
            to,
            p.slot,
            all.map((q) => (q === p ? { ...q, position: to } : q)),
          );
          const v = ease(unit(s.t / 0.89));
          pos = {
            x: mix(pos.x, next.x, v),
            y: mix(pos.y, next.y, v),
            size: mix(pos.size, next.size, v),
          };
          lift =
            (reduced.matches ? 0 : s.kind === "transfer" ? 9 : 2.3) *
            Math.sin(Math.PI * v);
          yaw += Math.sin(Math.PI * v) * 0.12;
        }
        let cageHeight = p.jail > 0 && p.position === 10 ? 0 : null;
        if (p === mover && s.kind === "cageDrop")
          cageHeight = 23 * (1 - s.t * s.t);
        if (p === mover && s.kind === "arrest" && !reduced.matches)
          cageHeight =
            1.65 * Math.abs(Math.sin(s.t * 13)) * Math.exp(-11 * s.t);
        return {
          ...pos,
          lift,
          yaw,
          cageHeight,
          slot: p.slot,
          token: tokenOf(p),
          colorIndex: colorOf(p),
          color: hues[colorOf(p)],
        };
      });
    const pair = event?.dice || game.dice || [3, 5],
      total = pair[0] + pair[1];
    lastFrame = scatter.paint(
      {
        pawns: pawnFrames,
        buildings: buildings.frames(now),
        dice: pair.map((v, i) =>
          dicePose(s.t, s.kind, i, v, event?.id || game.lastRoll),
        ),
      },
      now,
    );
    if (gpu) gpu(lastFrame);
    else soft(lastFrame);
    badge.hidden = !game.dice || s.kind === "dice";
    const value = pair.join(" + ") + " = " + total;
    if (badge.textContent !== value) badge.textContent = value;
    if (event && (s.kind !== lastPhase || s.index !== lastStep)) {
      if (s.kind === "walk") {
        const [x, y] = center((index + 1) % 40);
        spot.style.left = x * 100 + "%";
        spot.style.top = y * 100 + "%";
        spot.style.setProperty("--pc", hues[colorOf(mover)]);
        spot.hidden = false;
        onSound("step");
      } else spot.hidden = true;
      if (s.kind === "draw") {
        drawn.hidden = false;
        drawn.dataset.kind = event.card.kind;
        drawn.querySelector("small").textContent =
          event.card.kind === "chance" ? "ШАНС" : "ОБЩЕСТВЕННАЯ КАЗНА";
        drawn.querySelector("strong").textContent = event.card.title;
        drawn.querySelector("p").textContent = cardResult(event.card.value);
      } else if (s.kind === "arrest") {
        drawn.hidden = false;
        drawn.dataset.kind = "arrest";
        drawn.querySelector("small").textContent = "АРЕСТ";
        drawn.querySelector("strong").textContent = "За решёткой";
        drawn.querySelector("p").innerHTML = playerLabel(mover);
        onSound("arrest");
      } else drawn.hidden = true;
      onPhase({
        kind: s.kind,
        index: s.index,
        total,
        event,
        name: mover?.name || "",
        token: tokenNames[tokenOf(mover)],
      });

      lastPhase = s.kind;
      lastStep = s.index;
    }
    if (active || buildings.moving || scatter.moving(now)) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(paint);
    }
  }
  function begin() {
    active = queue.shift();
    rewardsSeen.clear();
    lastPhase = "";
    lastStep = -1;
    start = performance.now();
    onSound(reduced.matches ? "dice-short" : "dice");
    container.classList.add("in-motion");
    paint(start);
  }
  return {
    get playing() {
      return !!active;
    },
    bind(next, silent = false) {
      const reset = silent || !game || game.host !== next.host;
      const logCount = next.logCount ?? next.log.length;
      if (!reset && !document.hidden && logCount > seenLogCount)
        for (const entry of next.log.slice(0, logCount - seenLogCount).reverse())
          if (entry.visitSound) onSound(entry.visitSound);
      seenLogCount = logCount;
      bindSlam(next, reset);
      if (
        buildings.bind(next, silent || !game || game.host !== next.host) &&
        !document.hidden
      )
        onSound("build");
      if (silent || !game || game.host !== next.host) {
        clear();
        cursor = next.lastRoll;
      }
      game = next;
      if (next.lastRoll !== cursor) {
        const events = next.rolls || [],
          index = events.findIndex((r) => r.id === cursor);
        const pending =
          cursor === null
            ? events
            : index >= 0
              ? events.slice(index + 1)
              : events.filter((r) => r.id === next.lastRoll);
        cursor = next.lastRoll;
        if (!document.hidden) queue.push(...pending);
      }
      if (!active && queue.length) begin();
      else paint(performance.now());
    },
    reset() {
      clearBanner();
      clear();
      game = null;
      cursor = null;
    },
  };
}
