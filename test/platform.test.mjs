import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "../server.mjs";

test("platform routes, redirects, and both game APIs work end-to-end", async (t) => {
  const dataDir = await mkdtemp(join(tmpdir(), "lc-games-test-"));
  const { server, close } = await createServer({ dataDir });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  t.after(async () => {
    await close();
    await rm(dataDir, { recursive: true, force: true });
  });

  // Hub page
  const hub = await fetch(`${base}/`);
  assert.equal(hub.status, 200);
  const hubHtml = await hub.text();
  assert.match(hubHtml, /Los Cerezos Games/);

  // Legacy Слопопопия redirects
  const roomRedirect = await fetch(`${base}/?room=ABCD2345`, { redirect: "manual" });
  assert.equal(roomRedirect.status, 302);
  assert.equal(roomRedirect.headers.get("location"), "/monopoly/?room=ABCD2345");

  const labRedirect = await fetch(`${base}/?lab=rent`, { redirect: "manual" });
  assert.equal(labRedirect.status, 302);
  assert.equal(labRedirect.headers.get("location"), "/monopoly/?lab=rent");

  // Platform APIs
  const gamesRes = await fetch(`${base}/api/games`);
  assert.equal(gamesRes.status, 200);
  const { games } = await gamesRes.json();
  const slugs = games.map((g) => g.slug);
  for (const core of ["monopoly", "flip", "mafia", "rasp"]) {
    assert.ok(slugs.includes(core), `core game "${core}" should be registered`);
  }

  // Every registered game (including newly added ones) must redirect /<slug> -> /<slug>/ and serve HTML
  for (const g of games) {
    const redir = await fetch(`${base}/${g.slug}`, { redirect: "manual" });
    assert.equal(redir.status, 302, `expected 302 for /${g.slug}`);
    assert.equal(redir.headers.get("location"), `/${g.slug}/`);
    const page = await fetch(`${base}/${g.slug}/`);
    assert.equal(page.status, 200, `expected 200 for /${g.slug}/`);
    assert.match(await page.text(), /<!doctype html>/i);
  }

  const healthRes = await fetch(`${base}/api/health`);
  assert.equal(healthRes.status, 200);
  assert.equal((await healthRes.json()).ok, true);

  // Shared platform assets
  for (const p of ["/platform/nav.mjs", "/platform/nav.css", "/platform/theme.mjs", "/platform/favicon.svg"]) {
    const r = await fetch(`${base}${p}`);
    assert.equal(r.status, 200, `expected 200 for ${p}`);
  }

  // Monopoly routes & assets
  const monoNoSlash = await fetch(`${base}/monopoly`, { redirect: "manual" });
  assert.equal(monoNoSlash.status, 302);
  assert.equal(monoNoSlash.headers.get("location"), "/monopoly/");

  const monoHtml = await (await fetch(`${base}/monopoly/`)).text();
  assert.match(monoHtml, /\/monopoly\/table\.mjs/);
  assert.match(monoHtml, /\/platform\/nav\.mjs/);

  for (const asset of [
    "/monopoly/moscow.webp",
    "/monopoly/miniatures/house.webp",
    "/monopoly/streets/1.webp",
    "/monopoly/audio/dice.wav",
  ]) {
    const r = await fetch(`${base}${asset}`);
    assert.equal(r.status, 200, `expected 200 for ${asset}`);
  }

  // Monopoly room creation API
  const monoCreate = await fetch(`${base}/api/table`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: base,
      Authorization: "Bearer " + "a".repeat(48),
    },
    body: JSON.stringify({ action: "create", name: "Игрок", token: 0, color: 0 }),
  });
  assert.equal(monoCreate.status, 201);
  const monoRoom = await monoCreate.json();
  assert.ok(monoRoom.code, "Monopoly room code should be returned");

  // Flip routes & assets
  const flipNoSlash = await fetch(`${base}/flip`, { redirect: "manual" });
  assert.equal(flipNoSlash.status, 302);
  assert.equal(flipNoSlash.headers.get("location"), "/flip/");

  const flipHtml = await (await fetch(`${base}/flip/`)).text();
  assert.match(flipHtml, /flip-app\.mjs/);
  assert.match(flipHtml, /\/platform\/nav\.mjs/);

  const flipCss = await fetch(`${base}/flip/flip.css`);
  assert.equal(flipCss.status, 200);

  const flipMusic = await fetch(`${base}/flip/sounds/music.mp3`, { method: "HEAD" });
  assert.equal(flipMusic.status, 200);

  // Flip room creation API
  const flipCreate = await fetch(`${base}/api/flip`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + "b".repeat(32),
    },
    body: JSON.stringify({ action: "create", name: "Кореш" }),
  });
  assert.ok(flipCreate.status === 200 || flipCreate.status === 201);
  const flipRoom = await flipCreate.json();
  assert.ok(flipRoom.room || flipRoom.code, "Flip room code should be returned");

  // Rasp routes, assets & room creation API
  const raspNoSlash = await fetch(`${base}/rasp`, { redirect: "manual" });
  assert.equal(raspNoSlash.status, 302);
  assert.equal(raspNoSlash.headers.get("location"), "/rasp/");

  const raspHtml = await (await fetch(`${base}/rasp/`)).text();
  assert.match(raspHtml, /rasp-app\.mjs/);
  assert.match(raspHtml, /\/platform\/nav\.mjs/);

  const raspSound = await fetch(`${base}/rasp/sounds/start.mp3`, { method: "HEAD" });
  assert.equal(raspSound.status, 200);

  const raspCreate = await fetch(`${base}/api/rasp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + "c".repeat(32),
    },
    body: JSON.stringify({ action: "create", name: "Кореш" }),
  });
  assert.ok(raspCreate.status === 200 || raspCreate.status === 201);
  const raspRoom = await raspCreate.json();
  assert.ok(raspRoom.room || raspRoom.code, "Rasp room code should be returned");

  // Mafia 3D routes, Three.js bundle & room creation API
  const mafiaNoSlash = await fetch(`${base}/mafia`, { redirect: "manual" });
  assert.equal(mafiaNoSlash.status, 302);
  assert.equal(mafiaNoSlash.headers.get("location"), "/mafia/");

  const mafiaHtml = await (await fetch(`${base}/mafia/`)).text();
  assert.match(mafiaHtml, /mafia-app\.mjs/);
  assert.match(mafiaHtml, /\/platform\/nav\.mjs/);

  const threeMod = await fetch(`${base}/mafia/vendor/three.module.min.js`, { method: "HEAD" });
  assert.equal(threeMod.status, 200);

  const mafiaCreate = await fetch(`${base}/api/mafia`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "create", name: "Дон", avatar: 0 }),
  });
  assert.equal(mafiaCreate.status, 201);
  const mafiaRoom = await mafiaCreate.json();
  assert.ok(mafiaRoom.room && mafiaRoom.key, "Mafia room and key should be returned");

  // Path traversal protection
  const traversal = await fetch(`${base}/platform/%2e%2e/server.mjs`);
  assert.ok(traversal.status === 403 || traversal.status === 404);
});
