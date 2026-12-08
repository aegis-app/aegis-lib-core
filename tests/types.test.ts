// ==========================================
// 🧪 types の語彙テスト
// ==========================================
// 📌 EVENT_KINDS / SOURCE_IDS の全件性と一意性を固定する。
// 種別の追加・削除はハブ側の集計や検証に直結するため、件数と
// 新規語彙 (v0.2.0: 海上・予報系4種別 + 消防庁被害報、経路 fdma。
// v0.3.0: 道路通行止め、経路 mlit-road。v0.4.0: 地震感知情報。
// v0.5.0: 危険度分布、経路 jma-risk。v0.6.0: 交通量異常、
// 経路 xroad。v0.7.0: 大気環境、経路 soramame。v0.8.0: 経路
// ptwc。v0.9.0: 全球災害アラート、経路 gdacs・hko。
// v0.10.0: 潮位情報・波浪観測、経路 nowphas) の収録を
// 明示的に確認する
import assert from "node:assert/strict";
import { test } from "node:test";
import { EVENT_KINDS, SOURCE_IDS } from "../src/types.js";

test("EVENT_KINDS: 34種別すべてを一意に収録する", () => {
  assert.equal(EVENT_KINDS.length, 34);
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

test("EVENT_KINDS: v0.5.0 の新規種別 hazard-risk を含む", () => {
  assert.ok(EVENT_KINDS.includes("hazard-risk"));
});

test("EVENT_KINDS: v0.6.0 の新規種別 traffic-anomaly を含む", () => {
  assert.ok(EVENT_KINDS.includes("traffic-anomaly"));
});

test("EVENT_KINDS: v0.7.0 の新規種別 air-quality を含む", () => {
  assert.ok(EVENT_KINDS.includes("air-quality"));
});

test("EVENT_KINDS: v0.9.0 の新規種別 global-alert を含む", () => {
  assert.ok(EVENT_KINDS.includes("global-alert"));
});

test("EVENT_KINDS: v0.10.0 の新規種別 tide-info を含む", () => {
  assert.ok(EVENT_KINDS.includes("tide-info"));
});

test("EVENT_KINDS: v0.10.0 の新規種別 wave を含む", () => {
  assert.ok(EVENT_KINDS.includes("wave"));
});

test("SOURCE_IDS: 27経路すべてを一意に収録する", () => {
  assert.equal(SOURCE_IDS.length, 27);
  assert.equal(new Set(SOURCE_IDS).size, SOURCE_IDS.length);
});

test("SOURCE_IDS: v0.2.0 の新規経路 fdma を含む", () => {
  assert.ok(SOURCE_IDS.includes("fdma"));
});

test("SOURCE_IDS: v0.3.0 の新規経路 mlit-road を含む", () => {
  assert.ok(SOURCE_IDS.includes("mlit-road"));
});

test("SOURCE_IDS: v0.5.0 の新規経路 jma-risk を含む", () => {
  assert.ok(SOURCE_IDS.includes("jma-risk"));
});

test("SOURCE_IDS: v0.6.0 の新規経路 xroad を含む", () => {
  assert.ok(SOURCE_IDS.includes("xroad"));
});

test("SOURCE_IDS: v0.7.0 の新規経路 soramame を含む", () => {
  assert.ok(SOURCE_IDS.includes("soramame"));
});

test("SOURCE_IDS: v0.8.0 の新規経路 ptwc を含む", () => {
  assert.ok(SOURCE_IDS.includes("ptwc"));
});

test("SOURCE_IDS: v0.9.0 の新規経路 gdacs を含む", () => {
  assert.ok(SOURCE_IDS.includes("gdacs"));
});

test("SOURCE_IDS: v0.9.0 の新規経路 hko を含む", () => {
  assert.ok(SOURCE_IDS.includes("hko"));
});

test("SOURCE_IDS: v0.10.0 の新規経路 nowphas を含む", () => {
  assert.ok(SOURCE_IDS.includes("nowphas"));
});
