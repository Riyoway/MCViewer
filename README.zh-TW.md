# MCViewer — 在瀏覽器中探索 Minecraft Java 版世界

[English](README.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md)

[開啟 MCViewer](https://mcv.riyo.me/)

在電腦、手機或平板上開啟 Minecraft Java 版存檔，以 3D 視角走進建築、飛越地形，也能邀請好友一起放置和破壞方塊。手邊沒有存檔，也可以從 14 個教學與混搭包世界中挑一個來探索。

![Minecraft Java Edition — MCViewer](docs/screenshots/desktop-gameplay.png)

## 開啟世界

1. 前往**選擇世界 → 新增世界**，選取包含 `level.dat` 和 `region/*.mca` 的資料夾或 ZIP 壓縮檔。在手機上，請先點選**遊戲**。
2. 如需使用資源包，請選取資源包 ZIP 檔，再按**新增世界**。MCViewer 會讀取 Java 版主世界，部分方塊會以相近的方塊替代。目前不支援基岩版的 `.mcworld` 檔案。

每次從**範例世界**進入都會重新開始。選擇**儲存並返回標題畫面**後，就能在**選擇世界**中依縮圖和建立時間找到存檔，繼續遊戲。

變更會儲存在目前瀏覽器的網站資料中，原始檔案維持不變。清除網站資料也會刪除本機存檔。

## 邀請好友

在**多人遊戲**中選擇新的範例世界或現有存檔，再設定物理破壞模式與資源包。新範例世界的多人設定與單人設定彼此獨立。選擇現有存檔則會沿用原有設定與變更。

選擇**建立 → 複製邀請連結**，將連結傳給一位好友，再按**遊戲**。房主須保持分頁開啟。好友開啟連結後，選擇**加入 → 遊戲**。

分享匯入的世界時，所選檔案會透過 WebRTC 傳送給好友，大小上限為 128 MiB。請只邀請你信任的人。房主會儲存雙方的變更，資源包不會傳送給好友。

## 離線遊玩

安裝應用程式後，請先連上網路開啟一次。若要離線遊玩已儲存的範例世界，請選擇**下載以離線遊玩**，等到畫面顯示**可離線遊玩**再中斷連線。

## 開發指南

Node.js 22.12+ · TypeScript · Three.js · Vite

```sh
npm ci
npm run dev
```

[開發指南 (English)](README.md#development) · [Cloudflare Workers & R2](docs/hosting.md) · [致謝](public/menu/credits.html)

本專案為非官方作品，未經 Mojang、Microsoft、Nintendo 或 4J Studios 認可，亦與上述公司無關。遊戲素材的權利歸各權利人所有。
