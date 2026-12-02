// ==========================================
// 📝 ログ出力 (Aegis ファミリー共通形式)
// ==========================================
// ------------------------------------------
// 📌 形式: `2026-12-02 14:19:33 JST [WARN] [cwa] 本文`
// - 時刻は JST の壁時計表記 (UTC の ISO は運用時に読みにくいため)
// - レベルタグ [INFO]/[WARN]/[ERROR] で grep と目視の両方をしやすくする
// - ソースタグ (任意) で発生元を一目で分かるようにする
export function formatLogTime(d: Date): string {
  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")} JST`;
}

export type LogLevel = "INFO" | "WARN" | "ERROR";

export function formatLogLine(level: LogLevel, msg: string, tag?: string, date: Date = new Date()): string {
  return `${formatLogTime(date)} [${level}]${tag ? ` [${tag}]` : ""} ${msg}`;
}

export function logInfo(msg: string, tag?: string): void {
  console.log(formatLogLine("INFO", msg, tag));
}
export function logWarn(msg: string, tag?: string): void {
  console.warn(formatLogLine("WARN", msg, tag));
}
export function logError(msg: string, tag?: string): void {
  console.error(formatLogLine("ERROR", msg, tag));
}
