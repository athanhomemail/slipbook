import React, { useState } from "react";
import { X, Trash2, Camera, Plus, Minus, Check } from "lucide-react";
import { today, shift, amount } from "./book";
export const money = (n) =>
  "฿" +
  (n / 100).toLocaleString("en-US", {
    minimumFractionDigits: n % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
const satang = (value) => Math.round(Number(value) * 100);
async function jpeg(file) {
  const img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas"),
      scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    c.width = img.width * scale;
    c.height = img.height * scale;
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}
export default function Editor({ data, close, save, busy, error, shop }) {
  const products = shop.products.map(([name, p]) => [name, p / 100]);
  const [r, set] = useState(() => ({
    ...data,
    cost: data.cost / 100 || "",
    items: data.items?.map((i) => ({ ...i, price: i.price / 100 })) || [],
  }));
  const [reading, read] = useState(false);
  const order = r.kind === "order";
  const patch = (obj) => set((prev) => ({ ...prev, ...obj }));
  const change = (index, obj) =>
    patch({
      items: r.items.map((i, j) => (index === j ? { ...i, ...obj } : i)),
    });
  const add = (name, price) => {
    const index = name
      ? r.items.findIndex((i) => i.name === name && Number(i.price) === price)
      : -1;
    if (index >= 0) change(index, { qty: Number(r.items[index].qty) + 1 });
    else patch({ items: [...r.items, { name, price, qty: 1 }] });
  };
  const payload = order
    ? {
        ...r,
        items: r.items.map((i) => ({
          ...i,
          price: satang(i.price),
          qty: Number(i.qty),
        })),
      }
    : { ...r, cost: satang(r.cost) };
  const src =
    r.image === undefined && r.attached ? "/api/slip/" + r.id : r.image;
  const date = (label, key) => (
    <label>
      {label}
      <input
        type="date"
        required
        value={r[key]}
        onChange={(e) => patch({ [key]: e.target.value })}
      />
    </label>
  );
  function submit(e) {
    e.preventDefault();
    if (
      r.attached &&
      r.method !== "transfer" &&
      !confirm("เปลี่ยนวิธีชำระแล้วสลิปเดิมจะถูกลบ ยืนยันไหม?")
    )
      return;
    save(payload);
  }
  return (
    <div className="veil">
      <form className="sheet" onSubmit={submit}>
        <div className="flex justify-between items-center">
          <h2>
            {r.id ? "แก้ไข" : "เพิ่ม"}
            {order ? "ออเดอร์" : "รายจ่าย"}
          </h2>
          <button type="button" aria-label="ปิด" onClick={close}>
            <X />
          </button>
        </div>
        <fieldset disabled={reading || busy} className="grid gap-4 min-w-0">
          <label>
            {order ? "ชื่อลูกค้า" : "รายการที่ซื้อ"}
            <input
              required
              maxLength={100}
              placeholder={order ? "เช่น ครูอ้อม" : "เช่น แตงโม 3 ลูก"}
              value={r.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
          </label>
          {!order && (
            <>
              <label>
                ยอดจ่าย (บาท)
                <input
                  type="number"
                  inputMode="decimal"
                  required
                  min=".01"
                  step=".01"
                  value={r.cost}
                  onChange={(e) => patch({ cost: e.target.value })}
                />
              </label>
              {date("วันที่จ่ายเงินจริง", "bought")}
            </>
          )}
          {date(order ? "วันส่งของ" : "คิดต้นทุนสำหรับวันขาย", "day")}
          <div className="flex gap-2 -mt-2">
            {["วันนี้", "พรุ่งนี้"].map((v, i) => (
              <button
                type="button"
                key={v}
                className="chip"
                aria-pressed={r.day === shift(today(), i)}
                onClick={() => patch({ day: shift(today(), i) })}
              >
                {v}
              </button>
            ))}
          </div>
          {order && (
            <>
              <div className="flex flex-wrap gap-2">
                {[...products, ["", ""]].map(([name, price]) => (
                  <button
                    type="button"
                    className="chip"
                    key={name}
                    onClick={() => add(name, price)}
                  >
                    <Plus size={14} />
                    {name ? name + " " + price : "อื่น ๆ"}
                  </button>
                ))}
              </div>
              {r.items.length > 0 && (
                <div className="text-sm">สินค้า · ราคา/หน่วย · จำนวน</div>
              )}
              {r.items.map((i, j) => (
                <div key={j} className="item">
                  <input
                    aria-label="สินค้า"
                    required
                    maxLength={100}
                    value={i.name}
                    onChange={(e) => change(j, { name: e.target.value })}
                  />
                  <input
                    aria-label="ราคา"
                    required
                    type="number"
                    min=".01"
                    step=".01"
                    inputMode="decimal"
                    value={i.price}
                    onChange={(e) => change(j, { price: e.target.value })}
                  />
                  <button
                    type="button"
                    aria-label="ลดจำนวน"
                    onClick={() => change(j, { qty: Math.max(1, i.qty - 1) })}
                  >
                    <Minus size={16} />
                  </button>
                  <input
                    aria-label="จำนวน"
                    type="number"
                    min="1"
                    max="999"
                    inputMode="numeric"
                    required
                    value={i.qty}
                    onChange={(e) => change(j, { qty: e.target.value })}
                  />
                  <button
                    type="button"
                    aria-label="เพิ่มจำนวน"
                    onClick={() => change(j, { qty: Number(i.qty) + 1 })}
                  >
                    <Plus size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="เอาสินค้าออก"
                    onClick={() =>
                      patch({ items: r.items.filter((_, k) => j !== k) })
                    }
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
              <div className="grid grid-cols-3 gap-1">
                {[
                  ["", "ยังไม่จ่าย"],
                  ["cash", "เงินสด"],
                  ["transfer", "โอนเงิน"],
                ].map(([m, label]) => (
                  <button
                    type="button"
                    className="chip"
                    key={m}
                    aria-pressed={m === r.method}
                    onClick={() =>
                      patch({ method: m, paid: r.paid || today() })
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
              {r.method && date("วันที่รับเงิน", "paid")}
              {r.method === "transfer" && (
                <>
                  <label className="chip relative">
                    <Camera size={18} />
                    {reading ? "กำลังย่อรูป…" : "แนบสลิป (ถ้ามี)"}
                    <input
                      className="absolute inset-0 opacity-0"
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files[0];
                        if (!file) return;
                        read(true);
                        try {
                          patch({ image: await jpeg(file) });
                        } catch {
                          alert("อ่านรูปไม่ได้ ลองเลือก JPEG หรือ PNG");
                        } finally {
                          read(false);
                        }
                      }}
                    />
                  </label>
                  {src && (
                    <>
                      <img
                        src={src}
                        alt="สลิปโอนเงิน"
                        className="w-full rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={() => patch({ image: null })}
                      >
                        นำสลิปออก
                      </button>
                    </>
                  )}
                </>
              )}
              <label className="flex gap-3 items-center">
                <input
                  type="checkbox"
                  checked={!!r.delivered}
                  onChange={(e) => patch({ delivered: e.target.checked })}
                />
                ส่งของแล้ว
              </label>
            </>
          )}
          {r.id && (
            <button
              type="button"
              className="text-rose-600"
              onClick={() =>
                confirm("ลบรายการนี้ถาวรหรือไม่?") && save(r, true)
              }
            >
              <Trash2 size={17} />
              ลบรายการ
            </button>
          )}
        </fieldset>
        <div className="sticky bottom-0 bg-white py-3">
          {error && <p role="alert">{error}</p>}
          <button
            className="primary w-full"
            disabled={busy || reading || (order && !r.items.length)}
          >
            <Check size={18} />
            {busy
              ? "กำลังบันทึก…"
              : order && !r.items.length
                ? "เลือกสินค้าก่อนบันทึก"
                : "บันทึก " + money(amount(payload))}
          </button>
        </div>
      </form>
    </div>
  );
}
