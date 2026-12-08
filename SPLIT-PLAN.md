# 種別ライブラリ分割計画 (SPLIT-PLAN)

- 正本: 本書の正本は aegis-lib-core リポジトリのルートに置く
  (https://github.com/aegis-app/aegis-lib-core/blob/main/SPLIT-PLAN.md)。
  ローカルの `~/workspace/aegis-libs/SPLIT-PLAN.md` は作業コピーであり、
  正本と同期して更新する
- 決定: 2026-12-03 ユーザー決定。ハブ (aegis-alert-system) の電文処理を
  種別ごとのライブラリリポジトリへ分離し、共有基盤は小さく1つだけ置く。
  ハブは版数を固定して取り込む (pin)
- 本書は Stage 1 (基盤 + 潮位の雛形) 時点の計画。Stage 1 の成果物:
  - `aegis-lib-core` (共有基盤、テスト20件)
  - `aegis-lib-tide` (雛形、ハブの潮位テスト13件がそのまま単体で通過)
- Stage 1.5 (2026-12-03 追加): Python 版の雛形も実証済み。利用者は
  外部開発者 (自分のプログラムへ解析を組み込む) と確定し、二言語
  方針 (§7) を採用した。成果物:
  - `aegis-lib-core-py` (最小基盤: 取得・ログ・数値解釈、テスト7件)
  - `aegis-lib-tide-py` (テスト17件 = Node テストの鏡像13件 +
    言語間契約4件)

## 1. 切り分けの原則

1. **リポジトリの単位は「取り込み経路 (ソース+変換器)」**。現行コードの
   変換器は経路ごとに分かれており (convert/p2p.ts と convert/dmdss.ts は
   どちらも地震・EEW・津波を出すが解釈は別)、経路単位が書き換えなしで
   切れる最も細かい境界になる。単一経路しかない種別は種別=リポジトリの
   1対1になる
2. **共有基盤 (aegis-lib-core) は土管だけ**: 取得 (fetch-text /
   fetch-json)、最小 XML パーサ、ファミリー共通ログ形式、エラー展開、
   イベント封筒 (A2sEventBase) と種別・経路の語彙、経路をまたぐ
   同一視規則 (roundedCoordKey / eewBaseKey)。種別固有の型・変換・
   電文共通部 (parseTelegramParts 等) は入れない
3. **種別ごとのイベント型は種別パッケージが持つ** (TideEvent は
   aegis-lib-tide)。ハブの A2sEvent 判別共用体は、全種別の移行が
   済むまではハブ側で組み立て、移行した種別からパッケージの型を
   import して差し替える
4. **ストア統合・配信・ポーリング間隔の管理はハブに残る**。
   パッケージは「取得して下書き (Draft) を返す」ところまで
5. 判断記録は従来どおりハブ DESIGN.md に集約し、パッケージ側の
   README から参照する
6. **各種別ライブラリは Node 版と Python 版の2言語で出す** (§7)。
   挙動の正は Node 版とし、共有 JSON フィクスチャ + Node 版の
   出力を期待値とする契約テストで Python 版の一致を固定する

## 2. リポジトリ一覧 (全17 = 基盤1 + 経路別16)

| # | リポジトリ | 担当種別 | 元ファイル (ハブ src/) | 状態 |
|---|---|---|---|---|
| 0 | aegis-lib-core | — (共有基盤) | util.ts (一部) / fetch-text.ts / convert/xml.ts (汎用部) / types.ts (封筒・語彙) | ✅ Stage 1 (Python 版 aegis-lib-core-py も ✅ Stage 1.5)。v0.2.0 で語彙を拡張: EventKind へ marine-warning / marine-forecast / forecast / outlook / fdma-report の5種別、SourceId へ fdma を追加し、SOURCE_IDS 配列を新設 (26種別・19経路。テスト Node 24件 / Python 27件)。v0.3.0 で語彙を拡張: EventKind へ road-closure、SourceId へ mlit-road を追加 (27種別・20経路。テスト Node 26件 / Python 29件)。v0.4.0 で語彙を拡張: EventKind へ userquake を追加 (P2P地震情報 9611 の地震感知情報。経路は既存の p2p のため SourceId の追加なし。28種別・20経路。テスト Node 27件)。v0.5.0 で語彙を拡張: EventKind へ hazard-risk、SourceId へ jma-risk を追加 (29種別・21経路。テスト Node 29件)。v0.6.0 で語彙を拡張: EventKind へ traffic-anomaly、SourceId へ xroad を追加 (30種別・22経路。テスト Node 31件)。v0.7.0 で語彙を拡張: EventKind へ air-quality、SourceId へ soramame を追加 (31種別・23経路。テスト Node 33件)。v0.8.0 で語彙を拡張: SourceId へ ptwc を追加 (31種別・24経路。テスト Node 34件)。Python 版 aegis-lib-core-py は 2026-12-08 に v0.5.0 (29種別・21経路、テスト31件) へ追随し Node v0.5.0 と同等になった後、2026-12-09 に v0.8.0 (31種別・24経路、テスト36件) へ追随し Node v0.8.0 と同等になった |
| 1 | aegis-lib-tide | tide | sources/tide.ts, convert/tide.ts | ✅ Stage 1 (雛形。Python 版 aegis-lib-tide-py も ✅ Stage 1.5) |
| 2 | aegis-lib-lightning | lightning | sources/lightning.ts, convert/lightning.ts | ✅ Stage 2 (Node 版テスト16件 + Python 版 aegis-lib-lightning-py テスト21件 = 鏡像16 + 契約5) |
| 3 | aegis-lib-power-outage | power-outage | sources/power-outage.ts, convert/power-outage.ts | ✅ Stage 2 (Node 版テスト56件 + Python 版 aegis-lib-power-outage-py テスト34件。v0.1.2 で F9 単位統一 軒→戸) |
| 4 | aegis-lib-telecom-outage | telecom-outage | sources/telecom-outage.ts, convert/telecom-outage.ts | ✅ Stage 2 (Node 版テスト16件 + Python 版 aegis-lib-telecom-outage-py テスト22件 = 鏡像16 + 契約6) |
| 5 | aegis-lib-evacuation | evacuation | sources/evacuation.ts, convert/evacuation.ts (ポータル + Yahoo フォールバック) | ✅ Stage 2 (Node 版テスト38件 + Python 版 aegis-lib-evacuation-py テスト50件) |
| 6 | aegis-lib-kawabou | river, dam | sources/kawabou.ts, convert/kawabou.ts (単一ソースが両種別を出すため同居) | ✅ Stage 2 (Node 版テスト10件 + Python 版 aegis-lib-kawabou-py テスト14件 = 鏡像10 + 契約4)。**v0.2.0 (2026-12-03): 分割巡回を実装** — `KawabouShardRotation` で水系を K 分割 (既定10) し1回1シャードだけ取得、残りはキャッシュの統合スナップショットを返す (ハブ判断記録 2 の恒久対策)。両版テストは Node 14件 / Python 18件。ハブ再有効化はピン上げ + rotation 保持 + 間隔見直しが別途必要 (各 repo の DESIGN.md §5/§3) |
| 7 | aegis-lib-heat | heat | sources/wbgt.ts, convert/wbgt.ts | ✅ Stage 2 (Node 版テスト8件 + Python 版 aegis-lib-heat-py テスト10件) |
| 8 | aegis-lib-foreign | quake (国外分) | sources/foreign.ts, convert/foreign.ts (USGS / EMSC / BMKG / CWA) | ✅ Stage 2 (Node 版テスト30件 + Python 版 aegis-lib-foreign-py テスト32件) |
| 9 | aegis-lib-jma-typhoon | typhoon | sources/jma.ts, convert/jma.ts, convert/jma-typhoon-detail.ts (bosai JSON) | ✅ Stage 3 (Node 版テスト12件 + Python 版 aegis-lib-jma-typhoon-py テスト15件 = 鏡像12 + 契約3) |
| 10 | aegis-lib-wolfx | eew (Wolfx 分) | sources/wolfx-ws.ts, sources/wolfx.ts, convert/wolfx.ts | ✅ Stage 4 (Node 版テスト14件 = ハブの単体11件 + HTTP 3件 / Python 版 aegis-lib-wolfx-py テスト17件 = 鏡像 + 契約。座標キー規則と深さ解釈は本段で aegis-lib-core-py へ追加) |
| 11 | aegis-lib-p2p | quake, eew, tsunami (P2P 分) | sources/p2p.ts, convert/p2p.ts (parseP2pTime 等の P2P 固有ヘルパもここへ) | ✅ Stage 4 (Node 版テスト19件 = ハブの変換11件 + 取得8件 / Python 版 aegis-lib-p2p-py テスト23件 = 鏡像19 + 契約4。fetchJsonWithRetry / HttpError と parseP2pTime / formatP2pTime の正の置き場は本パッケージ。core-py へ haversine_km を追加) |
| 12 | aegis-lib-dmdss | quake, tsunami, eew, warning (DMDSS 分) | sources/dmdss-ws.ts, convert/dmdss.ts | ✅ Stage 4 (Node 版テスト20件 + Python 版 aegis-lib-dmdss-py テスト31件 = 鏡像14 + WS 7 + 契約10。汎用 XML パーサは本段で aegis-lib-core-py へ追加) |
| 13 | aegis-lib-jma-xml | warning, flood, sediment, tornado, record-rain, linear-rain, volcano, quake-advisory, weather-info (+ v0.2.0 で marine-warning, marine-forecast, forecast, outlook) | sources/jma-xml.ts, convert/jma-xml.ts, convert/xml.ts の電文共通部, convert/jma.ts の警報共通表 | ✅ Stage 5 (Node 版テスト47件 + Python 版 aegis-lib-jma-xml-py テスト57件 = 鏡像47 + 契約10。電文共通部 parseTelegramParts の正は本パッケージ。津波観測・LPGM は防災情報XML 経路には存在せず DMDSS 経路のみのため対象外)。v0.2.0 で海上・予報系4種別を追加 (テスト Node 61件 / Python 72件)。v0.2.1 で core v0.2.0 へ追随し、封筒の Omit 差し替えを解消 |
| 14 | aegis-lib-fdma | fdma-report (種別22、新規追加) | — (ハブ未組み込み。消防庁「災害情報」HTML 索引 + 被害報 PDF の座標ベース解釈) | ✅ 新規 (Node 版テスト23件 + Python 版 aegis-lib-fdma-py テスト21件)。前提だった core への EventKind `fdma-report` / SourceId `fdma` 追加は core v0.2.0 で完了し、本パッケージは v0.1.1 で追随 (FdmaEvent は通常の A2sEventBase 継承へ解消。PDF 処理は本パッケージ内に留める) |
| 15 | aegis-lib-road-closure | road-closure (種別27、新規追加) | — (ハブ未組み込み。国土交通省「道路情報提供システム」地域別一覧 HTML + NEXCO東日本発表 RSS) | ✅ 新規 v0.1.0 (Node 版テスト25件 + Python 版 aegis-lib-road-closure-py テスト23件 = 鏡像 + 契約3)。語彙 (EventKind `road-closure` / SourceId `mlit-road`) は core v0.3.0 で登録済み。スナップショット型 (解除検知はハブ側)。JARTIC は業務契約が必要なため不採用、NEXCO 交通情報サイトのスクレイピングも規約 (再表示禁止) のため不採用 (各 repo の DESIGN.md)。計画のみの追加経路 (X API / iHighway メール) も DESIGN に記録。ライブ確認: 両版とも 1,314件・失敗0 |
| 16 | aegis-lib-xroad | traffic-anomaly (種別28、新規追加) | — (ハブ未組み込み。国土交通省「交通量API」(xROAD) の WFS 取得 + 呼び出し側保持のベースラインによる交通量激減の検知。渋滞そのものではなく通行止め・重大事故の代理指標) | ✅ 新規 v0.1.0 (Node 版テスト21件 + Python 版 aegis-lib-xroad-py テスト24件 = 鏡像21 + 契約3)。core v0.3.0 に依存するが EventKind `traffic-anomaly` / SourceId `xroad` は未登録のため下書き型は暫定定義 (fdma v0.1.0 と同じ形)。語彙登録は core v0.6.0 で登録済み (2026-12-08、タグ付け済み) → Node 版は v0.1.1 で追随済み (core v0.8.0 依存、暫定型を解消し通常の A2sEventBase 継承へ。あわせてベースライン集約を標本そのままから日別中央値へ変更し状態形式を version 2 とした。テスト21件)。Python 版 aegis-lib-xroad-py も 2026-12-09 に v0.1.1 へ追随 (core-py v0.8.0 依存、日別中央値集約 + 状態形式 version 2、テスト25件 = 鏡像 + 契約)。フィクスチャは 2026-12-03 の実取得のみ (発火シナリオは実測値の組み立てを CAPTURE.md に明記) |

- Python 版は各リポジトリの兄弟として `aegis-lib-<kind>-py` を
  並べる (基盤は `aegis-lib-core-py`)。全数が揃うと Node 17 +
  Python 17 = 34 リポジトリになる
- 21種別の所在: tide / lightning / power-outage / telecom-outage /
  evacuation / heat / typhoon は専用リポジトリ。river + dam は
  kawabou 同居。quake は foreign / p2p / dmdss の3経路、eew は
  p2p / dmdss / wolfx の3経路、tsunami は p2p / dmdss (+観測報は
  jma-xml)、warning は dmdss / jma-xml の2経路に分かれる。
  追加5種別 (種別22〜26) は fdma-report が aegis-lib-fdma、
  marine-warning / marine-forecast / forecast / outlook が
  aegis-lib-jma-xml (v0.2.0) に所在し、語彙は core v0.2.0 に
  収録済み (ハブ組み込みは次段)。種別27 road-closure は
  aegis-lib-road-closure (行15) に所在し、語彙
  (`road-closure` / `mlit-road`) は core v0.3.0 に登録済み
  (当初案の repo 名 aegis-lib-mlit-road は不採用となり、
  実際に作られたのは aegis-lib-road-closure)。種別28
  traffic-anomaly は aegis-lib-xroad (行16) に所在し、
  語彙登録は core v0.6.0 で登録済み (2026-12-08、タグ付け済み)
- jma-xml を最後に回す理由: フィード巡回と既読管理 (変換成功時のみ
  既読化、判断記録 37) を9種別で共有する最大の共有塊であり、
  経路内を種別モジュールに分ける内部整理が先に要るため

## 3. 移行順序

1. ✅ Stage 1: core + tide (雛形の実証)
2. Stage 2: 自己完結したスクレイパ系 — power-outage → telecom-outage
   → evacuation → heat → lightning → kawabou → foreign
   (いずれも単独ソースで、fetch-text / fetch-json と core ログへの
   依存だけ。1種別ずつ「抽出 → 単体テスト → ハブ側の結線はまだ
   触らない」を繰り返す。各段は Node 版の抽出に続けて Python 版の
   移植 + 契約テストまで終えてから次へ進む (§7))
3. Stage 3: jma-typhoon (bosai JSON。jma.ts の取得作法は core の
   fetchJson と揃える)
4. Stage 4: プッシュ系 — wolfx → p2p → dmdss (WebSocket の再接続・
   ハートビート作法が経路ごとに違うため、1経路ずつ)
5. Stage 5: jma-xml (内部を種別モジュールへ整理してから抽出)
6. ✅ Stage 6: ハブ結線 (2026-12-03 実施、ブランチ
   feat/hub-use-libs。本番反映は別便で未実施) — ハブが各パッケージ
   を pin して import する形へ切り替え、ハブ内の旧 sources/convert
   を削除する。**この段だけがハブの動作に触る**ため、本番反映とは
   別便で、ハブ統合テスト全通過 + 影検証 (同一フィクスチャで新旧の
   下書きが一致) を条件にする
   - pin: core + 経路別13は v0.1.1、tide と power-outage は
     v0.1.2 (power-outage は F9 単位統一 軒→戸 の修正分)。
     package-lock.json でコミットまで固定 (依存は git+https 形式、
     下記のデプロイ可否修正を参照)
   - ハブに残ったもの: ポーリング統括・イベントストア・配信・
     設定・マスターデータ。src/sources / src/convert / util.ts /
     fetch-text.ts は削除。store の parseP2pTime は aegis-lib-p2p
     から、ログ・エラー・UA 等は aegis-lib-core から import
   - テスト: 種別単体テスト (移行前ハブ 501 件中 324 件相当) は
     各ライブラリのスイートへ移行済みのためハブから削除。ハブは
     統合テスト 174 件 + 新設の契約テスト
     (tests/lib-contracts.test.ts、pin 版数と公開 API の実行時
     存在を固定) = 177 件全通過。あわせて全21種別の登録スモーク
     (実フェッチャ・実 WS クライアントで Hub を構築) も通過
   - ライブラリ側の不足 (gap) は無し: 全13経路 + 基盤について、
     ハブが必要とする取得オプション (送信プロキシ
     A2S_OUTAGE_PROXY_URL を含む) と型が揃っており、結線は
     import の差し替えのみで完了した (tsc クリーン)
   - ✅ デプロイ可否の修正 (2026-12-03、コミット 3582602):
     当初 lockfile の resolved が git+ssh で、台2 の `npm ci` には
     GitHub への SSH 鍵が要る状態だった。台2 で取得経路を実測した
     ところ https は疎通 (ls-remote 成功)、ssh は鍵が無く失敗
     (authorized_keys のみ、ホスト鍵検証も未了) を確認。ライブラリ
     は全て公開リポジトリのため、package.json の依存指定と
     lockfile の resolved を **git+https 形式へ統一**した (npm は
     github 向け git 依存の resolved を git+ssh に正規化して
     書き戻すため、resolved は同一コミット SHA のまま手で https
     へ揃えた)。検証: SSH を無効化した環境 (GIT_SSH_COMMAND=
     /bin/false) でのクリーン `npm ci` が成功し、全14パッケージが
     prepare ビルド済みで入ることを確認。契約テスト 3/3 通過、
     ハブ起動スモークで取り込み経路21本の登録と実イベントの
     取り込みを確認。これにより台2 を含む鍵なし環境でも
     `npm ci` がそのまま通る
   - 📌 新5種別 (fdma-report / marine-warning / marine-forecast /
     forecast / outlook) のハブ組み込み用 pin (2026-12-03 準備
     完了、組み込み自体は次段): core **v0.2.0** (語彙へ5種別と
     経路 fdma を追加、SOURCE_IDS を新設)、jma-xml **v0.2.1**
     (core v0.2.0 追随、封筒の Omit 差し替えを解消)、fdma
     **v0.1.1** (同)。Python 版も同版数でタグ付け済み。
     ライブラリ側リポジトリの package-lock は npm の正規化で
     resolved が git+ssh 形式になるが、これはライブラリ同士の
     開発用ロックであり、ハブ側は自リポジトリの lockfile で
     git+https へ揃える (上記のデプロイ可否修正と同じ扱い)

## 4. ハブの取り込み方式 (推奨: npm の git 依存 + タグ pin)

推奨: `"aegis-lib-tide": "github:aegis-app/aegis-lib-tide#v0.1.0"`
の形で package.json に書き、package-lock.json でコミットまで固定する。

- 理由: 全リポジトリが aegis-app org 内に揃うため、npm レジストリへの
  公開 (公開/有料プライベート) を新設せずに済む。各パッケージは
  `"prepare": "npm run build"` で git 取得時に自前ビルドし、dist は
  コミットしない (雛形2つは現状 main フィールド参照のみのため、
  結線段までに prepare を足す)
- 代替案と不採用理由:
  - npm レジストリ公開: 公開範囲の判断と公開作業が種別ごとに発生し、
    現時点では過剰。将来、ファミリー外へ配る話が出たら再検討
  - GitHub Packages: 取得側に認証設定が要り、台2 のデプロイ手順
    (git archive + サーバービルド) と相性が悪い
  - モノレポ (npm workspaces): ユーザー決定が「種別ごとに
    リポジトリ」のため不採用
- ⚠️ 結線段 (Stage 6) の事前確認: 台2 がプライベートリポジトリを
  git 取得できること (デプロイ用鍵の権限)。取得できない場合は
  ライブラリリポジトリを公開にするか、ビルド済み tarball を
  ハブのリポジトリへ同梱する方式へ切り替える

## 5. テストの置き場

- **種別パッケージへ移る**: convert-\<kind\>.test.ts と
  \<kind\>-source.test.ts (変換と巡回の単体テスト、実フィクスチャ
  ごと)。雛形 tide では convert 9件 + source 4件 = 13件が移った
- **ハブに残る**: hub.test.ts、\<kind\>-hub.test.ts (ポーリング・
  健全性記録・ストア統合の統合テスト)、ingest-sources.test.ts、
  store / server / master / config のテスト。取得関数はパッケージ
  境界でスタブする (現行の tideFetcher 等の差し替え口を維持)
- **結線段で足す**: ハブに「pin した版数の公開 API が想定どおりか」
  の契約テスト (型で担保できない実行時エクスポートの確認) を
  種別ごとに1件
- **Python 版に移る**: Node テストの鏡像 (同じフィクスチャ・同じ
  期待値) + 言語間契約テスト (Node 版の出力を期待値 JSON として
  同梱し、Python 版の出力の完全一致を固定)。Stage 1.5 の tide では
  鏡像13件 + 契約4件
- 効果: 種別の変更では、そのパッケージのテスト (数十件規模) だけを
  回せばよくなり、ハブ全494件はハブ側の変更時と結線時のみに絞れる

## 6. Stage 1 で決めたこと (判断メモ)

1. core の types は封筒と語彙のみ。津波語彙 (TSUNAMI_KINDS 等) の
   ような種別寄りの語彙は、その種別のパッケージへ置く
2. convert/xml.ts は汎用パーサだけを core へ。電文共通部
   (parseTelegramParts / HeadlineInfo / bodyTextOf) は jma-xml
   パッケージへ (Stage 5)
3. util.ts の parseP2pTime / formatP2pTime は P2P 固有として core に
   入れず、aegis-lib-p2p へ (Stage 4)。roundedCoordKey / eewBaseKey は
   複数経路で一致が必須のため core に置いた
4. tide の取得は core の fetchJson (label: "気象庁") へ寄せ、
   エラーメッセージと作法 (UA + 15秒) を従来と一致させた
5. ローカル開発中は `"aegis-lib-core": "file:../aegis-lib-core"` で
   参照する。GitHub リポジトリ作成後に git 依存表記へ切り替える

## 7. 二言語方針 (Stage 1.5 で追加、2026-12-03)

利用者は外部開発者 (自分のプログラムへ解析処理を組み込む) と
確定したため、各種別ライブラリは Node 版と Python 版の両方を出す。

1. **リポジトリ**: すべて aegis-app org の公開リポジトリ。名前は
   Node 版 `aegis-lib-<kind>`、Python 版 `aegis-lib-<kind>-py`
   (基盤は `aegis-lib-core` / `aegis-lib-core-py`)
2. **挙動の正は Node 版**。Python 版は移植であり、共有 JSON
   フィクスチャを契約として、Node 版の出力を期待値 JSON にした
   契約テストで完全一致を固定する。出力に影響する JavaScript の
   癖は Python 版で再現する (前例: 観測点マスタの並び順は
   Object.keys の整数様キー規則まで再現した。680市町村中517件が
   該当し、ファイル順とは一致しない)。再現せず残す表現差は各
   パッケージの README とモジュール冒頭に明記する
3. **版数**: semver のタグを両言語で揃える (例: Node v0.2.0 と
   Python v0.2.0 は同じ挙動)。挙動を変える修正は両版に同じ
   バンプを適用し、片方だけ先行させない
4. **Python 版の作法**: 標準ライブラリのみ (Python 3.11+)、
   型は dataclass、属性は snake_case とし、`to_dict()` で Node 版と
   同一の camelCase 辞書を返す。テストは stdlib の unittest で
   追加依存なしに回せるようにする
5. **Python 基盤 (aegis-lib-core-py) は最小に保つ**: 現状は取得
   (fetch/UA + 15秒)、ファミリー共通ログ形式、数値解釈
   (num_or_null) のみ。curl フォールバック・XML・座標キー規則
   などは、それを必要とする種別の移植段で初めて足す
6. **README**: 各リポジトリに両言語の最小組み込み例を載せる
7. **ライセンス**: 外部開発者の組み込みを前提に、ライブラリ群は
   **MIT を推奨**する (ハブ本体のライセンス判断とは切り離す)。
   ただし最終決定はユーザーに委ねる — Apache-2.0 や非公開化を
   望む場合はそちらに従い、LICENSE ファイルは決定後に各
   リポジトリへ置く (Stage 1.5 時点では未配置)
