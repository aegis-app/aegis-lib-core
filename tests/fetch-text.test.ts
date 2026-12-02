// ==========================================
// 🧪 テスト: テキスト取得 (fetch + curl フォールバック)
// ==========================================
// 📌 実 HTTP も実 curl も使わず、第1経路と curl 経路の両方を
// スタブに差し替えて作法だけを見る (判断記録 29):
// - フォールバックは HTTP 403 のときだけ発動する
// - curl でも失敗したら元の 403 がそのまま投げられる
//   (スコープ側の前回状態保持が従来どおり効く)
// - http(s) 以外の URL はどちらの経路も実行前に弾く
// 📌 送信プロキシ (判断記録 31) も同じくスタブで見る:
// - 設定時は両経路へプロキシ URL が渡り (差し替えフックの
//   第3引数。第2引数はヘッダ)、curl の引数には -x が入る。
//   未設定時は両経路とも undefined (従来動作)
// - 不正なプロキシ URL は生成時に弾き、資格情報を含む入力でも
//   エラーメッセージへ資格情報を載せない
import assert from "node:assert/strict";
import test from "node:test";
import {
  HttpStatusError,
  assertHttpUrl,
  buildCurlArgs,
  createFetchText,
  outageProxyUrlFromEnv,
} from "../src/fetch-text.js";

const LABEL = "テストページ";
const URL_OK = "https://example.jp/outage.xml";

function statusError(status: number, url: string): HttpStatusError {
  return new HttpStatusError(status, url, LABEL);
}

test("取得: 第1経路が成功すれば curl は呼ばれない", async () => {
  let curlCalls = 0;
  const fetchText = createFetchText({
    label: LABEL,
    logTag: "test",
    primaryFetch: async () => "primary body",
    curlFetch: async () => {
      curlCalls++;
      return "curl body";
    },
  });
  assert.equal(await fetchText(URL_OK), "primary body");
  assert.equal(curlCalls, 0);
});

test("取得: 403 のときだけ curl フォールバックが発動し、その本文を返す", async () => {
  const curlUrls: string[] = [];
  const fetchText = createFetchText({
    label: LABEL,
    logTag: "test",
    primaryFetch: async (url) => {
      throw statusError(403, url);
    },
    curlFetch: async (url) => {
      curlUrls.push(url);
      return "curl body";
    },
  });
  assert.equal(await fetchText(URL_OK), "curl body");
  assert.deepEqual(curlUrls, [URL_OK]);
  // 🔁 同じホストの次の取得でも 403 なら毎回フォールバックする
  // (状態管理はログの抑制のためだけ)
  assert.equal(await fetchText(URL_OK), "curl body");
  assert.deepEqual(curlUrls, [URL_OK, URL_OK]);
});

test("取得: curl でも失敗したら元の 403 がそのまま投げられる", async () => {
  const fetchText = createFetchText({
    label: LABEL,
    logTag: "test",
    primaryFetch: async (url) => {
      throw statusError(403, url);
    },
    curlFetch: async () => {
      throw new Error("curl: (22) The requested URL returned error: 403");
    },
  });
  await assert.rejects(fetchText(URL_OK), (err: unknown) => {
    assert.ok(err instanceof HttpStatusError);
    assert.equal(err.status, 403);
    assert.match(err.message, /403 を返しました/);
    return true;
  });
});

test("取得: 403 以外の HTTP ステータスではフォールバックしない", async () => {
  let curlCalls = 0;
  const fetchText = createFetchText({
    label: LABEL,
    logTag: "test",
    primaryFetch: async (url) => {
      throw statusError(500, url);
    },
    curlFetch: async () => {
      curlCalls++;
      return "curl body";
    },
  });
  await assert.rejects(fetchText(URL_OK), (err: unknown) => {
    assert.ok(err instanceof HttpStatusError);
    assert.equal(err.status, 500);
    return true;
  });
  assert.equal(curlCalls, 0);
});

test("取得: ネットワークエラーではフォールバックしない", async () => {
  let curlCalls = 0;
  const fetchText = createFetchText({
    label: LABEL,
    logTag: "test",
    primaryFetch: async () => {
      throw new Error("fetch failed");
    },
    curlFetch: async () => {
      curlCalls++;
      return "curl body";
    },
  });
  await assert.rejects(fetchText(URL_OK), /fetch failed/);
  assert.equal(curlCalls, 0);
});

test("取得: http(s) 以外の URL は両経路とも実行前に弾く", async () => {
  let primaryCalls = 0;
  let curlCalls = 0;
  const fetchText = createFetchText({
    label: LABEL,
    logTag: "test",
    primaryFetch: async () => {
      primaryCalls++;
      return "primary body";
    },
    curlFetch: async () => {
      curlCalls++;
      return "curl body";
    },
  });
  await assert.rejects(fetchText("file:///etc/passwd"), /http\(s\) 以外/);
  await assert.rejects(fetchText("ftp://example.jp/x"), /http\(s\) 以外/);
  await assert.rejects(fetchText("not a url"), /形式が不正/);
  assert.equal(primaryCalls, 0);
  assert.equal(curlCalls, 0);
});

