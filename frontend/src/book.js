export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" }).format(
    new Date(),
  );
export const shift = (day, n) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
export const amount = (r) =>
  r.kind === "expense"
    ? r.cost
    : r.items.reduce((a, i) => a + i.price * i.qty, 0);
export function summary(rows, day) {
  const orders = rows.filter((r) => r.kind === "order" && r.day === day);
  const expenses = rows.filter((r) => r.kind === "expense" && r.day === day);
  const pending = rows.filter((r) => r.kind === "order" && !r.method);
  const sum = (list) => list.reduce((a, r) => a + amount(r), 0);
  const sales = sum(orders),
    cost = sum(expenses);
  return {
    orders,
    expenses,
    pending,
    sales,
    cost,
    profit: sales - cost,
    due: sum(orders.filter((r) => !r.method)),
    received: sum(rows.filter((r) => r.paid === day)),
    spent: sum(rows.filter((r) => r.bought === day)),
  };
}
