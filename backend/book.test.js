import test from "node:test";
import assert from "node:assert/strict";
import { Duplex } from "node:stream";
import { createServer } from "node:http";
import { summary } from "../frontend/src/book.js";
import { validate, photo } from "./validate.js";
process.argv.push("--demo");
process.env.NODE_ENV = "test";
const { default: app } = await import("./server.js");
const sale = {
  kind: "order",
  name: "ครูอ้อม",
  day: "2026-12-31",
  items: [{ name: "แตงโม", price: 2050, qty: 3 }],
  method: "cash",
  paid: "2027-01-01",
};
const cost = {
  kind: "expense",
  name: "กล่อง",
  day: sale.day,
  bought: "2026-12-30",
  cost: 1200,
};
test("buy, deliver and collect on three separate days", () => {
  const rows = [sale, cost].map(validate);
  assert.equal(summary(rows, cost.bought).spent, 1200);
  assert.equal(summary(rows, cost.bought).profit, 0);
  assert.equal(summary(rows, sale.day).profit, 4950);
  assert.equal(summary(rows, sale.day).received, 0);
  assert.equal(summary(rows, sale.paid).received, 6150);
  assert.equal(summary(rows, sale.paid).profit, 0);
});
test("loss and unpaid balance", () => {
  const rows = [
    validate({ ...sale, method: "" }),
    validate({ ...cost, cost: 9000 }),
  ];
  assert.equal(summary(rows, sale.day).profit, -2850);
  assert.equal(summary(rows, sale.day).due, 6150);
  assert.equal(summary(rows, sale.paid).pending.length, 1);
  assert.equal(summary(rows, sale.paid).received, 0);
});
test("reject invalid input", () => {
  for (const obj of [
    { name: " " },
    { day: "2026-02-30" },
    { items: [] },
    { method: "bad" },
    { items: [{ ...sale.items[0], price: -2 }] },
  ])
    assert.throws(() => validate({ ...sale, ...obj }));
  assert.throws(() => photo("data:image/jpeg;base64,YWJj"));
});
// Feed a real HTTP parser using a memory stream so tests need no listening port.
const server = createServer(app);
function request(method, path, body, cookie = "", header = true) {
  return new Promise((resolve, reject) => {
    const parts = [];
    const socket = new Duplex({
      read() {},
      write(chunk, enc, done) {
        parts.push(chunk);
        done();
      },
    });
    socket.remoteAddress = "127.0.0.1";
    socket.on("error", reject);
    socket.on("finish", () => {
      const data = Buffer.concat(parts),
        idx = data.indexOf("\r\n\r\n"),
        head = data.subarray(0, idx).toString(),
        raw = data.subarray(idx + 4);
      resolve({
        status: Number(head.split(" ")[1]),
        cookie: head.match(/Set-Cookie: ([^;]+)/i)?.[1],
        raw,
        json: () => JSON.parse(raw.toString()),
      });
    });
    server.emit("connection", socket);
    const s = body ? JSON.stringify(body) : "";
    socket.push(
      method +
        " /api/" +
        path +
        " HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\nCookie: " +
        cookie +
        "\r\n" +
        (header ? "X-SlipBook: 1\r\n" : "") +
        "Content-Type: application/json\r\nContent-Length: " +
        Buffer.byteLength(s) +
        "\r\n\r\n" +
        s,
    );
  });
}
test("owner access, payment changes, slip privacy, conflicting edits, delete and logout", async () => {
  assert.equal((await request("GET", "entries")).status, 401);
  assert.equal(
    (await request("POST", "login", { password: "demo" }, "", false)).status,
    403,
  );
  assert.equal(
    (await request("POST", "login", { password: "wrong" })).status,
    401,
  );
  const { cookie } = await request("POST", "login", { password: "demo" });
  assert.ok(cookie);
  const call = (method, path, body) => request(method, path, body, cookie);
  const list = async () => (await call("GET", "entries")).json().rows;
  assert.equal(
    (await call("POST", "entries", { ...sale, method: "" })).status,
    200,
  );
  const r = (await list()).find((x) => x.items?.[0].price === 2050);
  const path = "entries/" + r.id,
    slip = "slip/" + r.id;
  const put = (data) =>
    call("PUT", path, { ...r, ...sale, method: "transfer", ...data });
  assert.equal((await put({})).status, 200);
  assert.equal((await put({})).status, 409);
  const bytes = Buffer.from("ffd8ffe000ffd9", "hex");
  assert.equal(
    (
      await put({
        revision: 2,
        image: "data:image/jpeg;base64," + bytes.toString("base64"),
      })
    ).status,
    200,
  );
  assert.equal((await request("GET", slip)).status, 401);
  assert.deepEqual((await call("GET", slip)).raw, bytes);
  await put({ revision: 3, delivered: true });
  assert.deepEqual((await call("GET", slip)).raw, bytes);
  await put({ revision: 4, method: "cash" });
  assert.equal((await call("GET", slip)).status, 404);
  assert.equal((await call("DELETE", path, { revision: 5 })).status, 200);
  assert.ok(!(await list()).some((x) => x.id === r.id));
  await call("POST", "logout", {});
  assert.equal((await call("GET", "entries")).status, 401);
});

