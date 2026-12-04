const encoder = new TextEncoder();
const rounds = 100000,
  sessionAge = 30 * 86400,
  cookieName = "slopo_session";
const hex = (buffer) =>
  Array.from(new Uint8Array(buffer), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const digest = async (value) =>
  hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
async function verifier(password, salt, iterations) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bytes = Uint8Array.from(salt.match(/../g), (pair) =>
    parseInt(pair, 16),
  );
  return hex(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: bytes, iterations },
      key,
      256,
    ),
  );
}
function equalDigest(a, b) {
  let difference = a.length ^ b.length;
  for (let i = 0; i < a.length; i++)
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
const tokenFor = (req) =>
  (req.headers.get("cookie") || "")
    .split(/;\s*/)
    .find((p) => p.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1) || "";
const stamp = () => Math.floor(Date.now() / 1000);
function cookie(req, token, age) {
  return (
    cookieName +
    "=" +
    token +
    "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
    age +
    (new URL(req.url).protocol === "https:" ? "; Secure" : "")
  );
}
const reply = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", ...headers },
  });
export function sameOrigin(req) {
  const origin = req.headers.get("Origin");
  return (
    (!origin || origin === new URL(req.url).origin) &&
    req.headers.get("Sec-Fetch-Site") !== "cross-site"
  );
}
export async function signedIn(req, sql) {
  const token = tokenFor(req);
  if (!sql || !/^[0-9a-f]{64}$/.test(token)) return null;
  return sql.one(
    "SELECT a.id,a.login,a.seat_key AS seatKey FROM account_sessions s JOIN accounts a ON a.id=s.account_id WHERE s.digest=? AND s.expires>?",
    [await digest(token), stamp()],
  );
}
export async function accountRequest(req, sql) {
  const url = new URL(req.url);
  if (req.method === "GET") {
    const view = url.searchParams.get("view");
    if (view === "lobbies") return reply({ rooms: await sql.lobbies() });
    const user = await signedIn(req, sql);
    if (view === "games") {
      if (!user)
        return reply({ error: "Войдите, чтобы открыть историю партий." }, 401);
      const offset = Number(url.searchParams.get("offset") || 0);
      if (!Number.isSafeInteger(offset) || offset < 0)
        return reply({ error: "Некорректная страница." }, 400);
      return reply(await sql.history(user.id, offset));
    }
    return reply({ user: user ? { login: user.login } : null });
  }
  if (req.method !== "POST" || !sameOrigin(req))
    return reply({ error: "Запрос отклонён." }, 403);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return reply({ error: "Нужен JSON." }, 415);
  const raw = await req.text();
  if (raw.length > 1800)
    return reply({ error: "Слишком большой запрос." }, 413);
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return reply({ error: "Некорректные данные." }, 400);
  }
  if (!input || typeof input !== "object")
    return reply({ error: "Некорректные данные." }, 400);
  const action = input.action;
  if (action === "logout") {
    await sql.run("DELETE FROM account_sessions WHERE digest=?", [
      await digest(tokenFor(req)),
    ]);
    return reply({ user: null }, 200, { "Set-Cookie": cookie(req, "", 0) });
  }
  if (action !== "login" && action !== "register")
    return reply({ error: "Неизвестное действие." }, 400);
  if (typeof input.login !== "string" || typeof input.password !== "string")
    return reply({ error: "Введите логин и пароль." }, 400);
  const login = input.login.trim().normalize("NFKC"),
    handle = login.toLowerCase(),
    password = input.password;
  if (
    !login ||
    login.length > 32 ||
    /[\u0000-\u001f\u007f]/.test(login) ||
    !password ||
    password.length > 512
  )
    return reply(
      {
        error:
          "Введите логин до 32 символов и непустой пароль до 512 символов.",
      },
      400,
    );
  const now = stamp(),
    bucket = await digest(action + "|" + handle);
  await sql.run("DELETE FROM login_attempts WHERE expires<=?", [now]);
  const tries = await sql.one(
    "INSERT INTO login_attempts(bucket,attempts,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts",
    [bucket, now + 600],
  );
  if (tries.attempts > 10)
    return reply(
      { error: "Слишком много попыток. Попробуйте через 10 минут." },
      429,
    );
  let account = await sql.one(
    "SELECT id,login,salt,verifier,rounds FROM accounts WHERE handle=?",
    [handle],
  );
  if (action === "register") {
    if (account) return reply({ error: "Этот логин уже занят." }, 409);
    const salt = random(16),
      id = crypto.randomUUID();
    const changed = await sql.run(
      "INSERT INTO accounts(id,handle,login,salt,verifier,rounds,seat_key) VALUES(?,?,?,?,?,?,?) ON CONFLICT(handle) DO NOTHING",
      [
        id,
        handle,
        login,
        salt,
        await verifier(password, salt, rounds),
        rounds,
        random(32),
      ],
    );
    if (!changed) return reply({ error: "Этот логин уже занят." }, 409);
    account = { id, login };
  } else {
    const calculated = await verifier(
      password,
      account?.salt || "00".repeat(16),
      account?.rounds || rounds,
    );
    if (
      !equalDigest(calculated, account?.verifier || "0".repeat(64)) ||
      !account
    )
      return reply({ error: "Неверный логин или пароль." }, 401);
  }
  const token = random(32);
  await sql.batch([
    ["DELETE FROM login_attempts WHERE bucket=?", [bucket]],
    [
      "DELETE FROM account_sessions WHERE expires<=? OR digest=?",
      [now, await digest(tokenFor(req))],
    ],
    [
      "INSERT INTO account_sessions(digest,account_id,expires) VALUES(?,?,?)",
      [await digest(token), account.id, now + sessionAge],
    ],
  ]);
  return reply(
    { user: { login: account.login } },
    action === "register" ? 201 : 200,
    { "Set-Cookie": cookie(req, token, sessionAge) },
  );
}