test("取得: 生成時のヘッダと呼び出しごとのヘッダが第1経路へ渡る (呼び出し側が優先)", async () => {
  const seen: Record<string, string>[] = [];
  const fetchText = createFetchText({
    label: LABEL,
    logTag: "test",
    headers: { Cookie: "a=1", "X-Test": "base" },
    primaryFetch: async (_url, headers) => {
      seen.push(headers);
      return "ok";
    },
  });
  await fetchText(URL_OK);
  await fetchText(URL_OK, { headers: { "X-Test": "call" } });
  assert.deepEqual(seen[0], { Cookie: "a=1", "X-Test": "base" });
  assert.deepEqual(seen[1], { Cookie: "a=1", "X-Test": "call" });
});

test("取得: ヘッダは curl フォールバックへも渡る", async () => {
  const seen: Record<string, string>[] = [];
  const fetchText = createFetchText({
    label: LABEL,
    logTag: "test",
    primaryFetch: async (url) => {
      throw statusError(403, url);
    },
    curlFetch: async (_url, headers) => {
      seen.push(headers);
      return "curl body";
    },
  });
  assert.equal(
    await fetchText(URL_OK, {
      headers: { Cookie: "teideninfo-auth=sk3PT518" },
    }),
    "curl body",
  );
  assert.deepEqual(seen, [{ Cookie: "teideninfo-auth=sk3PT518" }]);
});

test("assertHttpUrl: http と https は通し、それ以外を弾く", () => {
  assert.doesNotThrow(() => assertHttpUrl("http://example.jp/"));
  assert.doesNotThrow(() => assertHttpUrl("https://example.jp/"));
  assert.throws(() => assertHttpUrl("file:///etc/passwd"), /http\(s\) 以外/);
});

const PROXY_URL = "http://100.71.42.27:18080";

test("プロキシ: 設定時は第1経路へプロキシ URL が渡る", async () => {
  const seen: (string | undefined)[] = [];
  const fetchText = createFetchText({
    label: LABEL,
    logTag: "test",
    proxyUrl: PROXY_URL,
    primaryFetch: async (_url, _headers, proxyUrl) => {
      seen.push(proxyUrl);
      return "primary body";
    },
    curlFetch: async () => "curl body",
  });
  assert.equal(await fetchText(URL_OK), "primary body");
  assert.deepEqual(seen, [PROXY_URL]);
});

test("プロキシ: 設定時は 403 フォールバックの curl 経路へも渡る", async () => {
  const seen: (string | undefined)[] = [];
  const fetchText = createFetchText({
    label: LABEL,
    logTag: "test",
    proxyUrl: PROXY_URL,
    primaryFetch: async (url) => {
      throw statusError(403, url);
    },
    curlFetch: async (_url, _headers, proxyUrl) => {
      seen.push(proxyUrl);
      return "curl body";
    },
  });
  assert.equal(await fetchText(URL_OK), "curl body");
  assert.deepEqual(seen, [PROXY_URL]);
});

test("プロキシ: 未設定時は両経路とも undefined が渡る (従来動作)", async () => {
  const seen: (string | undefined)[] = [];
  const fetchText = createFetchText({
    label: LABEL,
    logTag: "test",
    primaryFetch: async (url, _headers, proxyUrl) => {
      seen.push(proxyUrl);
      throw statusError(403, url);
    },
    curlFetch: async (_url, _headers, proxyUrl) => {
      seen.push(proxyUrl);
      return "curl body";
    },
  });
  assert.equal(await fetchText(URL_OK), "curl body");
  assert.deepEqual(seen, [undefined, undefined]);
});

test("buildCurlArgs: プロキシ未設定では -x が無く、URL が最後尾", () => {
  const args = buildCurlArgs(URL_OK, 15000);
  assert.equal(args.includes("-x"), false);
  assert.equal(args[args.length - 1], URL_OK);
});

test("buildCurlArgs: プロキシ設定時は -x と URL が argv の要素として入る", () => {
  const args = buildCurlArgs(URL_OK, 15000, PROXY_URL);
  const at = args.indexOf("-x");
  assert.notEqual(at, -1);
  assert.equal(args[at + 1], PROXY_URL);
  // 📌 環境変数 no_proxy による迂回を防ぐ指定も入る
  const np = args.indexOf("--noproxy");
  assert.notEqual(np, -1);
  assert.equal(args[np + 1], "");
  assert.equal(args[args.length - 1], URL_OK);
});

test("outageProxyUrlFromEnv: 未設定・空は undefined、設定時は前後空白を除いて返す", () => {
  assert.equal(outageProxyUrlFromEnv({}), undefined);
  assert.equal(outageProxyUrlFromEnv({ A2S_OUTAGE_PROXY_URL: "  " }), undefined);
  assert.equal(
    outageProxyUrlFromEnv({ A2S_OUTAGE_PROXY_URL: ` ${PROXY_URL} ` }),
    PROXY_URL,
  );
});

test("プロキシ: 不正な URL は生成時に弾き、資格情報をメッセージへ載せない", () => {
  const withSecret = "socks5://user:secretpass@127.0.0.1:1080";
  assert.throws(
    () =>
      createFetchText({ label: LABEL, logTag: "test", proxyUrl: withSecret }),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.match(err.message, /http: のみ対応/);
      assert.equal(err.message.includes("secretpass"), false);
      assert.equal(err.message.includes(withSecret), false);
      return true;
    },
  );
  assert.throws(
    () =>
      createFetchText({
        label: LABEL,
        logTag: "test",
        proxyUrl: "http://user:secretpass@",
      }),
    (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.match(err.message, /形式が不正/);
      assert.equal(err.message.includes("secretpass"), false);
      return true;
    },
  );
});
