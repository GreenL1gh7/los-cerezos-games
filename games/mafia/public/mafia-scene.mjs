// 3D-сцена для «МАФИЯ: НУАР 3D» на Three.js (WebGL).
// Круглый стол закрытого нуар-клуба, гламурные 3D-персонажи, свет День/Ночь,
// лучи голосования, плавающий дымок и клики прямо по персонажам за столом.

import * as THREE from "./vendor/three.module.min.js";
import { AVATARS, ROLES } from "./mafia-game.mjs";

const TABLE_RADIUS = 3.25;
const SEAT_RADIUS = 4.35;

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.52,
    metalness: opts.metalness ?? 0.12,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

// Сборка стилизованной 3D-красотки (вечернее платье, боа, локоны, украшения, перчатки)
function buildDivaMesh(av) {
  const g = new THREE.Group();
  const skinMat = mat(av.skin, { roughness: 0.48, metalness: 0.04 });
  const dressMat = mat(av.dress, { roughness: 0.34, metalness: 0.22 });
  const accentMat = mat(av.accent, { roughness: 0.22, metalness: 0.75 });
  const boaMat = mat(av.boa, { roughness: 0.88, metalness: 0.02 });
  const hairMat = mat(av.hair, { roughness: 0.42, metalness: 0.18 });
  const lipMat = mat(av.lip, { roughness: 0.25, metalness: 0.1 });
  const gloveMat = mat(av.dress, { roughness: 0.38, metalness: 0.18 });

  // Фигура «песочные часы» (LatheGeometry для плавного силуэта вечернего платья)
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.49, 0.32),
    new THREE.Vector2(0.38, 0.65),
    new THREE.Vector2(0.24, 0.94), // тонкая талия
    new THREE.Vector2(0.36, 1.24), // бюст
    new THREE.Vector2(0.29, 1.44),
    new THREE.Vector2(0.16, 1.5),
  ];
  const dress = new THREE.Mesh(new THREE.LatheGeometry(profile, 24), dressMat);
  dress.castShadow = true;
  dress.receiveShadow = true;
  g.add(dress);

  // Декольте + плечи
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), skinMat);
  chest.scale.set(1.18, 0.68, 0.85);
  chest.position.set(0, 1.46, 0.02);
  chest.castShadow = true;
  g.add(chest);

  // Золотой пояс и колье
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.025, 10, 24), accentMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.94;
  g.add(belt);

  const choker = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 10, 20), accentMat);
  choker.rotation.x = Math.PI / 2;
  choker.position.y = 1.62;
  g.add(choker);

  // Пушистое меховое боа на плечах
  const boaGroup = new THREE.Group();
  for (let i = 0; i < 11; i++) {
    const t = (i / 10) * Math.PI * 1.35 - Math.PI * 0.675;
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.105 + (i % 2) * 0.015, 12, 10),
      boaMat,
    );
    puff.position.set(Math.sin(t) * 0.37, 1.46 - Math.abs(Math.cos(t)) * 0.04, -Math.cos(t) * 0.28 - 0.03);
    puff.castShadow = true;
    boaGroup.add(puff);
  }
  g.add(boaGroup);

  // Шея и голова (группа head поворачивается к цели!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.22, 14), skinMat);
  neck.position.y = 1.63;
  g.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 1.88, 0);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.245, 22, 18), skinMat);
  skull.scale.set(0.95, 1.08, 0.96);
  skull.castShadow = true;
  head.add(skull);

  // Глаза + ресницы + алые губы
  const eyeMat = mat("#161318", { roughness: 0.15, metalness: 0.3 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat);
    eye.position.set(sx * 0.085, 0.03, 0.215);
    head.add(eye);
    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), mat("#ffffff", { emissive: 0xffffff, emissiveIntensity: 0.5 }));
    sparkle.position.set(sx * 0.095, 0.04, 0.242);
    head.add(sparkle);
    // Серьга-капля
    const earring = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), accentMat);
    earring.position.set(sx * 0.235, -0.07, 0.02);
    head.add(earring);
  }
  const lips = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), lipMat);
  lips.scale.set(1.4, 0.55, 0.65);
  lips.position.set(0, -0.09, 0.222);
  head.add(lips);

  // Причёска
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.262, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  cap.position.set(0, 0.04, -0.015);
  cap.castShadow = true;
  head.add(cap);

  if (av.hairStyle === "waves") {
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const lock = new THREE.Mesh(new THREE.SphereGeometry(0.115 - k * 0.012, 12, 10), hairMat);
        lock.scale.set(0.85, 1.35, 0.9);
        lock.position.set(sx * (0.21 + k * 0.02), -0.02 - k * 0.14, -0.05 - k * 0.02);
        lock.castShadow = true;
        head.add(lock);
      }
    }
    const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.27, 0.42, 14), hairMat);
    backHair.position.set(0, -0.17, -0.1);
    head.add(backHair);
  } else if (av.hairStyle === "bob") {
    const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.28, 0.28, 18), hairMat);
    bob.position.set(0, -0.06, -0.04);
    head.add(bob);
    // Перо кабаре в причёске
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 8), accentMat);
    feather.position.set(0.18, 0.27, 0.05);
    feather.rotation.z = -0.45;
    head.add(feather);
  } else {
    // Высокая ретро-причёска + диадема
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), hairMat);
    bun.position.set(0, 0.27, -0.06);
    bun.castShadow = true;
    head.add(bun);
    const tiara = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 20, Math.PI), accentMat);
    tiara.position.set(0, 0.2, 0.09);
    tiara.rotation.x = -0.35;
    head.add(tiara);
  }

  g.add(head);

  // Руки в вечерних перчатках (правая рука поднимается при голосовании!)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.38, 0.02);
  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.34, 6, 10), gloveMat);
  lUpper.position.set(-0.04, -0.2, 0.08);
  lUpper.rotation.z = 0.22;
  lUpper.rotation.x = -0.35;
  leftArm.add(lUpper);
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.38, 0.02);
  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.34, 6, 10), gloveMat);
  rUpper.position.set(0.04, -0.2, 0.08);
  rUpper.rotation.z = -0.22;
  rUpper.rotation.x = -0.35;
  rightArm.add(rUpper);
  g.add(rightArm);

  return { group: g, head, rightArm, leftArm };
}

