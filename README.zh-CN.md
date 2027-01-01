# MCViewer — 在浏览器中探索 Minecraft Java 版世界

[English](README.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md)

[打开 MCViewer](https://mcv.riyo.me/)

在电脑、手机或平板上打开 Minecraft Java 版存档，以 3D 视角走进建筑、飞越地形，还可以邀请好友一起放置和破坏方块。没有存档也可以从 14 个教程和混搭包世界中选择一个开始探索。

![Minecraft Java Edition — MCViewer](docs/screenshots/desktop-gameplay.png)

## 打开世界

1. 进入**选择世界 → 添加世界**，选择包含 `level.dat` 和 `region/*.mca` 的文件夹或 ZIP 压缩包。在手机上，先点**游戏**。
2. 如需使用资源包，选择资源包 ZIP 文件，再点**添加世界**。MCViewer 读取 Java 版主世界，部分方块会用相近的方块代替。暂不支持基岩版的 `.mcworld` 文件。

每次从**示例世界**进入都会重新开始。选择**保存并返回标题画面**后，可以在**选择世界**中根据缩略图和创建时间找到存档并继续游戏。

修改保存在当前浏览器的本站数据中，原始文件保持不变。清除网站数据会删除本地存档。

## 邀请好友

在**多人游戏**中选择新的示例世界或已有存档，再设置物理破坏模式和资源包。新示例世界的多人设置与单人设置相互独立。选择已有存档会沿用其设置和修改。

选择**创建 → 复制邀请链接**，将链接发给一位好友，再点**游戏**。房主需要保持标签页打开。好友打开链接后选择**加入 → 游戏**。

分享导入的世界时，所选文件会通过 WebRTC 发送给好友，大小上限为 128 MiB。请只邀请你信任的人。房主保存双方的修改，资源包不会发送给好友。

## 离线游玩

安装应用后，先联网打开一次。对于已保存的示例世界，选择**下载以离线游玩**，等到显示**可离线游玩**后再断网。

## 开发指南

Node.js 22.12+ · TypeScript · Three.js · Vite

```sh
npm ci
npm run dev
```

[开发指南 (English)](README.md#development) · [Cloudflare Workers & R2](docs/hosting.md) · [致谢](public/menu/credits.html)

这是非官方项目，未经 Mojang、Microsoft、Nintendo 或 4J Studios 认可，与上述公司无关联。游戏素材的权利归各自的权利人所有。
