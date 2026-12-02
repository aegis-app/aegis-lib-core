// ==========================================
// 🧯 エラーの1行展開
// ==========================================
// 🧯 エラーを原因チェーン (cause) まで 1 行に展開する。
// Node の fetch は本体の message が "fetch failed" しか言わず、
// DNS なのか接続タイムアウトなのか TLS なのかが cause 側にしか
// 無いため、そのままでは切り分けられない (2026-12-02 の CWA
// 取得失敗で実際に困った)。例:
//   fetch failed ← ConnectTimeoutError: Connect Timeout Error (UND_ERR_CONNECT_TIMEOUT)
export function describeError(err: unknown): string {
  const parts: string[] = [];
  let cur: unknown = err;
  for (let depth = 0; depth < 4 && cur != null; depth++) {
    if (cur instanceof Error) {
      const code = (cur as { code?: unknown }).code;
      let s = cur.message || cur.name;
      if (parts.length > 0 && cur.name && cur.name !== "Error" && !s.startsWith(cur.name)) {
        s = `${cur.name}: ${s}`;
      }
      if (typeof code === "string" && code !== "" && !s.includes(code)) s += ` (${code})`;
      parts.push(s);
      cur = (cur as { cause?: unknown }).cause;
    } else {
      parts.push(String(cur));
      break;
    }
  }
  return parts.join(" ← ");
}
