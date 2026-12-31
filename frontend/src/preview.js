import { initialShop } from "./shop.js";
import { today, shift } from "./book.js";
export function preview() {
  const day = today();
  let rows = [
    ["ครูฝน", "แตงโม", 4, 20, "cash"],
    ["ครูอ้อม", "มะม่วง", 3, 25, "transfer"],
    ["ครูดาว", "ยำผลไม้", 2, 35, ""],
    ["ครูแนน", "แอปเปิล", 3, 25, ""],
  ].map(([name, fruit, qty, price, method], index) => ({
    id: String(index + 1),
    kind: "order",
    name,
    day,
    method,
    paid: method ? day : null,
    delivered: !!method,
    items: [{ name: fruit, price: price * 100, qty }],
  }));
  rows.push({
    id: "5",
    kind: "expense",
    name: "ผลไม้ตลาดเช้า",
    day,
    bought: shift(day, -1),
    cost: 13500,
  });
  let active = true,
    shop = initialShop;
  return async (path, body, method) => {
    if (path === "logout") active = false;
    if (path === "login") active = body.password === "demo";
    if (!active && path !== "logout") throw Error("รหัสทดลอง demo");
    if (path === "shop") {
      shop = { ...body, revision: shop.revision + 1 };
      return shop;
    }
    if (method === "DELETE") rows = rows.filter((r) => r.id !== body.id);
    if (method === "PUT")
      rows = rows.map((r) =>
        r.id === body.id
          ? { ...body, image: body.method === "transfer" ? body.image : null }
          : r,
      );
    if (path === "entries" && method === "POST")
      rows = [{ ...body, id: String(Date.now()) }, ...rows];
    return { rows, shop, demo: true };
  };
}
