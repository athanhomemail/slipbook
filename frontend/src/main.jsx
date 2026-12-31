import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  ShoppingBag,
  Plus,
  ReceiptText,
  Clock3,
  ChevronRight,
  ChevronLeft,
  CalendarDays,
  LogOut,
  Settings,
  Ticket,
  BookHeart,
  CheckCheck,
  Paperclip,
  X,
  Search,
  PackageOpen,
} from "lucide-react";
import "@fontsource-variable/noto-sans-thai";
import "@fontsource-variable/manrope";
import "./style.css";
import { amount, today, shift, summary } from "./book";
import Editor, { money } from "./Editor";
import Bill from "./Bill.jsx";
import Shop from "./Shop.jsx";
import Fruit from "./Fruit";
const tabs = ["ภาพรวม", "ออเดอร์", "เพิ่ม", "รายจ่าย", "ค้างจ่าย"];
const fmt = (d) =>
  new Date(d + "T12:00:00").toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const brand = (
  <div className="brand">
    <BookHeart size={28} />
    SlipBook<span>✦</span>
  </div>
);
import { preview } from "./preview";
const offline = import.meta.env.MODE === "previewfile" ? preview() : null;
function App() {
  const [byPurchase, choosePurchase] = useState(true);
  const [book, setBook] = useState(null),
    [tab, page] = useState(0),
    [day, date] = useState(today),
    [modal, open] = useState(null),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [search, find] = useState("");
  async function api(path = "entries", body, method = body ? "POST" : "GET") {
    if (offline) return offline(path, body, method);
    const res = await fetch("/api/" + path, {
      method,
      headers: { "Content-Type": "application/json", "X-SlipBook": "1" },
      body: JSON.stringify(body),
    });
    if (res.status === 401) {
      setBook(null);
      open(null);
      if (path === "entries" && !body) return null;
    }
    const json = await res.json().catch(() => ({ error: "เชื่อมต่อไม่ได้" }));
    if (!res.ok || json.error) throw Error(json.error || "เชื่อมต่อไม่ได้");
    return json;
  }
  async function run(fn) {
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  const refresh = async () => setBook(await api());
  useEffect(() => {
    run(refresh);
  }, []);
  useEffect(() => {
    document.body.style.overflow = modal ? "hidden" : "";
  }, [!!modal]);
  function go(i) {
    if (i === 2) {
      open("menu");
      return;
    }
    page(i);
    find("");
    window.scrollTo(0, 0);
  }
  function create(kind) {
    const now = today(),
      next =
        day === now &&
        Number(
          new Date().toLocaleString("en-GB", {
            timeZone: "Asia/Bangkok",
            hour: "2-digit",
            hour12: false,
          }),
        ) >= (kind === "expense" ? 12 : 18);
    open({
      kind,
      name: "",
      method: "",
      bought: tab === 3 && byPurchase ? day : now,
      day: next ? shift(now, 1) : day,
    });
  }
  function save(r, del = false) {
    run(async () => {
      await api(
        "entries" + (r.id ? "/" + r.id : ""),
        r,
        del ? "DELETE" : r.id ? "PUT" : "POST",
      );
      open(null);
      if (!del && (!r.id || tab !== 4))
        date(r.kind === "expense" && byPurchase ? r.bought : r.day);
      if (!r.id) go(r.kind === "order" ? 1 : 3);
      await refresh();
    });
  }
  function issue(id) {
    run(async () => {
      const fresh = await api();
      setBook(fresh);
      if (!fresh) return;
      const order = fresh.rows.find(
        (r) => r.id === id && r.kind === "order" && !r.method,
      );
      if (!order) throw Error("รายการถูกลบหรือชำระแล้ว");
      open({ kind: "bill", order });
    });
  }
  function saveShop(draft) {
    run(async () => {
      const shop = await api("shop", draft, "PUT");
      setBook((prev) => ({ ...prev, shop }));
      open(modal.returnTo || null);
    });
  }
  if (!book)
    return (
      <main className="grid place-items-center min-h-dvh">
        <form
          className="panel login"
          onSubmit={(e) => {
            e.preventDefault();
            const password = e.target.password.value;
            run(async () => {
              await api("login", { password });
              await refresh();
            });
          }}
        >
          {brand}
          <Fruit />
          <h2>สมุดร้านค้า</h2>
          <p>เข้าสู่ระบบสำหรับเจ้าของร้าน</p>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="รหัสผ่านเจ้าของร้าน"
            required
          />
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary w-full">
            เข้าสู่ระบบ
          </button>
        </form>
      </main>
    );
  const { rows } = book;
  const { orders, expenses, pending, sales, cost, profit, due } = summary(
    rows,
    day,
  );
  const purchases = rows.filter((r) => r.bought === day);
  const list = (
    tab === 3
      ? byPurchase
        ? purchases
        : expenses
      : tab === 4
        ? pending
        : orders
  ).filter((r) => r.name.includes(search.trim()));
  const total = list.reduce((s, r) => s + amount(r), 0);
  const heading =
    tab === 4
      ? "ค้างจ่ายทุกวัน"
      : tab === 3
        ? byPurchase
          ? "จ่ายจริง"
          : "ต้นทุน"
        : tab === 1
          ? "ออเดอร์"
          : "ออเดอร์ล่าสุด";
  const counts = new Map();
  for (const r of orders)
    if (!r.delivered)
      for (const i of r.items)
        counts.set(i.name, (counts.get(i.name) || 0) + i.qty);
  const close = () => {
    if (!busy) {
      open(null);
      warn("");
    }
  };
  return (
    <main>
      <header className="flex justify-between items-center">
        {brand}
        <div className="flex gap-2 items-center text-sm">
          {book.demo && <small>เดโม</small>}
          <button
            aria-label="จัดการร้าน"
            className="shop-button"
            onClick={() => {
              warn("");
              open({ kind: "shop" });
            }}
          >
            <Settings size={19} />
            จัดการร้าน
          </button>
          <button
            aria-label="ออกจากระบบ"
            onClick={() =>
              confirm("ออกจากระบบ?") &&
              run(async () => {
                await api("logout", {});
                setBook(null);
              })
            }
          >
            <LogOut size={19} />
          </button>
        </div>
      </header>
      {tab !== 4 && (
        <div className="calendar panel">
          <button aria-label="วันก่อนหน้า" onClick={() => date(shift(day, -1))}>
            <ChevronLeft />
          </button>
          <label className="relative flex items-center gap-2">
            <CalendarDays size={18} />
            {day === today()
              ? "วันนี้ · "
              : day === shift(today(), 1)
                ? "พรุ่งนี้ · "
                : ""}
            {fmt(day)}
            <input
              aria-label="เลือกวันที่"
              className="absolute inset-0 opacity-0"
              type="date"
              value={day}
              onChange={(e) => e.target.value && date(e.target.value)}
            />
          </label>
          <button aria-label="วันถัดไป" onClick={() => date(shift(day, 1))}>
            <ChevronRight />
          </button>
        </div>
      )}
      {tab === 0 && (
        <section className="hero">
          <Fruit />
          <div className="profit">
            <strong>{profit < 0 ? "ขาดทุน" : "กำไร"}ตามวันขาย</strong>
            <h1>
              {profit < 0 ? "−" : ""}
              {money(Math.abs(profit))}
            </h1>
            <p>
              {orders.length} ออเดอร์ · รอรับ {money(due)}
            </p>
          </div>
          <div className="split">
            <button onClick={() => go(1)}>
              ยอดขาย<b>{money(sales)}</b>
            </button>
            <button
              onClick={() => {
                choosePurchase(false);
                go(3);
              }}
            >
              ต้นทุน<b>{money(cost)}</b>
            </button>
            <div className="collected">
              รับแล้ว<b>{money(sales - due)}</b>
            </div>
          </div>
        </section>
      )}
      {tab === 1 && counts.size > 0 && (
        <div className="panel p-4">
          <strong>
            ยังไม่ได้ส่ง · {orders.filter((o) => !o.delivered).length} ออเดอร์
          </strong>
          <div className="flex flex-wrap gap-2 mt-2">
            {[...counts].map(([k, n]) => (
              <span className="tag" key={k}>
                {k} × {n}
              </span>
            ))}
          </div>
        </div>
      )}
      {tab === 3 && (
        <div className="grid grid-cols-2 gap-2">
          <button
            className="chip"
            aria-pressed={byPurchase}
            onClick={() => choosePurchase(true)}
          >
            ตามวันที่ซื้อ
          </button>
          <button
            className="chip"
            aria-pressed={!byPurchase}
            onClick={() => choosePurchase(false)}
          >
            ตามวันขาย
          </button>
        </div>
      )}
      {tab !== 0 && (
        <div className="panel flex gap-2 items-center px-4">
          <Search size={18} />
          <input
            type="search"
            placeholder={tab === 3 ? "ค้นหารายจ่าย" : "ค้นหาชื่อลูกค้า"}
            value={search}
            onChange={(e) => find(e.target.value)}
          />
        </div>
      )}
      {tab !== 0 && (
        <div className="flex justify-between items-center mt-2">
          <h2>{heading}</h2>
          <strong>
            {list.length} รายการ · {money(total)}
          </strong>
        </div>
      )}
      {error && !modal && <p role="alert">{error}</p>}
      <section className="panel overflow-hidden">
        {tab === 0 && (
          <div className="latest-heading">
            <h2>{heading}</h2>
            <button onClick={() => go(1)}>
              ดูทั้งหมด
              <ChevronRight size={16} />
            </button>
          </div>
        )}
        {!list.length && (
          <div className="py-7 text-center">
            <PackageOpen className="mx-auto mb-2 pink" />
            {search
              ? "ไม่พบรายการ"
              : tab === 4
                ? "รับเงินครบทุกออเดอร์แล้ว"
                : "ยังไม่มีรายการสำหรับวันนี้"}
          </div>
        )}
        {list.slice(0, tab ? undefined : 4).map((r) => (
          <div className="entry" key={r.id}>
            <button className="row" onClick={() => open(r)}>
              <span className="avatar">
                {r.kind === "expense" ? (
                  <ReceiptText size={20} />
                ) : (
                  (r.name.replace(/^ครู/, "") || r.name).slice(0, 1)
                )}
              </span>
              <div className="min-w-0 flex-1">
                <strong>
                  {r.name}{" "}
                  {r.attached ? (
                    <Paperclip className="inline" size={14} />
                  ) : null}
                </strong>
                <p>
                  {r.kind === "expense"
                    ? byPurchase
                      ? "ขาย " + fmt(r.day)
                      : "จ่าย " + fmt(r.bought)
                    : r.items.map((i) => i.name + " × " + i.qty).join(" · ")}
                </p>
                {r.kind === "order" && (
                  <small>
                    {tab === 4 && fmt(r.day) + " · "}
                    {r.delivered ? (
                      <>
                        <CheckCheck className="inline" size={14} /> ส่งแล้ว
                      </>
                    ) : (
                      "รอส่ง"
                    )}
                  </small>
                )}
              </div>
              <div className="text-right">
                <b>{money(amount(r))}</b>
                {r.kind === "order" && (
                  <span className={"tag " + (r.method ? "paid" : "")}>
                    {r.method === "cash"
                      ? "เงินสด"
                      : r.method
                        ? "โอนแล้ว"
                        : "ยังไม่จ่าย"}
                  </span>
                )}
              </div>
              <ChevronRight size={15} />
            </button>
            {r.kind === "order" && !r.method && (
              <button
                disabled={busy}
                className="issue"
                aria-label={"ออกบิล " + r.name}
                onClick={() => issue(r.id)}
              >
                <Ticket size={18} />
                ออกบิล
              </button>
            )}
          </div>
        ))}
      </section>
      <nav>
        {[House, ShoppingBag, Plus, ReceiptText, Clock3].map((Icon, i) => (
          <button
            key={i}
            aria-current={i === tab ? "page" : undefined}
            onClick={() => {
              if (i === 3) choosePurchase(true);
              go(i);
            }}
          >
            <span>
              <Icon size={i === 2 ? 28 : 22} />
              {i === 4 && pending.length > 0 && <em>{pending.length}</em>}
            </span>
            {tabs[i]}
          </button>
        ))}
      </nav>
      {modal?.kind === "shop" ? (
        <Shop
          shop={book.shop}
          accountsFirst={!!modal.returnTo}
          busy={busy}
          error={error}
          save={saveShop}
          close={() => {
            if (!busy) {
              warn("");
              open(modal.returnTo || null);
            }
          }}
        />
      ) : modal?.kind === "bill" ? (
        <Bill
          shop={book.shop}
          order={modal.order}
          close={close}
          manage={() => open({ kind: "shop", returnTo: modal })}
        />
      ) : modal === "menu" ? (
        <div className="veil">
          <div className="sheet">
            <div className="flex items-center justify-between">
              <h2>เพิ่มรายการ</h2>
              <button onClick={close}>
                <X />
              </button>
            </div>
            <button className="primary" onClick={() => create("order")}>
              <ShoppingBag />
              เพิ่มออเดอร์
            </button>
            <button className="gold mb-5" onClick={() => create("expense")}>
              <ReceiptText />
              จดรายจ่าย
            </button>
          </div>
        </div>
      ) : (
        modal && (
          <Editor
            shop={book.shop}
            data={modal}
            close={close}
            save={save}
            busy={busy}
            error={error}
          />
        )
      )}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
