// ==========================================
// 🌐 テキスト取得 (fetch + curl フォールバック)
// ==========================================
// 📌 ライフライン系スクレイパ (停電情報・通信障害情報) の既定の
// 取得経路。通常は Node の fetch で取り、HTTP 403 のときだけ
// curl サブプロセスで取り直す (判断記録 29)。
// 📌 背景: 九州電力送配電 (www.kyuden.co.jp、Akamai 配信) は
// 本番ホスト (台2) から curl では 200 を返すのに、Node の
// fetch (undici) には User-Agent を変えても 403 を返す。
// IP でも UA でもなく TLS フィンガープリントで弾かれていると
// みられるため、取得クライアント自体を替える必要がある。
// 📌 作法:
// - フォールバックが発動するのは 403 のときだけ。他の HTTP
//   ステータスやネットワークエラーでは発動しない (切り分けの
//   意味が違うため、闇雲に別経路を試さない)
// - curl が無い・curl でも失敗したら、元の 403 の失敗をその
//   まま投げる (スコープ側は前回状態を保持する従来の作法)
// - URL はスクレイパ自身の固定エンドポイント構築からのみ
//   来るが、curl へは argv の1要素として渡し (シェルを経由
//   しない)、http(s) 以外は実行前に弾く
// - 追加ヘッダ (生成時の deps.headers と呼び出しごとの
//   init.headers。後者が優先) は両経路へ渡す。curl 側は
//   -H の argv 要素として渡すため値の解釈は起きない
// 📌 送信プロキシ (判断記録 31): 環境変数
// A2S_OUTAGE_PROXY_URL が設定された場合、第1経路・curl 経路
// ともプロキシ経由にし、取得の出口を国内 VPS (台2) に固定
// する。電力・通信の配信側には海外 IP を遮断する先 (中部電力
// 等) があり、ハブ本体を移しても出口が変わらないようにする
// ため。プロキシ URL は資格情報を含みうるため、エラーやログ
// にはホストまでしか出さない
import { execFile } from "node:child_process";
import {
  request as httpRequest,
  type ClientRequest,
  type IncomingMessage,
} from "node:http";
import { Agent as HttpsAgent, request as httpsRequest } from "node:https";
import { connect as netConnect, isIP as netIsIP, type Socket } from "node:net";
import { connect as tlsConnect, type ConnectionOptions } from "node:tls";
import type { Duplex } from "node:stream";
import { USER_AGENT } from "./util.js";
import { describeError } from "./error.js";
import { logInfo, logWarn } from "./log.js";

// ⏱️ 取得タイムアウト (従来の fetch と同じ 15 秒)
export const FETCH_TEXT_TIMEOUT_MS = 15000;
// 📦 応答サイズの上限 (停電・障害ページは大きくても数百 KB。
// 異常に大きい応答をメモリへ載せないための保険)
export const FETCH_TEXT_MAX_BYTES = 10 * 1024 * 1024;

// ⚠️ HTTP ステータス起因の取得失敗 (フォールバック判定に使う)
export class HttpStatusError extends Error {
  readonly status: number;
  readonly url: string;
  constructor(status: number, url: string, label: string) {
    super(`${label}が ${status} を返しました (${url})`);
    this.name = "HttpStatusError";
    this.status = status;
    this.url = url;
  }
}

