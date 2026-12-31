export const initialShop = {
  revision: 1,
  name: "AOM",
  products: [
    ["แตงโม", 2000],
    ["มะม่วง", 2500],
    ["แอปเปิล", 2500],
    ["ยำผลไม้", 3500],
  ],
  accounts: [],
};
export function validMobile(s) {
  return typeof s === "string" && /^0[689]\d{8}$/.test(s);
}
export function checkShop(shop) {
  const label = (s, len) =>
    typeof s === "string" &&
    s.trim() === s &&
    s.length > 0 &&
    s.length <= len &&
    !/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(s);
  if (
    !shop ||
    !label(shop.name, 45) ||
    !Number.isSafeInteger(shop.revision) ||
    shop.revision < 1
  )
    return "ตรวจสอบชื่อร้าน";
  const { products, accounts } = shop;
  const pairs = (list, max) =>
    Array.isArray(list) &&
    list.length <= max &&
    list.every((i) => Array.isArray(i) && i.length === 2);
  if (
    !pairs(products, 300) ||
    products.some(
      ([name, p]) =>
        !label(name, 60) || !Number.isInteger(p) || p < 1 || p > 99999999,
    )
  )
    return "ใส่ชื่อเมนูและราคาที่ถูกต้อง สูงสุด 300 เมนู";
  if (new Set(products.map(([n]) => n.toLowerCase())).size !== products.length)
    return "มีชื่อเมนูซ้ำ";
  if (
    !pairs(accounts, 30) ||
    accounts.some(([name, m]) => !label(name, 60) || !validMobile(m))
  )
    return "ใส่ชื่อผู้รับและเบอร์พร้อมเพย์มือถือ 10 หลัก สูงสุด 30 บัญชี";
  if (new Set(accounts.map(([, m]) => m)).size !== accounts.length)
    return "มีเบอร์พร้อมเพย์ซ้ำ";
  return "";
}
