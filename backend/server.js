import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import mysql from "mysql2/promise";
import {
  randomBytes,
  randomUUID,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { validate, photo } from "./validate.js";
import { today, shift } from "../frontend/src/book.js";

import { initialShop, checkShop } from "../frontend/src/shop.js";
const prod = process.env.NODE_ENV === "production";
const demo = !prod && process.argv.includes("--demo");
const password = demo ? "demo" : process.env.OWNER_PASSWORD;
if (!demo && (!password || Array.from(password).length < 6))
  throw Error("OWNER_PASSWORD must contain at least 6 characters");
if (!demo && !process.env.DB_PASSWORD)
  throw Error("Check DB_PASSWORD in deploy/.env");
let query;
if (demo) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(":memory:");
  query = async (sql, args = []) => {
    const q = db.prepare(sql);
    return sql.startsWith("SELECT")
      ? q.all(...args)
      : { affectedRows: q.run(...args).changes };
  };
} else {
  const db = mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: "slipbook",
    database: "slipbook",
    password: process.env.DB_PASSWORD,
    connectionLimit: 5,
    charset: "utf8mb4",
  });
  query = async (sql, args) => (await db.execute(sql, args))[0];
}
await query(
  "CREATE TABLE IF NOT EXISTS entries (id VARCHAR(36) PRIMARY KEY, revision INT NOT NULL, created BIGINT NOT NULL, details TEXT NOT NULL, slip MEDIUMBLOB)",
);
await query(
  "CREATE TABLE IF NOT EXISTS shop_settings (id INT PRIMARY KEY, revision INT NOT NULL, details MEDIUMTEXT NOT NULL)",
);
await query(
  (demo ? "INSERT OR IGNORE" : "INSERT IGNORE") +
    " INTO shop_settings(id,revision,details) VALUES(1,1,?)",
  [JSON.stringify(initialShop)],
);
async function loadShop() {
  const [row] = await query(
    "SELECT revision,details FROM shop_settings WHERE id=1",
  );
  return { ...JSON.parse(row.details), revision: row.revision };
}
const insert = (r) =>
  query(
    "INSERT INTO entries(id,revision,created,details,slip) VALUES(?,1,?,?,?)",
    [
      randomUUID(),
      Date.now(),
      JSON.stringify(validate(r)),
      r.method === "transfer" ? photo(r.image) : null,
    ],
  );