// 🔗 http(s) 以外の URL を弾く (curl 実行前の検証)
export function assertHttpUrl(url: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`URL の形式が不正です: ${url}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`http(s) 以外の URL は取得しません: ${url}`);
  }
}

// 🌉 停電・通信障害ソースの送信プロキシ URL を環境変数から読む。
// 未設定・空なら undefined (直接取得する従来動作)
export function outageProxyUrlFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  const raw = env.A2S_OUTAGE_PROXY_URL?.trim();
  return raw ? raw : undefined;
}

// 🌉 プロキシ URL の検証と正規化。資格情報を含みうるため、
// エラーメッセージには URL 自体を出さずホストまでにとどめる
function normalizeProxyUrl(raw: string | undefined): URL | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("プロキシ URL の形式が不正です");
  }
  if (parsed.protocol !== "http:") {
    throw new Error(`プロキシ URL は http: のみ対応します (${parsed.host})`);
  }
  return parsed;
}

// 🔑 プロキシ認証 (URL に資格情報がある場合だけ Basic を付ける)
function proxyAuthorization(proxy: URL): string | undefined {
  if (!proxy.username && !proxy.password) return undefined;
  const user = decodeURIComponent(proxy.username);
  const pass = decodeURIComponent(proxy.password);
  return `Basic ${Buffer.from(`${user}:${pass}`, "utf-8").toString("base64")}`;
}

// 🚇 https 対象用の CONNECT トンネルエージェント (標準ライブラリ
// のみ)。プロキシへ CONNECT でトンネルを開き、その上に対象への
// TLS を張る。undici は Node 本体に同梱されるだけでパッケージ
// として import できない (ERR_MODULE_NOT_FOUND になる) ため、
// ProxyAgent は使わずこちらで実装する
class ProxyConnectAgent extends HttpsAgent {
  private readonly proxy: URL;
  constructor(proxy: URL) {
    super();
    this.proxy = proxy;
  }
  override createConnection(
    options: ConnectionOptions,
    oncreate?: (err: Error | null, stream: Duplex) => void,
  ): undefined {
    const callback = oncreate ?? (() => undefined);
    let settled = false;
    const done = (err: Error | null, stream?: Duplex) => {
      if (settled) return;
      settled = true;
      callback(err, stream as Duplex);
    };
    const targetHost = options.host ?? "";
    const targetPort = options.port ?? 443;
    const socket: Socket = netConnect(
      Number(this.proxy.port) || 80,
      this.proxy.hostname,
    );
    let buffer = Buffer.alloc(0);
    socket.on("error", (err) => done(err));
    socket.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      const headerEnd = buffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) return;
      socket.removeAllListeners("data");
      const head = buffer.subarray(0, headerEnd).toString("latin1");
      const rest = buffer.subarray(headerEnd + 4);
      const status = Number(head.split("\r\n", 1)[0]?.split(" ")[1]);
      if (status !== 200) {
        socket.destroy();
        done(
          new Error(
            `プロキシが CONNECT を拒否しました (HTTP ${status}, ${this.proxy.host})`,
          ),
        );
        return;
      }
      // 📌 ヘッダの後ろに先行バイトがあれば TLS 側へ押し戻す
      if (rest.length > 0) socket.unshift(rest);
      const tlsSocket = tlsConnect({
        socket,
        host: targetHost,
        servername:
          options.servername ??
          (netIsIP(targetHost) ? undefined : targetHost),
      });
      tlsSocket.on("error", (err) => done(err));
      done(null, tlsSocket);
    });
    socket.on("connect", () => {
      const lines = [
        `CONNECT ${targetHost}:${targetPort} HTTP/1.1`,
        `Host: ${targetHost}:${targetPort}`,
      ];
      const auth = proxyAuthorization(this.proxy);
      if (auth) lines.push(`Proxy-Authorization: ${auth}`);
      socket.write(`${lines.join("\r\n")}\r\n\r\n`);
    });
    return undefined;
  }
}

interface ProxyRawResponse {
  status: number;
  location?: string;
  body: string;
}

// 📨 プロキシ経由の1リクエスト (リダイレクトは辿らない)。
// https 対象は CONNECT トンネル、http 対象は絶対形式リクエスト
function requestViaProxyOnce(
  target: URL,
  proxy: URL,
  signal: AbortSignal,
  headers: Record<string, string>,
): Promise<ProxyRawResponse> {
  return new Promise((resolve, reject) => {
    const onResponse = (res: IncomingMessage) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => {
        resolve({
          status: res.statusCode ?? 0,
          location:
            typeof res.headers.location === "string"
              ? res.headers.location
              : undefined,
          body: new TextDecoder("utf-8").decode(Buffer.concat(chunks)),
        });
      });
      res.on("error", reject);
    };
    let req: ClientRequest;
    if (target.protocol === "https:") {
      req = httpsRequest(
        target,
        {
          method: "GET",
          headers: { "User-Agent": USER_AGENT, ...headers },
          agent: new ProxyConnectAgent(proxy),
          signal,
        },
        onResponse,
      );
    } else {
      const requestHeaders: Record<string, string> = {
        "User-Agent": USER_AGENT,
        ...headers,
        Host: target.host,
      };
      const auth = proxyAuthorization(proxy);
      if (auth) requestHeaders["Proxy-Authorization"] = auth;
      req = httpRequest(
        {
          host: proxy.hostname,
          port: Number(proxy.port) || 80,
          method: "GET",
          path: target.toString(),
          headers: requestHeaders,
          signal,
        },
        onResponse,
      );
    }
    req.on("error", reject);
    req.end();
  });
}

// 🔀 fetch と同じくリダイレクトを辿る (上限つき)。最終的に
// 2xx でなければ、元の URL で HttpStatusError を投げる
const PROXY_REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const PROXY_MAX_REDIRECTS = 5;

async function primaryFetchViaProxy(
  url: string,
  label: string,
  timeoutMs: number,
  proxy: URL,
  headers: Record<string, string>,
): Promise<string> {
  const signal = AbortSignal.timeout(timeoutMs);
  let current = url;
  for (let hop = 0; ; hop++) {
    const res = await requestViaProxyOnce(
      new URL(current),
      proxy,
      signal,
      headers,
    );
    if (
      PROXY_REDIRECT_STATUSES.has(res.status) &&
      res.location &&
      hop < PROXY_MAX_REDIRECTS
    ) {
      current = new URL(res.location, current).toString();
      continue;
    }
    if (res.status < 200 || res.status >= 300) {
      throw new HttpStatusError(res.status, url, label);
    }
    return res.body;
  }
}

// 🌐 既定の第1経路: Node の fetch (プロキシ設定時は標準
// ライブラリでプロキシ経由にする)
async function primaryFetchDefault(
  url: string,
  label: string,
  timeoutMs: number,
  headers: Record<string, string>,
  proxy?: URL,
): Promise<string> {
  if (proxy) return primaryFetchViaProxy(url, label, timeoutMs, proxy, headers);
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, ...headers },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new HttpStatusError(res.status, url, label);
  return new TextDecoder("utf-8").decode(await res.arrayBuffer());
}

// 🐚 curl の引数配列を組み立てる (テストからも検証できるよう
// 分離)。追加ヘッダは -H で、プロキシ設定時は -x を、それぞれ
// argv の要素として足す (シェルを経由しないのは URL と同じ作法)
export function buildCurlArgs(
  url: string,
  timeoutMs: number,
  proxyUrl?: string,
  headers: Record<string, string> = {},
): string[] {
  const args = [
    "-sS",
    "-f",
    "-L",
    "--max-time",
    String(Math.max(1, Math.ceil(timeoutMs / 1000))),
    "--max-filesize",
    String(FETCH_TEXT_MAX_BYTES),
    "-A",
    USER_AGENT,
  ];
  // 📨 追加ヘッダ (Cookie 等) は -H で1件ずつ渡す (argv の要素
  // として渡すため、値にシェル特殊文字があっても安全)
  for (const [name, value] of Object.entries(headers)) {
    args.push("-H", `${name}: ${value}`);
  }
  if (proxyUrl) {
    args.push("-x", proxyUrl);
    // 📌 明示したプロキシを必ず使わせる。curl は -x 指定時も
    // 環境変数 no_proxy に一致するホストを迂回してしまうため、
    // 迂回リストを空で上書きする (出口固定が目的なので、
    // 環境側の都合で直接取得に戻るのは望ましくない)
    args.push("--noproxy", "");
  }
  args.push(url);
  return args;
}

// 🐚 既定のフォールバック経路: curl サブプロセス。
// execFile の引数配列で渡し、シェル文字列の組み立てはしない。
// --fail で HTTP 400 以上を失敗にし、--max-time と
// --max-filesize + maxBuffer で時間とサイズを制限する
function curlFetchDefault(
  url: string,
  timeoutMs: number,
  headers: Record<string, string>,
  proxy?: URL,
): Promise<string> {
  const proxyArg = proxy?.toString();
  const args = buildCurlArgs(url, timeoutMs, proxyArg, headers);
  return new Promise<string>((resolve, reject) => {
    execFile(
      "curl",
      args,
      {
        timeout: timeoutMs + 5000,
        maxBuffer: FETCH_TEXT_MAX_BYTES + 1024 * 1024,
        encoding: "buffer",
      },
      (error, stdout) => {
        if (error) {
          // ⚠️ execFile のエラー文にはコマンドライン (argv) が
          // そのまま入るため、プロキシ URL は資格情報を含み
          // うるのでホスト表記へ伏せてから載せる
          let detail = describeError(error);
          if (proxy && proxyArg) {
            detail = detail.split(proxyArg).join(proxy.host);
          }
          reject(
            new Error(`curl での取得に失敗しました (${url}): ${detail}`, {
              cause: error,
            }),
          );
          return;
        }
        const buf = Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout);
        if (buf.byteLength > FETCH_TEXT_MAX_BYTES) {
          reject(new Error(`curl の応答が上限サイズを超えました (${url})`));
          return;
        }
        resolve(new TextDecoder("utf-8").decode(buf));
      },
    );
  });
}

// 📨 取得ごとの追加指定 (現状は追加ヘッダのみ)
export interface FetchTextInit {
  headers?: Record<string, string>;
}

// 🌐 createFetchText が返す取得関数の型
export type FetchTextFn = (url: string, init?: FetchTextInit) => Promise<string>;

export interface FetchTextDeps {
  // 🏷️ エラーメッセージとログに出す対象の名乗り (例: 停電情報ページ)
  label: string;
  // 🏷️ ログのソースタグ (例: power-outage)
  logTag: string;
  timeoutMs?: number;
  // 📨 全取得に付ける追加ヘッダ (呼び出しごとの指定が優先される)。
  // 東京電力の XML のように、サイト自身の JS が公開する Cookie を
  // 要求するエンドポイント向け (判断記録 30)
  headers?: Record<string, string>;
  // 🌉 送信プロキシ URL (任意。判断記録 31)。設定時は第1経路・
  // curl 経路ともプロキシ経由にする。未設定なら直接取得する
  // 従来動作と完全に同じ
  proxyUrl?: string;
  // 🧪 テスト差し替え用 (既定は実 fetch / 実 curl)。第2引数に
  // マージ済みヘッダ、第3引数に設定されたプロキシ URL が
  // そのまま渡る
  primaryFetch?: (
    url: string,
    headers: Record<string, string>,
    proxyUrl?: string,
  ) => Promise<string>;
  curlFetch?: (
    url: string,
    headers: Record<string, string>,
    proxyUrl?: string,
  ) => Promise<string>;
}

// 🌐 取得関数を作る。ホスト単位でフォールバック状態を覚え、
// ログは状態が変わったときだけ出す (恒常的に遮断されている
// ホストでポーリングのたびに同じ行が増えないようにするため)
export function createFetchText(deps: FetchTextDeps): FetchTextFn {
  const timeoutMs = deps.timeoutMs ?? FETCH_TEXT_TIMEOUT_MS;
  // 🌉 プロキシは生成時に検証する (不正な設定は起動時に
  // 落ちて気づけるように)。検証済み URL は第1経路の内部用、
  // 生文字列は curl の -x と差し替え用フックへ渡す
  const proxyUrlRaw = deps.proxyUrl?.trim() || undefined;
  const proxy = normalizeProxyUrl(proxyUrlRaw);
  const primary = deps.primaryFetch
    ? (url: string, headers: Record<string, string>) =>
        deps.primaryFetch!(url, headers, proxyUrlRaw)
    : (url: string, headers: Record<string, string>) =>
        primaryFetchDefault(url, deps.label, timeoutMs, headers, proxy);
  const curl = deps.curlFetch
    ? (url: string, headers: Record<string, string>) =>
        deps.curlFetch!(url, headers, proxyUrlRaw)
    : (url: string, headers: Record<string, string>) =>
        curlFetchDefault(url, timeoutMs, headers, proxy);
  // 🔖 現在 curl フォールバックで取れているホストと、
  // curl でも取れていないホスト (どちらも状態が変わるまで
  // 同じ通知を繰り返さない)
  const fallbackHosts = new Set<string>();
  const curlFailedHosts = new Set<string>();

  return async (url: string, init?: FetchTextInit): Promise<string> => {
    assertHttpUrl(url);
    const headers = { ...deps.headers, ...init?.headers };
    const host = new URL(url).host;
    try {
      const body = await primary(url, headers);
      curlFailedHosts.delete(host);
      if (fallbackHosts.delete(host)) {
        logInfo(
          `取得が通常経路に戻りました (${host})`,
          deps.logTag,
        );
      }
      return body;
    } catch (error) {
      // 🚪 フォールバックは 403 のときだけ
      if (!(error instanceof HttpStatusError) || error.status !== 403) {
        throw error;
      }
      let body: string;
      try {
        body = await curl(url, headers);
      } catch {
        // ⚠️ curl が無い・curl でも失敗: 元の 403 をそのまま
        // 投げ、スコープ側の前回状態保持に委ねる
        if (!curlFailedHosts.has(host)) {
          curlFailedHosts.add(host);
          logWarn(
            `403 のため curl フォールバックを試みましたが取得できませんでした (${host}。このホストの失敗は状態が変わるまで再通知しません)`,
            deps.logTag,
          );
        }
        throw error;
      }
      curlFailedHosts.delete(host);
      if (!fallbackHosts.has(host)) {
        fallbackHosts.add(host);
        logInfo(
          `403 のため curl フォールバックで取得しました (${host}。このホストのフォールバックは状態が変わるまで再通知しません)`,
          deps.logTag,
        );
      }
      return body;
    }
  };
}
