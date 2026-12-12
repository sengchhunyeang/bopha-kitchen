import test from "node:test";
import assert from "node:assert/strict";
import { decideAlert, getStockStatus, initialFlags, type StockState } from "./stock";

/** Applies a sequence of stock levels and returns which alerts fired. */
function run(start: StockState, steps: Array<{ remaining: number; threshold?: number }>) {
  let state = { ...start };
  const alerts: Array<string | null> = [];
  for (const s of steps) {
    const next = { remaining: s.remaining, threshold: s.threshold ?? state.threshold };
    const d = decideAlert(state, next);
    alerts.push(d.alert);
    state = { ...next, lowAlertSent: d.lowAlertSent, outAlertSent: d.outAlertSent };
  }
  return { alerts, state };
}

const fresh = (remaining: number, threshold: number): StockState => ({
  remaining,
  threshold,
  ...initialFlags({ remaining, threshold }),
});

test("status: OK above threshold, Low at/below, Out at 0", () => {
  assert.equal(getStockStatus({ remaining: 6, threshold: 5 }), "ok");
  assert.equal(getStockStatus({ remaining: 5, threshold: 5 }), "low");
  assert.equal(getStockStatus({ remaining: 1, threshold: 5 }), "low");
  assert.equal(getStockStatus({ remaining: 0, threshold: 5 }), "out");
});

test("10 → 5 (threshold 5) sends exactly 1 low alert", () => {
  const { alerts, state } = run(fresh(10, 5), [{ remaining: 5 }]);
  assert.deepEqual(alerts, ["low"]);
  assert.equal(state.lowAlertSent, true);
});

test("5 → 4 after the low alert sends nothing", () => {
  const { alerts } = run(fresh(10, 5), [{ remaining: 5 }, { remaining: 4 }]);
  assert.deepEqual(alerts, ["low", null]);
});

test("4 → 0 sends the out-of-stock alert once", () => {
  const { alerts, state } = run(fresh(10, 5), [
    { remaining: 5 },
    { remaining: 4 },
    { remaining: 0 },
    { remaining: 0 },
  ]);
  assert.deepEqual(alerts, ["low", null, "out", null]);
  assert.equal(state.outAlertSent, true);
});

test("Quick Add 0 → 20 resets both flags, so the next drop alerts again", () => {
  const { alerts, state } = run(fresh(10, 5), [
    { remaining: 5 },
    { remaining: 0 },
    { remaining: 20 },
  ]);
  assert.deepEqual(alerts, ["low", "out", null]);
  assert.equal(state.lowAlertSent, false);
  assert.equal(state.outAlertSent, false);
  assert.deepEqual(run(state, [{ remaining: 3 }]).alerts, ["low"]);
});

test("dropping straight from above the threshold to 0 sends only the out alert", () => {
  assert.deepEqual(run(fresh(10, 5), [{ remaining: 0 }]).alerts, ["out"]);
});

test("partial restock 0 → 3 (still low) does not alert, but a new sell-out does", () => {
  const { alerts } = run(fresh(10, 5), [{ remaining: 0 }, { remaining: 3 }, { remaining: 0 }]);
  assert.deepEqual(alerts, ["out", null, "out"]);
});

test("raising the threshold above current stock counts as crossing", () => {
  assert.deepEqual(run(fresh(8, 5), [{ remaining: 8, threshold: 10 }]).alerts, ["low"]);
});

test("a product that starts being tracked below its threshold does not alert", () => {
  assert.deepEqual(run(fresh(3, 5), [{ remaining: 2 }]).alerts, [null]);
});
