import { colorOf, hues } from "./game.mjs";

export function createBuildings(center, reduced) {
  let previous = null,
    placed = [];
  function bind(g, reset) {
    const now = performance.now(),
      next = [];
    let added = false;
    for (const tile of Object.keys(g.owned)) {
      const i = Number(tile),
        level = Math.min(5, g.levels[i] || 0);
      if (!g.owned[i] || (!level && !g.mortgaged?.[i])) continue;
      const [cx, cy] = center(i),
        horizontal = i < 10 || (i > 20 && i < 30),
        inward = i < 10 || i > 30 ? -1 : 1;
      if (g.mortgaged?.[i]) {
        const seed =
          ((i * 2654435761) ^ (g.mortgageClock?.[i]?.angleSeed ?? 0)) >>> 0;
        const yaw = (((seed % 139) - 69) * Math.PI) / 180;
        const key = tile + "-lock",
          prior = placed.find((b) => b.key === key);
        next.push({
          key,
          model: "lock",
          x: cx + (horizontal ? ((seed % 9) - 4) * 0.001 : inward * 0.043),
          y: cy + (horizontal ? inward * 0.043 : ((seed % 11) - 5) * 0.0009),
          size: 2.75,
          yaw,
          born: prior
            ? prior.born
            : !reset && previous && !reduced.matches
              ? now
              : null,
        });
        continue;
      }
      const hotel = level === 5,
        count = hotel ? 1 : level,
        old = previous?.[tile] || 0;
      if (!reset && previous && level > old) added = true;
      for (let n = 0; n < count; n++) {
        const key = tile + "-" + (hotel ? "h" : n),
          across = hotel ? 0 : ((n % 2) - 0.5) * 0.031;
        const depth =
          (hotel ? 0.047 : 0.038 + Math.floor(n / 2) * 0.022) * inward;
        const prior = placed.find((b) => b.key === key);
        next.push({
          key,
          hotel,
          model: hotel ? "hotel" : "house",
          x: cx + (horizontal ? across : depth),
          y: cy + (horizontal ? depth : across),
          size: hotel ? 2.95 : 2.35,
          yaw: horizontal ? -0.16 : Math.PI / 2 - 0.16,
          born:
            !reset && previous && !reduced.matches && level > old && !prior
              ? now
              : (prior?.born ?? null),
        });
      }
    }
    const pairs = new Map();
    for (const pair of g.slippers || []) {
      if (!pairs.has(pair.tile)) pairs.set(pair.tile, []);
      pairs.get(pair.tile).push(pair);
    }
    for (const [tile, guests] of pairs) {
      const [cx, cy] = center(tile);
      const horizontal = tile < 10 || (tile > 20 && tile < 30);
      const outward = tile < 10 || tile > 30 ? 1 : -1;
      guests.forEach((pair, n) => {
        const guest = g.players.find((p) => p.id === pair.guest);
        if (!guest) return;
        const color = colorOf(guest);
        const key = tile + "-slippers-" + color;
        const prior = placed.find((b) => b.key === key);
        const across = guests.length === 1 ? 0.019 : 0.019 - (n % 2) * 0.039;
        const depth = outward * (0.033 - Math.floor(n / 2) * 0.027);
        next.push({
          key,
          model: "slippers",
          color,
          paint: hues[color],
          x: cx + (horizontal ? across : depth),
          y: cy + (horizontal ? depth : across),
          size: guests.length <= 2 ? 2.2 : 1.66,
          yaw: (horizontal ? -0.2 : 0.94) + ((color % 3) - 1) * 0.14,
          born: prior
            ? prior.born
            : !reset && previous && !reduced.matches
              ? now
              : null,
        });
      });
    }
    for (const debt of g.cleaningBills || []) {
      const i = debt.tile,
        [cx, cy] = center(i),
        model = debt.cleanup;
      const slot = debt.slot || 0;
      const key = i + "-" + model + "-" + slot;
      const angle = slot * 2.4;
      const offset = slot ? Math.min(0.025, 0.012 * Math.sqrt(slot)) : 0;
      const prior = placed.find((b) => b.key === key && b.bill === debt.id);
      next.push({
        key,
        bill: debt.id,
        model,
        x:
          cx +
          Math.cos(angle) * offset +
          (i > 30 ? 0.041 : i > 10 && i < 20 ? -0.041 : -0.016),
        y:
          cy +
          Math.sin(angle) * offset +
          (i < 10 ? 0.047 : i > 20 && i < 30 ? -0.041 : 0.016),
        size: model === "puddle" ? 2.5 : 2.8,
        yaw: -0.25,
        born: prior
          ? prior.born
          : !reset && previous && !reduced.matches
            ? now
            : null,
      });
    }
    previous = { ...g.levels };
    placed = next;
    return added;
  }
  function frames(now) {
    return placed.map((b) => {
      let lift = 0;
      if (b.bill && b.born !== null) {
        const t = Math.max(0, Math.min(1, (now - b.born) / 800));
        if (t >= 1 || reduced.matches) {
          b.born = null;
          return { ...b, lift };
        }
        if (b.model === "puddle") {
          const spread = 0.16 + 0.84 * (1 - (1 - t) ** 2);
          return { ...b, lift, spread, squash: 1 + 2 * (1 - t) ** 3 };
        }
        const landed = 0.62;
        lift =
          t < landed
            ? 5.4 * (1 - (t / landed) ** 2)
            : (0.55 *
                Math.sin((Math.PI * (t - landed)) / (1 - landed)) *
                (1 - t)) /
              (1 - landed);
        const compression =
          t < landed ? 0 : Math.sin(Math.PI * Math.min(1, (t - landed) / 0.23));
        return {
          ...b,
          lift,
          spread: 1 + 0.09 * compression,
          squash: 1 - 0.19 * compression,
        };
      }
      if (b.born !== null) {
        const t = Math.max(0, (now - b.born) / 690);
        if (t >= 1 || reduced.matches) b.born = null;
        else if (t < 0.7) lift = 8 * (1 - (t / 0.7) ** 2);
        else lift = 0.8 * Math.sin((Math.PI * (t - 0.7)) / 0.3);
      }
      return { ...b, lift };
    });
  }
  return {
    bind,
    frames,
    get moving() {
      return placed.some((b) => b.born !== null);
    },
  };
}