import { billPayload, promptpay } from "../frontend/src/bill.js";
import { checkShop, initialShop } from "../frontend/src/shop.js";
test("QR encodes exact satang, mobile and checksum, and rejects settled orders", () => {
  const account = ["ร้านตัวอย่าง", "0800000000"];
  const order = { ...sale, method: "" };
  assert.equal(
    promptpay(account[1], 14500),
    "00020101021229370016A000000677010111011300668000000005802TH53037645406145.006304B505",
  );
  assert.match(billPayload(order, account), /540561\.506304/);
  assert.match(promptpay(account[1], 1), /54040\.016304/);
  assert.notEqual(
    billPayload(order, account),
    billPayload(order, ["อีกบัญชี", "0900000000"]),
  );
  assert.equal(billPayload(order, null), null);
  for (const r of [sale, cost, { ...sale, method: "transfer" }])
    assert.throws(() => billPayload(r, account));
  for (const id of ["089999", "1234567890", "0123456789012"])
    assert.throws(() => promptpay(id, 100));
  assert.throws(() => promptpay(account[1], 0));
});
test("only owner can save valid shop settings and old order prices stay unchanged", async () => {
  assert.equal((await request("PUT", "shop", initialShop)).status, 401);
  const { cookie } = await request("POST", "login", { password: "demo" });
  const read = async () =>
    (await request("GET", "entries", null, cookie)).json();
  const before = await read();
  const draft = {
    ...before.shop,
    products: [
      ["แซนด์วิช", 4050],
      ["แตงโม", 3500],
    ],
    accounts: [
      ["ชื่อแรก", "0800000000"],
      ["ชื่อสอง", "0900000000"],
    ],
  };
  const put = (body) => request("PUT", "shop", body, cookie);
  assert.ok(checkShop({ ...draft, products: [["", 1]] }));
  assert.ok(
    checkShop({ ...draft, accounts: [draft.accounts[0], draft.accounts[0]] }),
  );
  assert.equal(
    (await put({ ...draft, accounts: [["ชื่อ", "abcd"]] })).status,
    400,
  );
  assert.equal((await put(draft)).status, 200);
  assert.equal((await put(draft)).status, 409);
  const after = await read();
  assert.deepEqual(after.shop, { ...draft, revision: draft.revision + 1 });
  assert.deepEqual(after.rows, before.rows);
  assert.equal(
    (await put({ ...after.shop, accounts: [], products: [] })).status,
    200,
  );
  assert.deepEqual((await read()).shop.accounts, []);
});
