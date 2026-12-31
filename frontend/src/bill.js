import QRCode from "qrcode";
import { validMobile } from "./shop.js";
import { amount } from "./book.js";

// Thai QR Payment, PromptPay credit transfer (29), mobile proxy (01).
export function promptpay(mobile, satang) {
  if (!validMobile(mobile) || !Number.isSafeInteger(satang) || satang <= 0)
    throw Error("ตรวจสอบเบอร์พร้อมเพย์และยอดเงิน");
  const price =
    Math.floor(satang / 100) + "." + String(satang % 100).padStart(2, "0");
  if (price.length > 13) throw Error("ยอดเกินขนาดที่ QR รองรับ");
  const payload =
    "00020101021229370016A00000067701011101130066" +
    mobile.slice(1) +
    "5802TH530376454" +
    String(price.length).padStart(2, "0") +
    price +
    "6304";
  let crc = 0xffff;
  for (const c of payload) {
    crc ^= c.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit++)
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  return payload + crc.toString(16).toUpperCase().padStart(4, "0");
}
export function billPayload(order, account) {
  if (order.kind !== "order" || order.method !== "")
    throw Error("ออกบิลได้เฉพาะออเดอร์ที่ยังไม่ชำระ");
  return account ? promptpay(account[1], amount(order)) : null;
}
const price = (n) =>
  (n / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const font = '"Noto Sans Thai Variable", sans-serif';
export function drawBill(canvas, order, shop, account) {
  const payload = billPayload(order, account);
  const ink = "#48263a",
    berry = "#98204e",
    rose = "#ffe5ef",
    gold = "#ffdb90",
    soft = "#825a6e";
  const ctx = canvas.getContext("2d");
  const type = (size, weight) => {
    ctx.font = weight + " " + size + "px " + font;
  };
  const segmenter = new Intl.Segmenter("th", { granularity: "grapheme" });
  function wrap(value, width, size, weight) {
    type(size, weight);
    const lines = [""];
    for (const { segment } of segmenter.segment(value)) {
      if (ctx.measureText(lines.at(-1) + segment).width > width) lines.push("");
      lines[lines.length - 1] += segment;
    }
    return lines;
  }
  const items = order.items.map((i) => ({
    ...i,
    lines: wrap(i.name, 425, 34, 600),
  }));
  const customer = wrap(order.name, 730, 36, 700);
  const header = 377 + customer.length * 50;
  const bottom =
    header + items.reduce((n, i) => n + 38 + 48 * i.lines.length, 0);
  const payee = account ? wrap(account[0], 480, 36, 700) : [];
  const qrHeight = account ? Math.max(490, 365 + payee.length * 52) : 0;
  canvas.width = 1080;
  canvas.height = bottom + 308 + qrHeight;
  function rect(x, y, w, h, c, r = 0) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  function text(
    s,
    x,
    y,
    size,
    weight = 500,
    c = ink,
    align = "left",
    max = 900,
  ) {
    type(size, weight);
    ctx.fillStyle = c;
    ctx.textAlign = align;
    ctx.fillText(s, x, y, max);
  }
  const grad = ctx.createLinearGradient(0, 0, 1080, 300);
  grad.addColorStop(0, "#841c48");
  grad.addColorStop(1, "#cd4674");
  rect(0, 0, 1080, canvas.height, "#fff1f5");
  rect(32, 32, 1016, canvas.height - 64, "#fff", 42);
  rect(32, 32, 1016, 185, grad, 42);
  rect(32, 140, 1016, 77, grad);
  text(shop, 87, 116, 57, 800, "white", "left", 650);
  text("สรุปคำสั่งซื้อ", 87, 175, 33, 500, "#ffe9ed");
  rect(767, 80, 226, 75, "#fff1d4", 38);
  text("รอชำระเงิน", 880, 130, 32, 700, "#8b481b", "center");
  text("ลูกค้า", 88, 288, 32, 500, soft);
  customer.forEach((s, i) => text(s, 250, 288 + i * 50, 36, 700));
  text(
    "วันส่งของ   " +
      new Date(order.day + "T12:00:00").toLocaleDateString("th-TH", {
        dateStyle: "long",
      }),
    88,
    header - 85,
    31,
    500,
    soft,
  );
  text(
    "#" + order.id.slice(0, 8).toUpperCase(),
    992,
    header - 85,
    29,
    600,
    soft,
    "right",
  );
  rect(66, header - 60, 948, 68, rose, 18);
  for (const [label, x, align] of [
    ["รายการ", 88, "left"],
    ["ราคา", 665, "right"],
    ["จำนวน", 785, "right"],
    ["รวม (บาท)", 989, "right"],
  ])
    text(label, x, header - 14, 29, 700, berry, align);
  let y = header + 8;
  for (const item of items) {
    item.lines.forEach((s, i) => text(s, 88, y + 55 + i * 48, 34, 600));
    text(price(item.price), 665, y + 55, 32, 500, soft, "right", 148);
    text(String(item.qty), 780, y + 55, 32, 600, ink, "right", 92);
    text(price(item.price * item.qty), 989, y + 55, 34, 700, ink, "right", 190);
    y += 38 + item.lines.length * 48;
    rect(88, y, 904, 2, "#fae7ed");
  }
  y += 23;
  rect(66, y, 948, 135, berry, 26);
  text("ยอดที่ต้องชำระ", 95, y + 85, 37, 700, "#fff");
  text("฿" + price(amount(order)), 985, y + 91, 62, 800, gold, "right", 550);
  y += 150;
  if (account) {
    const matrix = QRCode.create(payload, {
      errorCorrectionLevel: "M",
    }).modules;
    const cell = Math.floor(438 / (matrix.size + 8)),
      side = matrix.size * cell;
    ctx.fillStyle = "#000";
    const x0 = Math.round(295 - side / 2),
      y0 = Math.round(y + qrHeight / 2 - side / 2);
    for (let row = 0; row < matrix.size; row++)
      for (let col = 0; col < matrix.size; col++)
        if (matrix.get(row, col))
          ctx.fillRect(x0 + col * cell, y0 + row * cell, cell, cell);
    text("พร้อมเพย์", 530, y + 100, 43, 800, berry);
    text("สแกนเพื่อชำระเงิน", 530, y + 153, 34, 500, soft);
    payee.forEach((s, i) => text(s, 530, y + 228 + i * 52, 36, 700));
    text(
      "••• ••• " + account[1].slice(-4),
      530,
      y + 240 + payee.length * 52,
      33,
      600,
      soft,
    );
    text(
      "ตรวจชื่อและยอดก่อนโอน",
      530,
      y + 302 + payee.length * 52,
      29,
      500,
      berry,
    );
  }
  y += qrHeight;
  rect(80, y + 8, 920, 2, "#f7dee8");
  text("ขอบคุณที่อุดหนุนค่ะ", 540, y + 77, 34, 600, berry, "center");
  return canvas;
}
