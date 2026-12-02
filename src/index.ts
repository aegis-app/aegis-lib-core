// ==========================================
// 📦 aegis-lib-core: Aegis ハブ種別ライブラリの共有基盤
// ==========================================
// 📌 各種別パッケージ (aegis-lib-<kind>) が共有する土管だけを
// 置く小さな基盤。種別固有の変換・取得は入れない (SPLIT-PLAN)
export * from "./util.js";
export * from "./log.js";
export * from "./error.js";
export * from "./fetch-text.js";
export * from "./fetch-json.js";
export * from "./xml.js";
export * from "./types.js";