// Сборка классического 3D нуар-героя (пиджак/тренч, галстук, федора)
function buildNoirMesh(av) {
  const g = new THREE.Group();
  const skinMat = mat(av.skin, { roughness: 0.54, metalness: 0.04 });
  const suitMat = mat(av.suit, { roughness: 0.65, metalness: 0.08 });
  const shirtMat = mat(av.shirt, { roughness: 0.6 });
  const tieMat = mat(av.tie, { roughness: 0.35, metalness: 0.15 });
  const hatMat = mat(av.hat, { roughness: 0.72 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 1.48, 18), suitMat);
  torso.position.y = 0.74;
  torso.castShadow = true;
  torso.receiveShadow = true;
  g.add(torso);

  // Рубашка + галстук
  const shirt = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42, 4), shirtMat);
  shirt.rotation.x = Math.PI;
  shirt.rotation.y = Math.PI / 4;
  shirt.position.set(0, 1.28, 0.28);
  g.add(shirt);

  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.38, 0.04), tieMat);
  tie.position.set(0, 1.22, 0.36);
  g.add(tie);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 12), skinMat);
  neck.position.y = 1.56;
  g.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 1.84, 0);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.255, 20, 16), skinMat);
  skull.scale.set(0.98, 1.06, 0.98);
  skull.castShadow = true;
  head.add(skull);

  // Стильные тёмные очки / глаза
  const glassMat = mat("#111318", { roughness: 0.12, metalness: 0.65 });
  for (const sx of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.04), glassMat);
    lens.position.set(sx * 0.085, 0.03, 0.235);
    head.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.03), mat("#d4a656", { metalness: 0.8 }));
  bridge.position.set(0, 0.04, 0.24);
  head.add(bridge);

  // Классическая шляпа-федора
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.035, 24), hatMat);
  brim.position.set(0, 0.18, 0.01);
  brim.rotation.x = 0.08;
  brim.castShadow = true;
  head.add(brim);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.26, 0.22, 20), hatMat);
  crown.position.set(0, 0.29, -0.01);
  crown.rotation.x = 0.08;
  crown.castShadow = true;
  head.add(crown);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.258, 0.262, 0.05, 20), tieMat);
  band.position.set(0, 0.21, -0.005);
  band.rotation.x = 0.08;
  head.add(band);

  g.add(head);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.43, 1.32, 0.02);
  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.36, 6, 10), suitMat);
  lUpper.position.set(-0.04, -0.2, 0.1);
  lUpper.rotation.z = 0.18;
  lUpper.rotation.x = -0.35;
  leftArm.add(lUpper);
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.43, 1.32, 0.02);
  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.36, 6, 10), suitMat);
  rUpper.position.set(0.04, -0.2, 0.1);
  rUpper.rotation.z = -0.18;
  rUpper.rotation.x = -0.35;
  rightArm.add(rUpper);
  g.add(rightArm);

  return { group: g, head, rightArm, leftArm };
}