if (demo) {
  const day = today();
  for (const [name, fruit, qty, price, method] of [
    ["ครูฝน", "แตงโม", 4, 20, "cash"],
    ["ครูอ้อม", "มะม่วง", 3, 25, "transfer"],
    ["ครูดาว", "ยำผลไม้", 2, 35, ""],
    ["ครูแนน", "แอปเปิล", 3, 25, ""],
  ])
    await insert({
      kind: "order",
      name,
      day,
      method,
      paid: day,
      delivered: !!method,
      items: [{ name: fruit, price: price * 100, qty }],
    });
  await insert({
    kind: "expense",
    name: "ผลไม้ตลาดเช้า",
    cost: 13500,
    bought: shift(day, -1),
    day,
  });
}
const app = express();
if (prod) app.set("trust proxy", 1);
app.use(
  helmet({
    strictTransportSecurity: prod ? undefined : false,
    contentSecurityPolicy: prod ? undefined : false,
  }),
);
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.method !== "GET" && req.get("X-SlipBook") !== "1")
    return res.sendStatus(403);
  next();
});
app.get("/api/health", async (req, res) => {
  await query("SELECT 1");
  res.json({ ok: true });
});
const sessions = new Map();
const digest = (s) => createHash("sha256").update(s).digest();
const cookie = { secure: prod, httpOnly: true, sameSite: "strict", path: "/" };
app.post(
  "/api/login",
  rateLimit({
    windowMs: 600000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { error: "ลองใหม่ใน 10 นาที" },
  }),
  express.json({ limit: "2kb" }),
  (req, res) => {
    if (
      !timingSafeEqual(
        digest(String(req.body?.password || "")),
        digest(password),
      )
    )
      return res.status(401).json({ error: "รหัสผ่านไม่ถูกต้อง" });
    const key = randomBytes(32).toString("hex"),
      maxAge = 7 * 86400000;
    for (const [id, t] of sessions) if (t < Date.now()) sessions.delete(id);
    sessions.set(key, Date.now() + maxAge);
    res.cookie("sb", key, { ...cookie, maxAge }).json({});
  },
);
app.use(
  "/api",
  (req, res, next) => {
    req.key = req.headers.cookie?.match(
      /(?:^|; *)sb=([a-f0-9]{64})(?:;|$)/,
    )?.[1];
    if (!(sessions.get(req.key) > Date.now()))
      return res.status(401).json({ error: "กรุณาเข้าสู่ระบบ" });
    next();
  },
  express.json({ limit: "3mb" }),
);
app.post("/api/logout", (req, res) => {
  sessions.delete(req.key);
  res.clearCookie("sb", cookie).json({});
});
app.put("/api/shop", async (req, res) => {
  const error = checkShop(req.body);
  if (error) return res.status(400).json({ error });
  const { name, products, accounts, revision } = req.body;
  const result = await query(
    "UPDATE shop_settings SET details=?,revision=revision+1 WHERE id=1 AND revision=?",
    [JSON.stringify({ name, products, accounts }), revision],
  );
  if (!result.affectedRows)
    return res
      .status(409)
      .json({ error: "ข้อมูลร้านเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่" });
  res.json({ name, products, accounts, revision: revision + 1 });
});
app.get("/api/entries", async (req, res) => {
  const rows = await query(
    "SELECT id,revision,details,slip IS NOT NULL AS attached FROM entries ORDER BY created DESC",
  );
  res.json({
    demo,
    shop: await loadShop(),
    rows: rows.map(({ details, ...rest }) => ({
      ...JSON.parse(details),
      ...rest,
    })),
  });
});
app.get("/api/slip/:id", async (req, res) => {
  const [row] = await query("SELECT slip FROM entries WHERE id=?", [
    req.params.id,
  ]);
  if (!row?.slip) return res.sendStatus(404);
  res.type("jpg").send(Buffer.from(row.slip));
});
app.post("/api/entries", async (req, res) => {
  await insert(req.body);
  res.json({});
});
app.all("/api/entries/:id", async (req, res) => {
  const r = req.body,
    keys = [req.params.id, Number(r?.revision)];
  if (!Number.isSafeInteger(keys[1])) return res.sendStatus(400);
  let result;
  if (req.method === "DELETE")
    result = await query("DELETE FROM entries WHERE id=? AND revision=?", keys);
  else if (req.method === "PUT") {
    const data = JSON.stringify(validate(r));
    const keep =
      r.kind === "order" && r.method === "transfer" && r.image === undefined;
    const image =
      r.kind === "order" && r.method === "transfer" ? photo(r.image) : null;
    result = await query(
      "UPDATE entries SET revision=revision+1, details=?" +
        (keep ? "" : ", slip=?") +
        " WHERE id=? AND revision=?",
      [data, ...(keep ? [] : [image]), ...keys],
    );
  } else return res.sendStatus(405);
  if (!result.affectedRows)
    return res
      .status(409)
      .json({ error: "รายการเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่" });
  res.json({});
});
app.use(express.static("frontend/dist"));
app.use((err, req, res, next) => {
  if (!err.status) console.error(err.code || err.name);
  res.status(err.status || 500).json({
    error:
      err.status === 400
        ? "กรุณาตรวจสอบข้อมูลและราคาทุกรายการ"
        : err.status === 413
          ? "ไฟล์ใหญ่เกินไป"
          : "เกิดข้อผิดพลาด กรุณาลองใหม่",
  });
});
export default app;
if (import.meta.main)
  app.listen(4017, prod ? "0.0.0.0" : "127.0.0.1", (err) => {
    if (err) throw err;
    console.log(
      "SlipBook http://127.0.0.1:4017",
      demo ? "DEMO password: demo" : "",
    );
  });
