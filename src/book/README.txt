本の機能（写真集）。ファイル名の順につないで index.html に組み込まれる。
直すのはここのファイル。直したら C:\Tools\claude\devtools で node build.js（index.html は直接直さない）。
どのファイルも1つのプログラムの一部なので、単独では動かない。

01-start.js … 準備・画面の組み立て・見本
02-load-render.js … 写真の読み込み・描画
03-view.js … 表示の切り替え（一覧・見開き・メニュー）
04-move.js … 写真をドラッグで動かす
05-viewer.js … プレビュー・ページめくり・拡大
06-crop.js … 写真の調整画面
07-deco.js … 装飾（文字・画像）と自分のフォント
08-deco-editor.js … 装飾の編集画面・複数選択・整列
09-mystyle.js … マイスタイル
10-export.js … 書き出し（JPG・PDF・まとめて）
11-gphotos.js … 書き出し先の Google フォト・1枚ずつ
12-pages-settings.js … ドロップ・ページ数・設定の記憶
13-start-screen.js … 最初の画面・背景
14-tour.js … はじめての案内
15-save.js … 作業の保存（自動保存・BOOKファイル）
16-open-recent.js … BOOKを開く・続きから・アーカイブ
17-back.js … ブラウザの「戻る」
18-drive.js … Google ドライブとの接続・保存
19-share.js … 共有リンク（作る・更新・設定・一覧）
20-preview-open.js … 下見で先に開く
21-web-ui.js … Web版の画面
