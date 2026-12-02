// ==========================================
// 🌐 JSON 取得 (User-Agent + タイムアウト)
// ==========================================
// 📌 気象庁 bosai 系 JSON など「素の JSON を取るだけ」の経路が
// 各ソースで手書きしていた取得処理の共通化 (台風・潮位の
// 取り込みと同じ作法: User-Agent を名乗り、既定15秒で打ち切る)。
// 📌 HTML スクレイピング系 (403 フォールバックや送信プロキシが
// 要る経路) は fetch-text.ts の createFetchText を使うこと
import { USER_AGENT } from "./util.js";

export interface FetchJsonOptions {
  // ⏱️ タイムアウト (ミリ秒。既定 15000)
  timeoutMs?: number;
  // 🏷️ エラーメッセージへ出す取得先の名乗り (例: "気象庁")
  label?: string;
  // 📨 追加ヘッダ (User-Agent は上書き不可ではなく後勝ち)
  headers?: Record<string, string>;
}

// 🌐 JSON を取得して解釈する。HTTP エラー・解釈失敗は例外
export async function fetchJson(url: string, options: FetchJsonOptions = {}): Promise<unknown> {
  const label = options.label ?? "取得先";
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, ...options.headers },
    signal: AbortSignal.timeout(options.timeoutMs ?? 15000),
  });
  if (!res.ok) throw new Error(`${label}が ${res.status} を返しました (${url})`);
  return res.json();
}