function buildChair() {
  const g = new THREE.Group();
  const wood = mat("#3b2316", { roughness: 0.45, metalness: 0.12 });
  const velvet = mat("#591c27", { roughness: 0.8 });
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 1.25, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84), velvet);
  back.position.set(0, 0.72, -0.15);
  back.rotation.y = Math.PI;
  back.castShadow = true;
  g.add(back);

  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 8, 16, Math.PI * 0.84), wood);
  trim.rotation.x = Math.PI / 2;
  trim.rotation.z = Math.PI * 0.58;
  trim.position.set(0, 1.34, -0.15);
  g.add(trim);
  return g;
}

export function createMafiaScene(container, { onSelect, onHover } = {}) {
  const canvas = document.createElement("canvas");
  canvas.className = "mafia-canvas";
  container.appendChild(canvas);

  const overlay = document.createElement("div");
  overlay.className = "scene-labels";
  container.appendChild(overlay);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch {
    canvas.remove();
    return {
      ok: false,
      update() {},
      setPhase() {},
      destroy() { overlay.remove(); },
    };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#130e14");
  scene.fog = new THREE.FogExp2("#130e14", 0.042);

  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 60);
  let camYaw = 0.25;
  let camPitch = 0.54;
  let camDist = 11.2;
  let targetYaw = camYaw;
  let targetPitch = camPitch;
  let targetDist = camDist;

  // Освещение (плавно меняется между Днём и Ночью)
  const ambient = new THREE.AmbientLight("#ffe8cc", 0.58);
  scene.add(ambient);

  const hemi = new THREE.HemisphereLight("#ffdba8", "#1a1420", 0.52);
  scene.add(hemi);

  const mainSpot = new THREE.SpotLight("#ffdfaa", 68, 28, Math.PI * 0.34, 0.55, 1.35);
  mainSpot.position.set(0, 9.2, 0.2);
  mainSpot.castShadow = true;
  mainSpot.shadow.mapSize.set(1024, 1024);
  mainSpot.shadow.bias = -0.0005;
  scene.add(mainSpot);

  const rimLight = new THREE.PointLight("#e84266", 12, 22, 1.4);
  rimLight.position.set(-6.5, 4.5, -5.5);
  scene.add(rimLight);

  const coolFill = new THREE.PointLight("#4b7be8", 9, 22, 1.4);
  coolFill.position.set(6.5, 4.0, 5.5);
  scene.add(coolFill);

  // Пол клуба + тёмные колонны
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(18, 48),
    mat("#1b1419", { roughness: 0.85, metalness: 0.05 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.25;
  floor.receiveShadow = true;
  scene.add(floor);

  const pillarMat = mat("#231820", { roughness: 0.72 });
  const goldMat = mat("#d9ad5b", { roughness: 0.26, metalness: 0.82 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 9, 14), pillarMat);
    p.position.set(Math.cos(a) * 11.5, 3.2, Math.sin(a) * 11.5);
    scene.add(p);
  }

  // Главный 3D-стол
  const tableGroup = new THREE.Group();
  const basePedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.65, 1.25, 24),
    mat("#381f14", { roughness: 0.42, metalness: 0.14 }),
  );
  basePedestal.position.y = -0.62;
  basePedestal.castShadow = true;
  basePedestal.receiveShadow = true;
  tableGroup.add(basePedestal);

  const woodRim = new THREE.Mesh(
    new THREE.CylinderGeometry(TABLE_RADIUS + 0.24, TABLE_RADIUS + 0.18, 0.24, 48),
    mat("#4a2818", { roughness: 0.36, metalness: 0.18 }),
  );
  woodRim.position.y = 0.02;
  woodRim.castShadow = true;
  woodRim.receiveShadow = true;
  tableGroup.add(woodRim);

  const brassTrim = new THREE.Mesh(
    new THREE.TorusGeometry(TABLE_RADIUS + 0.23, 0.04, 12, 64),
    goldMat,
  );
  brassTrim.rotation.x = Math.PI / 2;
  brassTrim.position.y = 0.11;
  tableGroup.add(brassTrim);

  const felt = new THREE.Mesh(
    new THREE.CylinderGeometry(TABLE_RADIUS, TABLE_RADIUS, 0.06, 48),
    mat("#144d3c", { roughness: 0.86, metalness: 0.03 }),
  );
  felt.position.y = 0.13;
  felt.receiveShadow = true;
  tableGroup.add(felt);

  const innerGoldRing = new THREE.Mesh(
    new THREE.RingGeometry(TABLE_RADIUS - 0.55, TABLE_RADIUS - 0.5, 64),
    mat("#d9ad5b", { roughness: 0.35, metalness: 0.65 }),
  );
  innerGoldRing.rotation.x = -Math.PI / 2;
  innerGoldRing.position.y = 0.165;
  tableGroup.add(innerGoldRing);

  // Реквизит в центре стола: веер карт, свечи, бокалы, пепельница
  const cardMat = mat("#f4eedc", { roughness: 0.5 });
  const cardBackMat = mat("#9e2234", { roughness: 0.45 });
  for (let i = 0; i < 6; i++) {
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.014, 0.46), i % 2 ? cardMat : cardBackMat);
    const a = i * 0.52;
    card.position.set(Math.cos(a) * 0.38, 0.175 + i * 0.004, Math.sin(a) * 0.38);
    card.rotation.y = a + 0.6;
    card.castShadow = true;
    tableGroup.add(card);
  }

  // Свеча с мерцающим пламенем
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.34, 16), mat("#f5ebd6", { roughness: 0.7 }));
  candle.position.set(0.65, 0.33, -0.45);
  candle.castShadow = true;
  tableGroup.add(candle);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.045, 0.13, 10),
    mat("#ffb84d", { emissive: 0xff8c24, emissiveIntensity: 2.2 }),
  );
  flame.position.set(0.65, 0.56, -0.45);
  tableGroup.add(flame);

  const candleLight = new THREE.PointLight("#ff9b3d", 5, 6.5, 1.8);
  candleLight.position.set(0.65, 0.72, -0.45);
  tableGroup.add(candleLight);

  // Бокалы виски
  const glassMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.38,
  });
  const whiskeyMat = mat("#b86b24", { roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.85 });
  for (const [gx, gz] of [[-0.85, 0.45], [0.95, 0.65]]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.22, 16), glassMat);
    cup.position.set(gx, 0.27, gz);
    tableGroup.add(cup);
    const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.085, 0.11, 14), whiskeyMat);
    liq.position.set(gx, 0.22, gz);
    tableGroup.add(liq);
  }

  // Подвесная лампа и мягкий конус света
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 0.55, 24, 1, true),
    mat("#174736", { roughness: 0.35, metalness: 0.2 }),
  );
  shade.position.set(0, 6.2, 0);
  tableGroup.add(shade);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 14, 12),
    mat("#fff0c4", { emissive: 0xffd27d, emissiveIntensity: 2.0 }),
  );
  bulb.position.set(0, 5.95, 0);
  tableGroup.add(bulb);

  const lightCone = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 6.2, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: "#ffd99a",
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  lightCone.position.set(0, 3.0, 0);
  tableGroup.add(lightCone);

  scene.add(tableGroup);

  // Плавающие пылинки / дымок в свете лампы
  const dustCount = 55;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 4.4;
    dustPositions[i * 3] = Math.cos(a) * r;
    dustPositions[i * 3 + 1] = 0.4 + Math.random() * 4.8;
    dustPositions[i * 3 + 2] = Math.sin(a) * r;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: "#ffe7bd", size: 0.075, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  scene.add(dustPoints);

  // Динамические группы для игроков и лучей голосования
  const seatsGroup = new THREE.Group();
  scene.add(seatsGroup);
  const beamsGroup = new THREE.Group();
  scene.add(beamsGroup);

  let seatEntries = []; // { id, player, root, model, ring, hitMesh, labelEl, angle, pos }
  let lastSeatSignature = "";
  let hoveredId = null;
  let currentState = null;
  let currentPhase = "day";
  let speakingMap = new Map(); // playerId -> { text, until }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tmpVec = new THREE.Vector3();

  function clearSeats() {
    while (seatsGroup.children.length) seatsGroup.remove(seatsGroup.children[0]);
    overlay.innerHTML = "";
    seatEntries = [];
  }

  function rebuildSeats(players, youId) {
    clearSeats();
    const n = players.length;
    if (!n) return;

    // Разворачиваем стол так, чтобы сам игрок сидел ближе к камере (внизу)
    const youIndex = Math.max(0, players.findIndex((p) => p.id === youId));

    players.forEach((p, idx) => {
      const rel = (idx - youIndex + n) % n;
      const angle = (rel / n) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(angle) * SEAT_RADIUS;
      const z = Math.sin(angle) * SEAT_RADIUS;

      const root = new THREE.Group();
      root.position.set(x, -0.78, z);
      root.lookAt(0, -0.78, 0);

      const chair = buildChair();
      chair.position.set(0, 0, -0.18);
      root.add(chair);

      const av = AVATARS[p.avatar % AVATARS.length] || AVATARS[0];
      const model = av.style === "diva" ? buildDivaMesh(av) : buildNoirMesh(av);
      root.add(model.group);

      // Подсветка места (кольцо на столе перед игроком)
      const ringMat = new THREE.MeshBasicMaterial({
        color: "#e6be6c",
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 28), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.96, 1.32);
      root.add(ring);

      // Невидимый хитбокс для удобного клика и наведения
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.72, 2.5, 12),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.set(0, 1.25, 0);
      hitMesh.userData.playerId = p.id;
      root.add(hitMesh);

      seatsGroup.add(root);

      const labelEl = document.createElement("button");
      labelEl.type = "button";
      labelEl.className = "seat-tag";
      labelEl.dataset.pid = p.id;
      labelEl.addEventListener("click", () => onSelect?.(p.id));
      labelEl.addEventListener("mouseenter", () => {
        hoveredId = p.id;
        onHover?.(p.id);
      });
      labelEl.addEventListener("mouseleave", () => {
        if (hoveredId === p.id) hoveredId = null;
        onHover?.(null);
      });
      overlay.appendChild(labelEl);

      seatEntries.push({
        id: p.id,
        player: p,
        root,
        model,
        ring,
        ringMat,
        hitMesh,
        labelEl,
        angle,
        x,
        z,
      });
    });
  }

  function rebuildBeams(votes, mafiaPicks) {
    while (beamsGroup.children.length) beamsGroup.remove(beamsGroup.children[0]);
    const posById = new Map(seatEntries.map((s) => [s.id, new THREE.Vector3(s.x * 0.72, 0.35, s.z * 0.72)]));

    const drawPairs = (pairs, color) => {
      for (const [fromId, toId] of Object.entries(pairs || {})) {
        if (!toId || toId === "skip") continue;
        const a = posById.get(fromId);
        const b = posById.get(toId);
        if (!a || !b) continue;
        const mid = a.clone().add(b).multiplyScalar(0.5);
        mid.y = 1.25;
        const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 20, 0.032, 6, false),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78 }),
        );
        beamsGroup.add(tube);
      }
    };

    drawPairs(votes, "#f0b84b");
    drawPairs(mafiaPicks, "#e63946");
  }

  function update(state) {
    currentState = state;
    if (!state) return;
    currentPhase = state.phase || "day";

    const sig = state.players.map((p) => `${p.id}:${p.avatar}`).join("|") + "::" + (state.you?.id || "");
    if (sig !== lastSeatSignature) {
      lastSeatSignature = sig;
      rebuildSeats(state.players, state.you?.id);
    }

    // Обновляем свежие реплики над головами
    const now = Date.now();
    for (const m of (state.chat || []).slice(-6)) {
      if (!m.system && m.from && now - m.time < 7500) {
        speakingMap.set(m.from, { text: m.text, until: m.time + 7500 });
      }
    }

    // Считаем голоса за каждого
    const voteCounts = {};
    for (const v of Object.values(state.votes || {})) {
      if (v && v !== "skip") voteCounts[v] = (voteCounts[v] || 0) + 1;
    }

    const you = state.you;
    const validTargets = new Set(
      state.phase === "night"
        ? you?.validNightTargets || []
        : state.phase === "vote" && you?.alive
          ? state.players.filter((p) => p.alive && p.id !== you.id).map((p) => p.id)
          : [],
    );
    const chosenId = state.phase === "night" ? you?.nightTarget : state.phase === "vote" ? you?.vote : null;

    for (const entry of seatEntries) {
      const p = state.players.find((x) => x.id === entry.id);
      if (!p) continue;
      entry.player = p;

      const isYou = you?.id === p.id;
      const isSelectable = validTargets.has(p.id);
      const isChosen = chosenId === p.id;
      const vCount = voteCounts[p.id] || 0;
      const roleInfo = p.role ? ROLES[p.role] : null;
      const sp = speakingMap.get(p.id);
      const speech = sp && sp.until > now ? sp.text : "";

      entry.labelEl.className =
        "seat-tag" +
        (isYou ? " is-you" : "") +
        (!p.alive ? " is-dead" : "") +
        (isSelectable ? " is-target" : "") +
        (isChosen ? " is-chosen" : "");

      const roleBadge = roleInfo
        ? `<span class="st-role" style="--rc:${roleInfo.color}">${roleInfo.icon} ${roleInfo.short}</span>`
        : !p.alive
          ? `<span class="st-dead">Выбыл</span>`
          : "";
      const voteBadge = vCount > 0 ? `<span class="st-votes">🎯 ${vCount}</span>` : "";
      const bubble = speech ? `<span class="st-bubble">${esc(speech)}</span>` : "";

      entry.labelEl.innerHTML =
        bubble +
        `<span class="st-card">` +
        `<span class="st-name">${esc(p.name)}${isYou ? " <em>(вы)</em>" : ""}</span>` +
        roleBadge +
        voteBadge +
        `</span>`;
    }

    rebuildBeams(state.votes, state.mafiaNightPicks);
  }

  // Управление камерой (drag + wheel) и клики по 3D-персонажам
  let dragging = false;
  let moved = false;
  let lastX = 0;
  let lastY = 0;

  function onPointerDown(e) {
    dragging = true;
    moved = false;
    lastX = e.clientX;
    lastY = e.clientY;
  }
  function onPointerMove(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    if (dragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      targetYaw -= dx * 0.0065;
      targetPitch = Math.max(0.24, Math.min(1.05, targetPitch + dy * 0.005));
      lastX = e.clientX;
      lastY = e.clientY;
      return;
    }

    // Raycast hover
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(seatEntries.map((s) => s.hitMesh), false);
    const hitId = hits[0]?.object?.userData?.playerId || null;
    if (hitId !== hoveredId) {
      hoveredId = hitId;
      canvas.style.cursor = hitId ? "pointer" : "grab";
      onHover?.(hitId);
    }
  }
  function onPointerUp() {
    if (dragging && !moved && hoveredId) {
      onSelect?.(hoveredId);
    }
    dragging = false;
  }
  function onWheel(e) {
    e.preventDefault();
    targetDist = Math.max(7.2, Math.min(15.5, targetDist + e.deltaY * 0.006));
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  function resize() {
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 420;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // Целевые цвета освещения для Дня и Ночи
  const dayBg = new THREE.Color("#1f1618");
  const nightBg = new THREE.Color("#0b0d17");
  const daySpot = new THREE.Color("#ffe0ad");
  const nightSpot = new THREE.Color("#6e91e8");
  const dayRim = new THREE.Color("#f08a4b");
  const nightRim = new THREE.Color("#e82c4d");

  let rafId = 0;
  let t0 = performance.now();

  function animate(nowMs) {
    rafId = requestAnimationFrame(animate);
    const t = (nowMs - t0) * 0.001;
    const isNight = currentPhase === "night";

    // Плавная смена освещения День / Ночь
    scene.background.lerp(isNight ? nightBg : dayBg, 0.04);
    scene.fog.color.copy(scene.background);
    mainSpot.color.lerp(isNight ? nightSpot : daySpot, 0.04);
    mainSpot.intensity += ((isNight ? 36 : 74) - mainSpot.intensity) * 0.05;
    ambient.intensity += ((isNight ? 0.34 : 0.66) - ambient.intensity) * 0.05;
    rimLight.color.lerp(isNight ? nightRim : dayRim, 0.04);
    rimLight.intensity += ((isNight ? 20 : 10) - rimLight.intensity) * 0.05;
    lightCone.material.opacity += ((isNight ? 0.075 : 0.042) - lightCone.material.opacity) * 0.05;

    // Мерцание свечи
    const flick = 1 + Math.sin(t * 11) * 0.08 + Math.cos(t * 17) * 0.05;
    candleLight.intensity = 4.6 * flick;
    flame.scale.set(1, flick, 1);

    // Плавный дрейф пылинок
    const posAttr = dustGeo.getAttribute("position");
    for (let i = 0; i < dustCount; i++) {
      let y = posAttr.getY(i) + 0.004;
      if (y > 5.4) y = 0.4;
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;

    // Плавное движение камеры
    const idleYaw = dragging ? 0 : Math.sin(t * 0.18) * 0.06;
    camYaw += (targetYaw + idleYaw - camYaw) * 0.08;
    camPitch += (targetPitch - camPitch) * 0.08;
    camDist += (targetDist - camDist) * 0.08;

    camera.position.set(
      Math.sin(camYaw) * Math.cos(camPitch) * camDist,
      Math.sin(camPitch) * camDist + 1.2,
      Math.cos(camYaw) * Math.cos(camPitch) * camDist,
    );
    camera.lookAt(0, 0.55, 0);

    // Анимация 3D-персонажей + проекция 2D-табличек
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 420;
    const you = currentState?.you;
    const validTargets = new Set(
      currentState?.phase === "night"
        ? you?.validNightTargets || []
        : currentState?.phase === "vote" && you?.alive
          ? (currentState?.players || []).filter((p) => p.alive && p.id !== you.id).map((p) => p.id)
          : [],
    );
    const chosenId =
      currentState?.phase === "night" ? you?.nightTarget : currentState?.phase === "vote" ? you?.vote : null;

    for (let i = 0; i < seatEntries.length; i++) {
      const s = seatEntries[i];
      const alive = s.player?.alive !== false;
      const isHovered = hoveredId === s.id;
      const isChosen = chosenId === s.id;
      const isTarget = validTargets.has(s.id);
      const sp = speakingMap.get(s.id);
      const isSpeaking = sp && sp.until > Date.now();
      const votedFor = currentState?.votes?.[s.id];

      // Живое дыхание / наклон головы / выбывание
      if (alive) {
        s.model.group.rotation.x += (0 - s.model.group.rotation.x) * 0.08;
        s.model.group.position.y = Math.sin(t * 2.1 + i * 1.3) * 0.025;
        s.model.head.rotation.y = Math.sin(t * 0.9 + i * 2.1) * 0.14;
        s.model.head.rotation.x = isSpeaking ? Math.sin(t * 8) * 0.08 : 0;
        // Поднимаем правую руку, если игрок проголосовал или говорит!
        const raiseArm = votedFor && votedFor !== "skip" ? -1.15 : isSpeaking ? -0.45 + Math.sin(t * 6) * 0.18 : 0;
        s.model.rightArm.rotation.x += (raiseArm - s.model.rightArm.rotation.x) * 0.12;
      } else {
        // Выбывший персонаж картинно склоняется на стол
        s.model.group.rotation.x += (0.85 - s.model.group.rotation.x) * 0.06;
        s.model.group.position.y += (-0.22 - s.model.group.position.y) * 0.06;
      }

      // Кольцо выбора на столе
      if (isChosen) {
        s.ringMat.color.set(isNight ? "#ff3b6b" : "#f5c451");
        s.ringMat.opacity = 0.85 + Math.sin(t * 6) * 0.15;
        s.ring.scale.setScalar(1.08 + Math.sin(t * 5) * 0.05);
      } else if (isHovered && isTarget) {
        s.ringMat.color.set("#ffe082");
        s.ringMat.opacity = 0.78;
        s.ring.scale.setScalar(1.1);
      } else if (isTarget) {
        s.ringMat.color.set(isNight ? "#e8508c" : "#d9ad5b");
        s.ringMat.opacity = 0.32 + Math.sin(t * 3 + i) * 0.12;
        s.ring.scale.setScalar(1);
      } else {
        s.ringMat.opacity = alive ? 0.1 : 0.03;
        s.ring.scale.setScalar(1);
      }

      // Проецируем позицию над головой в экранные координаты для HTML-таблички
      tmpVec.set(s.x, alive ? 1.72 : 0.65, s.z);
      tmpVec.project(camera);
      const visible = tmpVec.z < 1;
      if (visible) {
        const sx = (tmpVec.x * 0.5 + 0.5) * w;
        const sy = (-tmpVec.y * 0.5 + 0.5) * h;
        s.labelEl.style.display = "";
        s.labelEl.style.transform = `translate(-50%, -100%) translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
        s.labelEl.style.zIndex = String(Math.round((1 - tmpVec.z) * 1000));
      } else {
        s.labelEl.style.display = "none";
      }
    }

    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(animate);

  return {
    ok: true,
    update,
    resetCamera() {
      targetYaw = 0.25;
      targetPitch = 0.54;
      targetDist = 11.2;
    },
    destroy() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      renderer.dispose();
      canvas.remove();
      overlay.remove();
    },
  };
}

function esc(s) {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}
