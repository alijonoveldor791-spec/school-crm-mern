import test from "node:test";
import assert from "node:assert/strict";
import { integer, payroll, net, prorate, sum } from "./finance.js";
test("salary", () =>
  assert.equal(
    payroll({
      base: 4000000,
      hours: 18,
      norm: 20,
      bonus: 500000,
      deduction: 100000,
    }),
    4000000,
  ));
test("discount cap", () => assert.equal(net(100, 200), 0));
test("invalid amounts", () => {
  assert.throws(() => integer(-1));
  assert.throws(() => integer(""));
  assert.throws(() => integer(1.5));
});
test("half-up rounding, grants and overflow use integer arithmetic", () => {
  assert.equal(prorate(4000000, 12, 18), 2666667);
  assert.equal(net(prorate(3000000, 10, 20), 100000, 1000), 1250000);
  assert.equal(net(3000000, 0, 10000), 0);
  assert.equal(prorate(Number.MAX_SAFE_INTEGER, 1, 1), Number.MAX_SAFE_INTEGER);
  assert.throws(() => prorate(1, 1, 0));
  assert.throws(() => sum([Number.MAX_SAFE_INTEGER, 1]));
  assert.throws(() => integer(true));
  assert.throws(() => net(100, 0, 10001));
});
