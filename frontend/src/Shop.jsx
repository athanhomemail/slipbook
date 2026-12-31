import React, { useState } from "react";
import { X, Pencil, Trash2, Plus, Store, QrCode, Check } from "lucide-react";
import { checkShop } from "./shop";
import { money } from "./Editor";
export default function Shop({
  shop,
  save,
  close,
  accountsFirst,
  busy,
  error,
}) {
  const [accounts, toggle] = useState(accountsFirst);
  const [draft, set] = useState(shop);
  const [edit, editAt] = useState(null);
  const [issue, report] = useState("");
  const key = accounts ? "accounts" : "products",
    list = draft[key];
  const update = (rows) => set({ ...draft, [key]: rows });
  function add(e) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const label = fields.get("label").trim(),
      value = fields.get("value");
    const row = [
      label,
      accounts ? value.replace(/[\s-]/g, "") : Math.round(Number(value) * 100),
    ];
    const next = [...list];
    next[edit] = row;
    const problem = checkShop({ ...draft, [key]: next });
    report(problem);
    if (!problem) {
      update(next);
      editAt(null);
    }
  }
  function done() {
    const next = { ...draft, name: draft.name.trim() };
    const problem = checkShop(next);
    report(problem);
    if (!problem) save(next);
  }
  const cancel = () => {
    if (
      (edit === null && JSON.stringify(shop) === JSON.stringify(draft)) ||
      confirm("ปิดโดยไม่บันทึกการเปลี่ยนแปลง?")
    )
      close();
  };
  return (
    <div className="veil">
      <div className="sheet" role="dialog" aria-label="จัดการร้าน">
        <div className="flex items-center justify-between">
          <h2>จัดการร้าน</h2>
          <button aria-label="ปิด" onClick={cancel}>
            <X />
          </button>
        </div>
        {edit === null ? (
          <>
            <label>
              ชื่อร้านบนบิล
              <input
                value={draft.name}
                maxLength={45}
                onChange={(e) => set({ ...draft, name: e.target.value })}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[false, true].map((flag) => (
                <button
                  key={String(flag)}
                  className="chip"
                  aria-pressed={flag === accounts}
                  onClick={() => {
                    toggle(flag);
                    report("");
                  }}
                >
                  {flag ? (
                    <>
                      <QrCode size={18} />
                      บัญชีรับเงิน
                    </>
                  ) : (
                    <>
                      <Store size={18} />
                      เมนูและราคา
                    </>
                  )}
                </button>
              ))}
            </div>
            <p>
              {accounts
                ? "ใช้เบอร์มือถือที่ผูกพร้อมเพย์ ชื่อผู้รับจะแสดงบนบิล เบอร์เต็มอยู่ใน QR"
                : "เปลี่ยนราคาได้โดยไม่กระทบออเดอร์ที่บันทึกไว้แล้ว"}
            </p>
            <button
              className="chip"
              onClick={() => {
                report("");
                editAt(list.length);
              }}
            >
              <Plus size={18} />
              เพิ่ม{accounts ? "บัญชีพร้อมเพย์" : "เมนู"}
            </button>
            <div>
              {list.map(([label, value], i) => (
                <div key={i} className="shop-line">
                  <button
                    onClick={() => {
                      editAt(i);
                      report("");
                    }}
                  >
                    <strong>{label}</strong>
                    <span>{accounts ? value : money(value)}</span>
                    <Pencil size={16} />
                  </button>
                  <button
                    aria-label={"ลบ " + label}
                    onClick={() => {
                      if (confirm("ลบ " + label + " ออกจากร้าน?"))
                        update(list.filter((_, j) => j !== i));
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>
            <div className="sticky bottom-0 bg-white py-2">
              {(issue || error) && <p role="alert">{issue || error}</p>}
              <button className="primary w-full" disabled={busy} onClick={done}>
                <Check size={18} />
                บันทึกข้อมูลร้าน
              </button>
            </div>
          </>
        ) : (
          <form className="grid gap-4" onSubmit={add}>
            <label>
              {accounts ? "ชื่อผู้รับตามบัญชี" : "ชื่อเมนู"}
              <input
                name="label"
                defaultValue={list[edit]?.[0]}
                maxLength={60}
                required
                placeholder={accounts ? "ชื่อและนามสกุล" : "เช่น แซนด์วิชไก่"}
              />
            </label>
            {accounts ? (
              <label>
                เบอร์มือถือที่ผูกพร้อมเพย์
                <input
                  name="value"
                  type="tel"
                  maxLength={15}
                  required
                  defaultValue={list[edit]?.[1]}
                  placeholder="0XX-XXX-XXXX"
                />
              </label>
            ) : (
              <label>
                ราคา (บาท)
                <input
                  name="value"
                  type="number"
                  min=".01"
                  max="999999.99"
                  step=".01"
                  required
                  inputMode="decimal"
                  defaultValue={list[edit] ? list[edit][1] / 100 : ""}
                />
              </label>
            )}
            {issue && <p role="alert">{issue}</p>}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="chip"
                onClick={() => {
                  report("");
                  editAt(null);
                }}
              >
                ยกเลิก
              </button>
              <button className="primary">ตกลง</button>
            </div>
            <p>กด “บันทึกข้อมูลร้าน” ในหน้าถัดไปเพื่อยืนยัน</p>
          </form>
        )}
      </div>
    </div>
  );
}
