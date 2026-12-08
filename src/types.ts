// ==========================================
// 📦 共通イベントフォーマット
// ==========================================
// 📌 A.A.S がクライアントへ配信するイベントの形。Aegis ファミリー各実装
// (Discord Bot / Python / Java / Windows / Android / C# / bosai) の既存の
// 情報モデルとフィールド名・規則をそろえ、移行時の変換を最小にする。
// 時刻の表記は P2P の JST 表記 ("2026/11/19 06:41:00") をそのまま保持し、
// 取り込み時刻だけ ISO 8601 (UTC) で別に持つ。

// 📡 取り込み経路の識別子。"jma-xml" は気象庁防災情報XML (PULL 型) 経由で、
// bosai JSON 経由の "jma" とは取得系が違うため別経路として区別する。
// "kawabou" は国土交通省「川の防災情報」、"wbgt" は環境省熱中症予防
// 情報サイト経由、"evac-portal" は都道府県防災ポータル (避難情報)
// 経由、"evac-yahoo" は Yahoo!天気・災害 (避難情報の非公式
// フォールバック、公式ポータル未対応県のみ。判断記録 12) 経由
export type SourceId =
  | "p2p"
  | "wolfx-ws"
  | "wolfx-http"
  | "jma"
  | "jma-xml"
  | "kawabou"
  | "wbgt"
  | "evac-portal"
  | "evac-yahoo"
  | "dmdss"
  // 🌍 国外地震の直接取り込み (convert/foreign.ts)。usgs = USGS、
  // emsc = EMSC (SeismicPortal)、bmkg = BMKG (インドネシア)、
  // cwa = 台湾中央気象署 (キー未設定なら経路自体が無効。判断記録 9)
  | "usgs"
  | "emsc"
  | "bmkg"
  | "cwa"
  // 🔌 停電情報 (電力会社の公開ページ。convert/power-outage.ts)
  | "power-outage"
  // 📶 通信障害情報 (通信事業者の公開ページ。convert/telecom-outage.ts)
  | "telecom-outage"
  // 🌊 潮位観測情報 (気象庁「潮位観測情報」。convert/tide.ts)
  | "tide"
  // ⚡ 雷活動度 (気象庁雷ナウキャストのタイル。convert/lightning.ts)
  | "jma-nowcast"
  // 🌧️ 危険度分布 (気象庁キキクルのタイル。ハブ判断記録 62。
  // 取り込みは当面ハブ内蔵で、雷と同じ jmatile 基盤の risk 系)
  | "jma-risk"
  // 🚒 消防庁「災害情報」(被害報 PDF。aegis-lib-fdma)
  | "fdma"
  // 🛣️ 国土交通省「道路情報提供システム」+ NEXCO東日本発表 RSS
  // (道路通行止め。aegis-lib-road-closure)
  | "mlit-road"
  // 国土交通省 xROAD の交通量データ (交通量異常検知。
  // aegis-lib-xroad)
  | "xroad"
  // 🌫️ 環境省大気汚染物質広域監視システム「そらまめ君」
  // (PM2.5 の測定値と注意喚起の実施状況。ハブ内蔵変換、
  // ハブ判断記録 64)
  | "soramame"
  // 🌊 PTWC (太平洋津波警報センター、NOAA/NWS) の CAP 津波
  // 情報 (tsunami 種別へ取り込む国外経路。ハブ内蔵変換、
  // ハブ判断記録 65)
  | "ptwc"
  // 🌍 GDACS (Global Disaster Alert and Coordination System、
  // 欧州委員会 JRC / 国連 OCHA) の全球災害アラート
  // (global-alert 種別を取り込む経路)
  | "gdacs"
  // 🌏 香港天文台 (Hong Kong Observatory) オープンデータ
  // (国外地震・香港向け警報の補強経路。convert/foreign.ts 系)
  | "hko"
  // 🌊 NOWPHAS (全国港湾海洋波浪情報網、国土交通省港湾局)
  // の波浪観測実況 (wave 種別を取り込む経路)
  | "nowphas";

// 📦 全経路の配列 (EVENT_KINDS と対。検証・集計で単一の定義を共有する)
export const SOURCE_IDS: readonly SourceId[] = [
  "p2p",
  "wolfx-ws",
  "wolfx-http",
  "jma",
  "jma-xml",
  "kawabou",
  "wbgt",
  "evac-portal",
  "evac-yahoo",
  "dmdss",
  "usgs",
  "emsc",
  "bmkg",
  "cwa",
  "power-outage",
  "telecom-outage",
  "tide",
  "jma-nowcast",
  "jma-risk",
  "fdma",
  "mlit-road",
  "xroad",
  "soramame",
  "ptwc",
  "gdacs",
  "hko",
  "nowphas",
];

