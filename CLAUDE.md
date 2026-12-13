# このリポジトリについて

AI対戦型のNPBドラフト＆スタメン編成シミュレーター（単一HTMLの静的サイト、ビルド不要）。
GitHub Pagesでそのまま公開している。主なファイル:

- `index.html` — ゲーム本体
- `howto.html` — 遊び方・ルール説明
- `players.html` — 選手名鑑、`rankings.html` — ポジション別ランキング（どちらも一覧は `npm run build:player-pages` が `index.html` の`initialDatabase`と`getPosScore()`から作って HTML に書き込む。手で書き写さない。2026-12-13 に検索に戻すため fetch で表示する形をやめた。名鑑には `MLB_DATABASE`・`OB_DATABASE` も載せ、追加の日〔`mlb.from`・`ob.from`〕より前の選手はページの側で出さない。MLB組・OBを足したときも作り直す）
- `changelog.html` — 更新履歴
- `devblog.html` — 開発ブログ（連載形式）
- 「野球くじ(β)」（`lottery.html` / `lottery-big.html` / `lottery-shop.html` と `js/lottery-core.mjs`・`js/big-lottery-core.mjs`・`js/shop-items.mjs`、
  運用スクリプト `scripts/lottery-*.mjs`、ルールのテスト `tests/firestore-rules/`、`lottery-firestore.rules`）は、**2026-11-30 にリポジトリから取り下げた**
  （オーナー判断。2026-10-02 から休止していた。AdSense の審査で賭けごとと誤解されないようにするため）。ファイルは git の履歴に残っているので、
  再開するときは取り下げたコミット（「野球くじ(β)を取り下げ」）を `git revert` する。Firebase のくじ用のプロジェクトとデータは別に残っている。
  ドラフトの抽選（くじ引き）の演出はこれとは関係なく、そのまま。

## 内部資料の置き場所

このリポジトリはPublic。ロードマップ・収益/KPI・運営手順書・未公開企画の検討資料などの内部資料は、
非公開リポジトリ`emijuri0514-gif/baseball-draft-internal`に作成し、こちらの`docs/`には置かない。
公開データファイルの形式説明（`docs/DRAFT_*_JSON_SPEC.md`など、公開しても実害のない技術仕様）は
引き続きこちらに置いてよい。

## 更新のたびに必ずやること

ゲームの挙動・見た目・ロジックに関わる変更（バグ修正、AIロジック調整、UI変更、新機能追加など）を行ったら、
コードの変更だけで終わらせず、**必ず以下の2つも同じタイミングで更新する**:

1. **`changelog.html`**: `<ol>`の一番上（最新）に、変更内容を1〜2文で簡潔にまとめた`<li>`を追加する。
   既存のエントリと同じ見た目（タイムラインのドット＋見出し＋説明文）に合わせる。

2. **`devblog.html`**: 目次（`<nav>`内の`<ol>`）に新しい回を追加し、本文にも「第◯回：〜」という
   新しい`<article>`を追加する。**既存の回と同じトーンで書くこと**:
   - 一人称（僕）の日記っぽい自然な文体。堅い説明文やプレスリリース調にしない
   - 「〜という報告が来た」「気づいたら〜だった」のように、何が起きて・何に気づいて・どう直したか、
     という経緯を具体的に語る（抽象的な要約で済ませない）
   - 実際の数値・選手名・スクリーンショットで気づいた話など、具体性のあるディテールを入れる
   - 自分のミスや遠回りも隠さず書く（例: 係数の平均がズレて別の偏りを生んだ、など）
   - 「〜してみた」「〜だと思う」など、断定しすぎない自然な語尾を混ぜる
   - 長さは既存の回と同程度（2段落前後）でよい

## 文章を書くときの方針（読み物・開発ブログ・note。2026-11-13 オーナー判断）

- 整いすぎた構成、左右対称の型（「まず〜。次に〜。最後に〜」が毎回そろう、見出しと箇条書きが同じ形で並ぶ等）、無難な言い回しを避ける
- 「〜できます」「ぜひ〜してください」で毎回締めない
- 作っている本人が、その場で説明しているような言葉にする
- ただし、作り話の体験談や根拠のない数字は入れない（数字は実際に計算したものだけ。作成日と条件を書く）
- AdSense の審査で読まれる読み物は、読みやすさと正確さを優先し、くだけすぎない（開発ブログ・note ほど崩さない）
- 書き終えたら、AIらしい型が残っていないか自分で読み直してから出す

