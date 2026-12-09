// Tail-row regression test for the justified grid.
//
// Run with the project's own Node (type stripping, no extra dependencies):
//   pnpm test:layout
//
// The bug: `close()` always gave the leftover width to the LAST cell, so a
// short tail row (a day with one portrait left over) rendered that portrait at
// the full grid width — 1000px wide and 220 tall instead of 88×220.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeJustifiedRows,
  TARGET_ROW_H,
  GRID_GAP,
} from "../src/lib/justified.ts";

const W = 1000;
const H = TARGET_ROW_H;
const GAP = GRID_GAP;

test("a single leftover portrait keeps its natural width", () => {
  const rows = computeJustifiedRows([0.4], W, H, GAP);
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.equal(row.height, H);
  assert.equal(row.widths.length, 1);
  // 0.4 × 220 = 88 — NOT the full 1000px the old leftover-compensation gave it
  assert.ok(Math.abs(row.widths[0] - 0.4 * H) < 0.01, `width ${row.widths[0]}`);
  assert.ok(row.widths[0] < W / 2, "tail must not span the grid");
});

test("a two-item tail is not stretched to the full width", () => {
  const rows = computeJustifiedRows([1.5, 0.4], W, H, GAP);
  assert.equal(rows.length, 1);
  const [row] = rows;
  const [wide, narrow] = row.widths;
  assert.ok(Math.abs(wide - 1.5 * H) < 0.01, `wide ${wide}`);
  assert.ok(Math.abs(narrow - 0.4 * H) < 0.01, `narrow ${narrow}`);
  const used = wide + narrow + GAP;
  assert.ok(used < W - 1, `tail used ${used} of ${W}`);
});

test("a closed (full) row still fills the width exactly", () => {
  // five 1:1 tiles at 1000px: scaling them to the width lands under targetH,
  // so the row closes and must be flush with the gutter
  const rows = computeJustifiedRows([1, 1, 1, 1, 1], W, H, GAP);
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.ok(row.height <= H + 0.001);
  const used = row.widths.reduce((a, b) => a + b, 0) + GAP * (row.widths.length - 1);
  assert.ok(Math.abs(used - W) < 0.01, `used ${used} of ${W}`);
});

test("tail rows never exceed the target height", () => {
  const rows = computeJustifiedRows([0.4, 1.5, 0.8, 2.4, 1.2, 0.6, 1.9], W, H, GAP);
  for (const row of rows) {
    assert.ok(row.height <= H + 0.001, `height ${row.height}`);
    for (const w of row.widths) assert.ok(w > 0);
  }
  // every item appears exactly once, in order
  const seen = rows.flatMap((r) => r.indices);
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6]);
});
