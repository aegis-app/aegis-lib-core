# aegis-lib-core

Aegis ハブ (aegis-alert-system) の種別ライブラリ群が共有する小さな基盤。
種別ごとの取り込みライブラリ (aegis-lib-\<kind\>) はすべて本パッケージに依存する。

## 内容

| モジュール | 内容 |
|---|---|
| `util` | User-Agent、数値・座標ヘルパ、同一視キー規則 (roundedCoordKey / eewBaseKey)、sleepMs |
| `log` | ファミリー共通ログ形式 (`JST [LEVEL] [tag] 本文`) の整形と出力 |
| `error` | describeError (cause チェーンの1行展開) |
| `fetch-text` | テキスト取得 (fetch + 403 時 curl フォールバック、送信プロキシ対応。判断記録 29・31) |
| `fetch-json` | JSON 取得 (User-Agent + 15秒タイムアウト) |
| `xml` | 最小 XML パーサと走査ヘルパ (電文共通部は含まない) |
| `types` | イベント封筒 (A2sEventBase)、種別 (EventKind) と経路 (SourceId) の語彙 |

種別固有の変換・取得・イベント型は入れない。切り分けの全体計画は
`https://github.com/aegis-app/aegis-lib-core/blob/main/SPLIT-PLAN.md` を参照。

## 使い方

```ts
import { fetchJson, logWarn, type A2sEventBase } from "aegis-lib-core";
```

## テスト

```sh
npm test   # tsc ビルド + node --test (37件)
```