## 画面を作る・直すときは「AIっぽさを消す決まり」で見直す（2026-12-01 オーナー決定）

非公開リポジトリの`docs/DESIGN_SYSTEM_E.md`の「6. AIっぽさを消す決まり」（色は朱赤1色だけ・光らせない・絵文字をアイコン代わりにしない・意味のない飾りを外す・掛け声を使わない・強弱は大きさで・余白の数字を決める・全部を同じ箱にしない・グラフに軸と単位と日付）の9つで、
出す前に毎回見直す。当てはまる所は直してから出し、直さない理由がある所は運営者への報告に書く。サイト全体の調べは同じ場所の`docs/DESIGN_AI_LOOK_AUDIT_2026-12-01.md`。

どちらのページも見た目のトーン（2026-11-08から紙白の背景・墨色の文字・明朝体の見出しの`css/paper.css`。Tailwind、端末標準の日本語フォント）を崩さないこと。
更新履歴の点は`<span class="absolute -left-[9px] w-4 h-4 rounded-full p-dot is-new"></span>`、見出しは`p-mincho`、開発ブログの見出しは`p-h2`を使う。

軽微な文言修正やタイポ直しなど、ユーザーに変更として認識されないレベルのものまで律儀に書く必要はない。
「何かが変わった・直った・追加された」と言えるレベルの変更が対象。

## Tailwind CSSはビルド済みのファイルを使う

2026-09-30にPlay CDN（`cdn.tailwindcss.com`）をやめ、全ページで`css/tailwind.css`（ビルド済み・1ファイル）を読み込む形にした。
- **HTMLやJSでTailwindのクラスを追加・変更したら、必ず`npm run build:css`を実行し、`css/tailwind.css`も一緒にコミットする**。
  忘れると本番でそのクラスだけ効かない（PRではGitHub Actionsの「Tailwind CSS is up to date」が失敗して知らせる）。
- ビルドはソース中の文字列からクラス名を拾う。`'bg-' + color`のように**クラス名を文字列の組み立てで作らない**
  （作る場合は`tailwind.config.js`の`safelist`に列挙する）。`TEAM_STYLE`のように完全なクラス名を文字列で持つのは問題ない。
- `<link rel="stylesheet" href="css/tailwind.css">`は各ページの`<head>`の**最後（ページ内`<style>`より後）**に置く。
  Play CDNと同じ順序にして、同じ詳細度ならTailwind側が勝つ挙動を保つため。新しいページを作るときも同じ位置に置く。
- 詳しい再生成手順・見た目の比較方法は非公開リポジトリの`docs/TAILWIND_BUILD.md`。

## 過去にハマった実装上の注意点（再発防止）

コード中の`★`コメントに経緯が詳しく書かれているが、特に同じ問題を繰り返しやすいものをここに抽出しておく。
新しい画面・スタイルを追加するときは先にこれを確認すること。

- **`justify-center` + `overflow-y-auto`は中身がビューポートより高いと上端が見切れる**（Pixel等の縦長でない端末で発生）。
  中央寄せしたいラッパーには`justify-center`ではなく`my-auto`を使う（auto marginは入りきらない時は0に潰れるため、
  どんな高さでも上端からスクロールして辿り着ける）。
- **`position: fixed` + `overflow-y-auto`な要素に直接背景画像を敷くと、スクロールしても背景だけ動かない**
  （背景が要素自身のボックス基準で固定されるため）。背景はfixedな親ではなく、中身を包む内側の
  通常フローのブロック（`stadium-bg`/`lottery-bg`/`lineup-bg`など）に付けること。
- **Tailwindのユーティリティクラス（`.fixed`など）で位置指定済みの要素に、独自CSSクラスで`position`を
  再宣言しない**。同じ特異性のクラス同士はスタイルシート内の後勝ちになり、意図せずTailwind側に
  上書きされて`position:fixed`が効かなくなることがある。
- **flexアイテムの上に`::after`などの疑似要素を重ねて使うときは、実コンテンツ側に明示的に
  `position: relative; z-index: 1;`を付ける**。flexアイテムは`z-index: auto`でも
  `position: relative; z-index: 0`相当で描画されるため、後から生成される`::after`が実コンテンツの
  上に乗ってしまうことがある（`::before`だけの場合は実コンテンツが後から描画されるので問題にならない）。
