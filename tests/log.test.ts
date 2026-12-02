// ==========================================
// 🧪 util のログ整形テスト
// ==========================================
// 📌 JST 時刻・レベル/ソースタグの書式と、describeError の
// 原因チェーン展開 (fetch failed の切り分け) を固定する
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatLogLine, formatLogTime } from "../src/log.js";
import { describeError } from "../src/error.js";

test("formatLogTime: UTC を JST の壁時計表記にする", () => {
  assert.equal(formatLogTime(new Date("2026-12-02T05:19:33.000Z")), "2026-12-02 14:19:33 JST");
  assert.equal(formatLogTime(new Date("2026-12-31T16:00:00.000Z")), "2027-01-01 01:00:00 JST");
});

test("formatLogLine: レベルとソースタグを含む", () => {
  const d = new Date("2026-12-02T05:19:33.000Z");
  assert.equal(
    formatLogLine("WARN", "国外地震 (cwa) の取得に失敗しました", "cwa", d),
    "2026-12-02 14:19:33 JST [WARN] [cwa] 国外地震 (cwa) の取得に失敗しました",
  );
  assert.equal(formatLogLine("INFO", "起動しました", undefined, d), "2026-12-02 14:19:33 JST [INFO] 起動しました");
});

test("describeError: fetch failed の cause をコード付きで展開する", () => {
  const cause = Object.assign(new Error("Connect Timeout Error"), {
    name: "ConnectTimeoutError",
    code: "UND_ERR_CONNECT_TIMEOUT",
  });
  const err = new TypeError("fetch failed", { cause });
  assert.equal(
    describeError(err),
    "fetch failed ← ConnectTimeoutError: Connect Timeout Error (UND_ERR_CONNECT_TIMEOUT)",
  );
});

test("describeError: DNS エラーと通常の Error・文字列", () => {
  const dns = Object.assign(new Error("getaddrinfo ENOTFOUND example.invalid"), {
    name: "Error",
    code: "ENOTFOUND",
  });
  // 📌 コードがメッセージ内に既にある場合は二重に付けない
  assert.equal(
    describeError(new TypeError("fetch failed", { cause: dns })),
    "fetch failed ← getaddrinfo ENOTFOUND example.invalid",
  );
  assert.equal(describeError(new Error("boom")), "boom");
  assert.equal(describeError("plain"), "plain");
});
