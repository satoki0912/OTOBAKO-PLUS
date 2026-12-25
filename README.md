# おとばこplus

フィギュアスケートの曲かけを、だれでも迷わずできるアプリです。ブラウザで動き、一度開けばネットなしで使えます。

## 公開のしかた(GitHub Pages)

1. GitHub で新しいリポジトリ `otobako-plus` を作る(Public)
2. このフォルダの中身を、すべていちばん上の階層に上げる
3. Settings → Pages → Branch を `main` / `/(root)` にして Save
4. 数分待って `https://(ユーザー名).github.io/otobako-plus/` を開く

「おとばこ」「おとばこα」と同じユーザー名で公開すると、同じ端末の曲・スケーター・順番をそのまま使えます。

## 有料で売るときの置き場所

GitHub Pages は、有料サービスの置き場所には使えない決まりです([GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits))。試してもらうあいだは GitHub Pages で、売りはじめるときは Cloudflare Pages など、商用で使える所に同じファイルを置きます。ファイルはそのまま動きます。

住所が変わるので、おとばこ・おとばこα のデータは自動ではつながりません。バックアップを1回書き出して、新しい場所で読み込みます。

## 売りはじめるとき

`kanri.html` を開き、黄色いボタンの順に進めます(例:`https://(ユーザー名).github.io/otobako-plus/kanri.html`)。

1. かぎを作る(自分のブラウザの中だけに保存されます)
2. 申し込みページ(Stripe の支払いリンクなど)と、特定商取引法に基づく表記のページを入れる
3. `plan.txt` を保存して、上げ直す
4. 控えを保存する(**控えのファイルは、公開する場所に上げない**)

申し込みが届いたら「会員を追加」で利用コードを作り、案内の文を送ります。解約した人は「止める」を押して、`plan.txt` を上げ直します。

お試しが終わったあとの画面は、アドレスの最後に `#trial-end` を付けて開くと確かめられます。

お試しと利用コードは、アプリの中で確かめています。サーバーは使っていないので、くわしい人が中身を書き替えて使うことまでは防げません。

## ファイル

| ファイル | 中身 |
|---|---|
| `index.html` `style.css` `splash.js` | 画面・起動の演出 |
| `core.js` `sound.js` | 曲を流す・保存する・バックアップ・音質 |
| `ui.js` `ops.js` `set.js` | 画面の動き・時計とキー・設定 |
| `plus.js` `edit.js` `demo.js` | plus だけの機能・曲づくり・サンプル |
| `license.js` `plan.txt` | お試しと利用コード・販売の設定 |
| `board.html` | リンクボード(もう1つの画面用) |
| `kanri.html` | 会員と利用コードの管理(売る人だけが使う) |
| `feedback.txt` | フィードバックの送り先 |
| `i18n.js` | 5つの言語の言葉・使い方・Q&A |
| `sw.js` | ネットなしで使うための部品 |
| `code.html` `optical.js` `qr.js` | スマホから曲を受け取る |
| `converter.js` `converter.wasm.gz` | 音声の変換(ffmpeg、GPL。アプリとは別のプログラムとして動きます) |
| `LICENSES.txt` | 部品と文字のライセンス。いっしょに置いておく |

## 版を上げるとき

`sw.js` と `core.js` の `VERSION`、`index.html` の `obp-ver`、`i18n.js` の `OBP_I18N_VER` を同じ番号にします。`plan.txt` と `feedback.txt` は、番号を変えなくてもすぐに反映されます。
