function check(ok) {
  if (!ok)
    throw Object.assign(new Error("ตรวจสอบชื่อ วันที่ จำนวน และราคาอีกครั้ง"), {
      status: 400,
    });
}
function date(d) {
  check(
    typeof d === "string" &&
      /^20\d\d-\d\d-\d\d$/.test(d) &&
      Number.isFinite(Date.parse(d)) &&
      new Date(d).toISOString().startsWith(d),
  );
  return d;
}
function name(s) {
  check(typeof s === "string" && s.trim() && s.length <= 100);
  return s.trim();
}
function number(n, max = 99999999) {
  check(Number.isInteger(n) && n > 0 && n <= max);
  return n;
}
export function validate(r) {
  check(r && ["order", "expense"].includes(r.kind));
  const common = { kind: r.kind, name: name(r.name), day: date(r.day) };
  if (r.kind === "expense")
    return { ...common, bought: date(r.bought), cost: number(r.cost) };
  check(
    Array.isArray(r.items) &&
      r.items.length &&
      r.items.length <= 60 &&
      ["", "cash", "transfer"].includes(r.method),
  );
  const items = r.items.map((i) => ({
    name: name(i?.name),
    qty: number(i.qty, 999),
    price: number(i.price),
  }));
  return {
    ...common,
    items,
    method: r.method,
    paid: r.method ? date(r.paid) : null,
    delivered: r.delivered === true,
  };
}
export function photo(s) {
  if (!s) return null;
  check(typeof s === "string" && s.startsWith("data:image/jpeg;base64,"));
  const b = Buffer.from(s.slice(23), "base64");
  check(
    b.length <= 2000000 &&
      b.toString("hex", 0, 3) === "ffd8ff" &&
      b.subarray(-2).toString("hex") === "ffd9",
  );
  return b;
}
