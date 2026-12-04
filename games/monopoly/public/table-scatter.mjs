// Positions are fractions of the board. A fixed timestep keeps rebounds identical
// for clients rendering at different frame rates.
const step = 1 / 100,
  settleMs = 2300,
  gatherMs = 285;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
function randomFor(key) {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    let k = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    return ((k ^ (k >>> 13)) >>> 0) / 4294967296;
  };
}
function launch(key, p, id, kind) {
  const rand = randomFor(id + ":" + key),
    radius = clamp((p.size || 4) * 0.004, 0.011, 0.033);
  // The near edge kicks up. Pieces on the rim travel inwards, with different spins and masses.
  const aim = Math.atan2(0.44 - p.y, 0.5 - p.x) + (rand() - 0.5) * 1.9;
  const speed = 0.56 + rand() * 0.68,
    lock = p.model === "lock";
  return {
    key,
    kind,
    radius,
    mass:
      kind === "die"
        ? 1.2
        : kind === "pawn"
          ? 1.5
          : kind === "cage"
            ? 1.35
            : 0.6,
    x: p.x,
    y: p.y,
    z: Math.max(0, (p.lift || 0) / 100),
    vx: Math.cos(aim) * speed,
    vy: Math.sin(aim) * speed,
    vz: (lock ? 0.47 : 0.65) + rand() * 0.49,
    yaw: 0,
    tilt: 0,
    spin: 0,
    wy: (rand() - 0.5) * 20,
    wt: (rand() > 0.5 ? 1 : -1) * (5 + rand() * 11),
    ws: (rand() - 0.5) * 12,
    rest: lock ? 0 : (rand() > 0.4 ? Math.PI / 2 : 0) * (rand() > 0.5 ? 1 : -1),
    restitution: lock ? 0.27 : 0.4 + rand() * 0.13,
  };
}
function advance(bodies) {
  for (const b of bodies) {
    b.vz -= 3.45 * step;
    b.x += b.vx * step;
    b.y += b.vy * step;
    b.z += b.vz * step;
    for (const [pos, vel] of [
      ["x", "vx"],
      ["y", "vy"],
    ]) {
      if (b[pos] < b.radius || b[pos] > 1 - b.radius) {
        b[pos] = clamp(b[pos], b.radius, 1 - b.radius);
        b[vel] *= -0.55;
        b.wy *= 0.75;
      }
    }
    if (b.z <= 0) {
      b.z = 0;
      b.vz = -b.vz * b.restitution;
      if (b.vz < 0.11) b.vz = 0;
      const drag = b.vz ? 0.81 : Math.exp(-5.7 * step);
      b.vx *= drag;
      b.vy *= drag;
      b.wy *= drag;
      b.wt *= drag;
      b.ws *= drag;
    }
    b.yaw += b.wy * step;
    b.tilt += b.wt * step;
    b.spin += b.ws * step;
    if (b.z === 0 && b.vz === 0) {
      const rest =
        b.kind === "die"
          ? Math.round(b.tilt / (Math.PI / 2)) * (Math.PI / 2)
          : Math.round((b.tilt - b.rest) / (2 * Math.PI)) * 2 * Math.PI +
            b.rest;
      b.tilt += (rest - b.tilt) * 0.17;
      if (b.kind === "die")
        b.spin +=
          (Math.round(b.spin / (Math.PI / 2)) * (Math.PI / 2) - b.spin) * 0.17;
    }
  }
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j],
        r = a.radius + b.radius,
        dx = b.x - a.x,
        dy = b.y - a.y;
      if (Math.abs(dx) >= r || Math.abs(dy) >= r || Math.abs(a.z - b.z) >= r)
        continue;
      const dist = Math.hypot(dx, dy);
      if (dist >= r) continue;
      const nx = dist ? dx / dist : 1,
        ny = dist ? dy / dist : 0,
        inv = 1 / a.mass + 1 / b.mass;
      const push = ((r - dist) * 0.8) / inv;
      a.x = clamp(a.x - (nx * push) / a.mass, a.radius, 1 - a.radius);
      a.y = clamp(a.y - (ny * push) / a.mass, a.radius, 1 - a.radius);
      b.x = clamp(b.x + (nx * push) / b.mass, b.radius, 1 - b.radius);
      b.y = clamp(b.y + (ny * push) / b.mass, b.radius, 1 - b.radius);
      const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relative >= 0) continue;
      const impulse = (-1.45 * relative) / inv;
      a.vx -= (impulse * nx) / a.mass;
      a.vy -= (impulse * ny) / a.mass;
      b.vx += (impulse * nx) / b.mass;
      b.vy += (impulse * ny) / b.mass;
      a.wy -= impulse * 2;
      b.wy += impulse * 2;
    }
  }
}
export function createScatter(reduced) {
  let id = "",
    start = 0,
    returnAt = null,
    ticks = 0;
  const bodies = new Map();
  function bind(next, now, reset = false) {
    if (reset || (next && next !== id)) {
      id = next || "";
      start = reset ? now - settleMs : now;
      returnAt = null;
      ticks = 0;
      bodies.clear();
    } else if (!next && id && returnAt === null) {
      returnAt = reduced.matches ? now - gatherMs : Math.max(now, start + 740);
    }
  }
  function paint(frame, now) {
    if (!id) return frame;
    if (returnAt !== null && (reduced.matches || now >= returnAt + gatherMs)) {
      id = "";
      bodies.clear();
      return frame;
    }
    function add(key, p, kind) {
      if (!bodies.has(key)) bodies.set(key, launch(key, p, id, kind));
    }
    for (const p of frame.pawns) {
      add("p" + p.slot, p, "pawn");
      if (p.cageHeight != null)
        add("c" + p.slot, { ...p, lift: p.cageHeight }, "cage");
    }
    for (const p of frame.buildings) add("b" + p.key, p, "building");
    frame.dice.forEach((p, i) => add("d" + i, p, "die"));
    const elapsed = reduced.matches
      ? settleMs
      : Math.min(now, returnAt ?? now) - start;
    const target = Math.floor(clamp(elapsed, 0, settleMs) / (step * 1000));
    const list = [...bodies.values()];
    while (ticks < target) {
      advance(list);
      ticks++;
    }
    const t = returnAt === null ? 0 : clamp((now - returnAt) / gatherMs, 0, 1),
      weight = (1 - t) ** 3;
    const mix = (base, scatter) => base + (scatter - base) * weight;
    function pose(p, key) {
      const b = bodies.get(key),
        tilt = b.tilt * weight;
      const clearance =
        b.kind === "die" ? 0 : Math.abs(Math.sin(tilt)) * (p.size || 4) * 0.19;
      return {
        ...p,
        x: mix(p.x, b.x),
        y: mix(p.y, b.y),
        lift: mix(p.lift || 0, b.z * 100) + clearance,
        yaw: (p.yaw || 0) + b.yaw * weight,
        tilt,
        ...(b.kind === "die"
          ? {
              spinX: (p.spinX || 0) + tilt,
              spinZ: (p.spinZ || 0) + b.spin * weight,
            }
          : {}),
      };
    }
    return {
      pawns: frame.pawns.map((p) => {
        const moved = pose(p, "p" + p.slot);
        if (p.cageHeight != null) {
          const c = pose(
            { ...p, lift: p.cageHeight, yaw: -0.18 },
            "c" + p.slot,
          );
          Object.assign(moved, {
            cageX: c.x,
            cageY: c.y,
            cageHeight: c.lift,
            cageYaw: c.yaw,
            cageTilt: c.tilt,
          });
        }
        return moved;
      }),
      buildings: frame.buildings.map((p) => pose(p, "b" + p.key)),
      dice: frame.dice.map((p, i) => pose(p, "d" + i)),
    };
  }
  function moving(now) {
    return (
      !!id &&
      !reduced.matches &&
      now < (returnAt === null ? start + settleMs : returnAt + gatherMs)
    );
  }
  return { bind, paint, moving };
}