- **AI採点・AIドラフト評価の重み（`BATTER_TOOL_WEIGHT`や`ORDER_WEIGHTS`など）を調整するときは、
  理論値だけで判断しない**。Playwrightで実際に12球団分のドラフト・スタメン編成をシミュレーションし、
  特定の選手タイプ（5ツール型・長距離砲など）に偏っていないかを検証してから確定する。
- **日本語のWebフォント（Noto Sans JPなど）をGoogle Fontsから読み込まない**。Noto Sans JPは@font-faceが
  約380個あり、適用時のスタイル計算だけで低速端末では約3秒かかり、PageSpeed Insightsのモバイル評価を大きく
  下げていた（2026-09-29に端末標準フォントへ切り替え）。日本語は全ページ共通で
  `"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic Medium", "YuGothic", "Meiryo", sans-serif`
  を使う（Windowsで游ゴシックが細くかすれないよう"Yu Gothic Medium"を"YuGothic"より前に置く）。
  Webフォントは英字見出し用のOswald（index.htmlの`.font-sport`）だけで、`display=swap`＋`preconnect`で描画を止めずに読む。
- **canvas（シェアカード等）で長さが変わる文字列を描くときは、`fillText`の第4引数に最大幅を渡す**。
  canvasの`sans-serif`は端末ごとに実フォント（ヒラギノ／Noto／游ゴシック）が変わり、文字幅も変わるため。
- **野手の守備力（`fStats.def`）は、守備適性（捕一二三遊左中右）の数値のうち一番高いものを使う**（本職の数値ではない。
  2026-09-30にオーナー決定）。`bestPos`は先頭が本職（元の表の「ポジ」列）、その後ろに数値のある他の位置を値の高い順に並べ、
  表にない位置は推測で足さない。元の表は数値が詰まっていて隣の列を読み違えやすい（福永裕基で2回やった）ので、列見出しと突き合わせて読むこと。
- **選手データ（`initialDatabase`）やAIの指名・採点ロジック（`getAIPick`・`getPosScore`など）を変えたら、
  `npm run build:position-thresholds`でポジション残数ボードの基準表を作り直す**（約3分。見逃し0件でなければ書き込まれない）。
  対象の関数は`scripts/position-thresholds/source-hash.mjs`の`HASHED_NAMES`。変わったPRでは「Position board thresholds」チェックが警告を出す。
  手順の詳細は非公開リポジトリの`docs/POSITION_BOARD_THRESHOLDS.md`。
- **選手データ（追加・所属・能力値）やAIの指名・採点を変えたら、基準表の作り直しだけで終わらせない**。AIだけのドラフトで、
  ランクの出方・コンボ・結果画像のひと言（SHARE_STAT_MEANS）・実績「雑草魂」（WEEDS_LIMITS）を変更の前後で比べ、ずれていれば合わせてから出す。
  報告には「確かめたこと」と「確かめられなかったこと」を分けて書く（手順は非公開リポジトリの release スキル）。
- **同じ調整・同じ不具合の直しは2回で止める**。2回で決まらなければ、試したこと・結果・残っていること・選択肢をまとめて運営者の判断を待つ。
- **選手データ（`initialDatabase`）や `getPosScore()` を変えたら、`npm run build:player-pages` で選手名鑑とポジション別ランキングも作り直す**。
  作り直し忘れは、PRの「Player pages (meikan and rankings)」チェックが知らせる。
- **選手データ（`initialDatabase`）を変えたら、`npm run build:anything-players` で `data/anything-draft-players.json` も作り直す**。
  なんでもドラフトのテンプレート（12球団の推し選手・応援歌）は、index.html の中身を読まずにこのJSON（名前と球団だけ）を読む。
  作り直し忘れは、PRの「Anything-draft players data」チェックが知らせる。
- **選手データを新規追加するときは、`id`に週刊ベースボールONLINE（`sp.baseball.findfriends.jp`）の
  実在の選手ページIDをそのまま使う**。仮の連番などを入れると「選手詳細を見る」リンクが壊れる
  （過去に82人分やってしまい、後から実IDへの差し替えが必要になった）。
