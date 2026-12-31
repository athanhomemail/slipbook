import React, { useEffect, useState, useRef } from "react";
import { X, Share2, Copy, Check, Settings } from "lucide-react";
import { copyBill } from "./copyBill.js";
import { drawBill } from "./bill";
export default function Bill({ order, shop, close, manage }) {
  const image = useRef(null);
  const [selected, choose] = useState("");
  const [png, set] = useState(null);
  const [problem, warn] = useState("");
  const [copyState, setCopyState] = useState("idle");
  const account = selected === "" ? null : shop.accounts[Number(selected)];
  useEffect(() => {
    let active = true;
    setCopyState("idle");
    set(null);
    warn("");
    async function render() {
      await Promise.all(
        [400, 500, 600, 700, 800].map((w) =>
          document.fonts.load(
            w + ' 34px "Noto Sans Thai Variable"',
            "สรุปคำสั่งซื้อ AOM 123",
          ),
        ),
      );
      if (!active) return;
      const canvas = drawBill(
        document.createElement("canvas"),
        order,
        shop.name,
        account,
      );
      const url = canvas.toDataURL("image/png");
      if (!url.startsWith("data:image/png"))
        throw Error("รูปยาวเกินไปสำหรับอุปกรณ์นี้");
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (!active) return;
      const file =
        blob && typeof File === "function"
          ? new File([blob], "SlipBook-" + order.id.slice(0, 8) + ".png", {
              type: "image/png",
            })
          : null;
      set({ url, blob, file, account });
    }
    render().catch((e) => {
      if (active) warn(e.message);
    });
    return () => {
      active = false;
    };
  }, [order, shop, account]);
  const current = png && png.account === account ? png : null;
  const files = current?.file ? [current.file] : [];
  async function copy() {
    setCopyState("pending");
    warn("");
    setCopyState(await copyBill(current.blob, image.current));
  }
  const canShare = files.length > 0 && navigator.canShare?.({ files });
  const hint = canShare
    ? "แตะ “แชร์บิล” แล้วเลือก LINE ได้เลย"
    : "กดค้างหรือคลิกขวาที่รูป แล้วเลือกคัดลอกรูปภาพ";
  const messages = {
    idle: "ตรวจรายการก่อนส่ง · การออกบิลไม่เปลี่ยนสถานะการชำระเงิน",
    pending: "กำลังคัดลอกรูปบิล…",
    done: "คัดลอกรูปบิลแล้ว เปิดแชต LINE แล้วกดวางได้เลย",
    selection:
      "ใช้คำสั่งคัดลอกของเบราว์เซอร์แล้ว ลองวางใน LINE ถ้าไม่มีรูป ให้" + hint,
    insecure: "หน้านี้ไม่รองรับคลิปบอร์ดรูปภาพ ให้เปิดผ่าน HTTPS หรือ " + hint,
    blocked:
      "เบราว์เซอร์ไม่อนุญาตให้คัดลอก ลองเปิดในแท็บหลักแล้วอนุญาตคลิปบอร์ด หรือ " +
      hint,
    unsupported:
      "หน้าที่เปิดอยู่ไม่รองรับปุ่มคัดลอกรูป ลองเปิดใน Safari หรือ Chrome หรือ " +
      hint,
    failed: "คัดลอกรูปไม่สำเร็จ " + hint,
  };
  if (
    window.self !== window.top &&
    ["insecure", "blocked", "unsupported", "failed"].includes(copyState)
  ) {
    messages[copyState] =
      "คัดลอกจากหน้าพรีวิวไม่ได้ ลองเปิดเดโมในแท็บ Safari หรือ Chrome โดยตรง แล้วกดคัดลอกรูปบิลอีกครั้ง";
  }
  const share = async () => {
    try {
      await navigator.share({ files });
    } catch (e) {
      if (e.name !== "AbortError") warn("แชร์ไม่ได้ ลองคัดลอกรูปแล้ววางในแชต");
    }
  };
  return (
    <div className="veil">
      <div className="sheet" role="dialog" aria-label="ออกบิล">
        <div className="flex items-center justify-between">
          <h2>ออกบิล</h2>
          <button aria-label="ปิด" onClick={close}>
            <X />
          </button>
        </div>
        <label>
          บัญชีรับเงิน
          <select
            disabled={copyState === "pending"}
            value={selected}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">ไม่แนบ QR พร้อมเพย์</option>
            {shop.accounts.map(([name, m], i) => (
              <option key={m} value={i}>
                {name} · ลงท้าย {m.slice(-4)}
              </option>
            ))}
          </select>
        </label>
        <button className="chip" onClick={manage}>
          <Settings size={17} />
          {shop.accounts.length
            ? "จัดการบัญชีรับเงิน"
            : "เพิ่มบัญชีพร้อมเพย์เพื่อแนบ QR"}
        </button>
        {problem && <p role="alert">{problem}</p>}
        {current ? (
          <img
            ref={image}
            className="w-full rounded-xl"
            src={current.url}
            alt={"บิลของ " + order.name}
          />
        ) : (
          !problem && <p>กำลังสร้างภาพ…</p>
        )}
        {current && (
          <div className="sticky bottom-0 grid gap-2 py-2 bg-white">
            <p
              role="status"
              className={copyState === "done" ? "text-emerald-800" : ""}
            >
              {messages[copyState]}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className="primary flex-1"
                onClick={copy}
                disabled={copyState === "pending"}
              >
                {copyState === "done" ? (
                  <Check size={19} />
                ) : (
                  <Copy size={19} />
                )}
                {copyState === "pending" ? "กำลังคัดลอก…" : "คัดลอกรูปบิล"}
              </button>
              {canShare && (
                <button className="gold flex-1" onClick={share}>
                  <Share2 size={18} />
                  แชร์บิล
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