// 📦 イベント種別 (34種別)
export type EventKind =
  | "quake"
  | "eew"
  | "tsunami"
  | "warning"
  | "typhoon"
  | "flood"
  | "sediment"
  | "tornado"
  | "record-rain"
  | "linear-rain"
  | "volcano"
  | "river"
  | "dam"
  | "heat"
  | "evacuation"
  | "quake-advisory"
  | "weather-info"
  | "power-outage"
  | "telecom-outage"
  | "tide"
  | "lightning"
  // 🚢 海上警報 (気象庁防災情報XML。aegis-lib-jma-xml)
  | "marine-warning"
  // 🚢 海上予報 (気象庁防災情報XML。aegis-lib-jma-xml)
  | "marine-forecast"
  // 🌤️ 天気予報 (府県天気予報・概況・週間。aegis-lib-jma-xml)
  | "forecast"
  // 🔭 長期見通し (早期注意情報・早期天候情報・季節予報・
  // 2週間気温予報。aegis-lib-jma-xml)
  | "outlook"
  // 🚒 消防庁被害報 (aegis-lib-fdma)
  | "fdma-report"
  // 🛣️ 道路通行止め (国土交通省「道路情報提供システム」+
  // NEXCO東日本発表 RSS。aegis-lib-road-closure)
  | "road-closure"
  // 📳 地震感知情報 (P2P地震情報 9611 のユーザ報告集計。
  // aegis-lib-p2p。ハブ判断記録 58)
  | "userquake"
  // 🌧️ 危険度分布 (気象庁キキクル: 土砂災害・浸水害・洪水害の
  // 1kmメッシュ危険度を都道府県へ集約。ハブ判断記録 62)
  | "hazard-risk"
  // 交通量異常 (国土交通省 xROAD の交通量データを直近28日
  // 中央値と比較して検知する異常。要因の帰属を必須とする。
  // aegis-lib-xroad)
  | "traffic-anomaly"
  // 🌫️ 大気環境 (環境省「そらまめ君」の PM2.5: 都道府県が
  // 実施した注意喚起と、暫定指針の判断値 (5–7時平均 85 /
  // 5–12時平均 80 µg/m³) の実測超過を都道府県単位で表す。
  // ハブ内蔵変換、ハブ判断記録 64)
  | "air-quality"
  // 🌍 全球災害アラート (GDACS が出す熱帯低気圧・洪水・
  // 火山・干ばつ・山火事の速報を Green / Orange / Red の
  // 3段階アラートレベルで表す。地震は quake 種別が担うため
  // 本種別の対象外。主に A.G.A.S 向け)
  | "global-alert"
  // 🌊 潮位情報 (気象庁 VMCJ 電文: 異常潮位・副振動などの
  // 解説情報。観測値の tide とは別レイヤーで、quake に
  // 対する quake-advisory と同型。aegis-lib-jma-xml)
  | "tide-info"
  // 🌊 波浪観測 (NOWPHAS の有義波高・有義波周期・波向の
  // 実況値。tide と並ぶ参照型の観測データ)
  | "wave";

// 📦 全種別の配列 (kind 検証・件数集計などで単一の定義を共有する)
export const EVENT_KINDS: readonly EventKind[] = [
  "quake",
  "eew",
  "tsunami",
  "warning",
  "typhoon",
  "flood",
  "sediment",
  "tornado",
  "record-rain",
  "linear-rain",
  "volcano",
  "river",
  "dam",
  "heat",
  "evacuation",
  "quake-advisory",
  "weather-info",
  "power-outage",
  "telecom-outage",
  "tide",
  "lightning",
  "marine-warning",
  "marine-forecast",
  "forecast",
  "outlook",
  "fdma-report",
  "road-closure",
  "userquake",
  "hazard-risk",
  "traffic-anomaly",
  "air-quality",
  "global-alert",
  "tide-info",
  "wave",
];

// 📦 全イベント共通の封筒フィールド
export interface A2sEventBase {
  kind: EventKind;
  // 🆔 安定イベント ID (判断記録 32)。初回作成時にストアが1回だけ
  // 割り当て、統合・キーの付け替え・改訂では決して変えない。key は
  // 発生時刻などを埋め込むため統合で移行しうる (地震の判断記録 26)
  // が、購読側の重複排除はこの id で行う。形式は
  // "<kind>:<作成時刻 base36>-<連番 base36><乱数 hex>"。旧保存データ
  // (id を持たない) は load 時にキーから決定的に導出した値を割り
  // 当てるため、再起動をまたいでも同じイベントは同じ id を保つ
  id: string;
  // 🌍 同一視キー (イベント単位)。規則は種別ごとのコメントを参照
  key: string;
  // 📡 最後にこのイベントを取り込んだ経路
  source: SourceId;
  // 📡 取り込みが確認できた全経路 (重複排除の結果として積み上がる)
  sources: SourceId[];
  // 🕐 初回取り込み時刻 (ISO 8601)
  receivedAt: string;
  // 🕐 最終更新時刻 (ISO 8601)。内容が変わらない再取り込みでは更新しない
  updatedAt: string;
}

// 📌 種別ごとのイベント型 (QuakeEvent 等) と語彙 (津波の
// TSUNAMI_KINDS 等) は本パッケージには置かず、各種別パッケージが
// A2sEventBase を拡張して定義する (例: aegis-lib-tide の
// TideEvent)。A2sEvent の判別共用体と各 Draft 型は、種別
// パッケージが揃うまではハブ側に残る (SPLIT-PLAN 参照)
