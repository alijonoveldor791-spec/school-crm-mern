export function integer(value, min = 0) {
  if (
    value === "" ||
    value == null ||
    !["string", "number"].includes(typeof value)
  )
    throw Error("Son kiritilishi kerak");
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < min)
    throw Error("Musbat butun son kutilmoqda");
  return n;
}
export function sum(values) {
  const result = values.reduce((a, b) => a + BigInt(integer(b)), 0n);
  if (result > BigInt(Number.MAX_SAFE_INTEGER))
    throw Error("Summa limitdan oshdi");
  return Number(result);
}
export function prorate(amount, numerator, denominator) {
  const a = BigInt(integer(amount)),
    n = BigInt(integer(numerator)),
    d = BigInt(integer(denominator, 1));
  const result = (a * n * 2n + d) / (d * 2n);
  if (result > BigInt(Number.MAX_SAFE_INTEGER))
    throw Error("Summa limitdan oshdi");
  return Number(result);
}
export function net(amount, discount = 0, percent = 0) {
  amount = integer(amount);
  percent = integer(percent);
  if (percent > 10000) throw Error("Chegirma 100% dan oshmasin");
  return Math.max(
    0,
    amount - prorate(amount, percent, 10000) - integer(discount),
  );
}
export function payroll(
  t,
  rule = { mode: "tariff", additions: [], deductions: [] },
) {
  let base;
  switch (rule.mode) {
    case "fixed":
      base = integer(t.base);
      break;
    case "hourly":
      base = prorate(t.base, t.hours, 1);
      break;
    case "daily":
      base = prorate(t.base, t.days || 0, 1);
      break;
    case "tariff":
      base = prorate(t.base, t.hours, t.norm);
      break;
    default:
      throw Error("Formula turi noto‘g‘ri");
  }
  const calc = (items) =>
    sum(
      items.map((x) =>
        x.kind === "percent"
          ? prorate(base, integer(x.value), 10000)
          : integer(x.value),
      ),
    );
  return Math.max(
    0,
    sum([base, integer(t.bonus || 0), calc(rule.additions || [])]) -
      sum([integer(t.deduction || 0), calc(rule.deductions || [])]),
  );
}
