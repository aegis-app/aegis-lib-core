// ==========================================
// 🧪 types の語彙テスト
// ==========================================
// 📌 EVENT_KINDS / SOURCE_IDS の全件性と一意性を固定する。
// 種別の追加・削除はハブ側の集計や検証に直結するため、件数と
// 新規語彙 (v0.2.0: 海上・予報系4種別 + 消防庁被害報、経路 fdma。
// v0.3.0: 道路通行止め、経路 mlit-road) の収録を明示的に確認する
import assert from "node:assert/strict";
import { test } from "node:test";
import { EVENT_KINDS, SOURCE_IDS } from "../src/types.js";

test("EVENT_KINDS: 28種別すべてを一意に収録する", () => {
  assert.equal(EVENT_KINDS.length, 28);
  assert.equal(new Set(EVENT_KINDS).size, EVENT_KINDS.length);
});

test("EVENT_KINDS: v0.2.0 の新規5種別を含む", () => {
  for (const kind of ["marine-warning", "marine-forecast", "forecast", "outlook", "fdma-report"] as const) {
    assert.ok(EVENT_KINDS.includes(kind), `${kind} が EVENT_KINDS に無い`);
  }
});

test("EVENT_KINDS: v0.3.0 の新規種別 road-closure を含む", () => {
  assert.ok(EVENT_KINDS.includes("road-closure"));
});

test("EVENT_KINDS: v0.4.0 の新規種別 userquake を含む", () => {
  assert.ok(EVENT_KINDS.includes("userquake"));
});

test("SOURCE_IDS: 20経路すべてを一意に収録する", () => {
  assert.equal(SOURCE_IDS.length, 20);
  assert.equal(new Set(SOURCE_IDS).size, SOURCE_IDS.length);
});

test("SOURCE_IDS: v0.2.0 の新規経路 fdma を含む", () => {
  assert.ok(SOURCE_IDS.includes("fdma"));
});

test("SOURCE_IDS: v0.3.0 の新規経路 mlit-road を含む", () => {
  assert.ok(SOURCE_IDS.includes("mlit-road"));
});
