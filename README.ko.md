# MCViewer — 브라우저에서 보는 Minecraft Java Edition 세계

[English](README.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md)

[MCViewer 열기](https://mcv.riyo.me/)

컴퓨터나 휴대폰에서 Minecraft Java Edition 저장 파일을 열고 3D로 둘러보세요. 건물 안을 걷거나 하늘을 날며 지형을 살펴보고 친구와 함께 블록을 놓을 수 있습니다. 저장 파일이 없어도 튜토리얼과 매시업을 포함한 샘플 세계 14개를 즐길 수 있습니다.

![Minecraft Java Edition — MCViewer](docs/screenshots/desktop-gameplay.png)

## 세계 열기

1. **세계 선택 → 세계 추가**에서 `level.dat`와 `region/*.mca`가 들어 있는 폴더나 ZIP 파일을 선택하세요. 휴대폰에서는 **플레이**를 먼저 누르세요.
2. 원하면 리소스 팩 ZIP 파일을 선택한 뒤 **세계 추가**를 누르세요. Java Edition의 오버월드를 불러오며 일부 블록은 다른 블록으로 표시됩니다. Bedrock Edition의 `.mcworld` 파일은 지원하지 않습니다.

**샘플 세계**는 열 때마다 처음부터 시작합니다. **저장하고 타이틀로 나가기**를 누르면 **세계 선택**에 저장됩니다. 이어서 플레이하려면 미리 보기와 생성 날짜를 보고 저장한 세계를 선택하세요.

변경 사항은 이 브라우저의 사이트 데이터에 저장되며 원본 파일은 그대로 유지됩니다. 사이트 데이터를 지우면 저장한 세계도 사라집니다.

## 친구와 함께 플레이하기

**멀티플레이**에서 새 샘플이나 저장한 세계를 선택하고 물리 파괴 모드와 리소스 팩을 설정하세요. 새 샘플의 설정은 싱글플레이와 별개입니다. 저장한 세계를 선택하면 기존 설정과 변경 사항이 유지됩니다.

**만들기 → 초대 링크 복사**를 누르고 친구 한 명에게 링크를 보낸 뒤 **플레이**를 누르세요. 호스트는 탭을 열어 두세요. 친구는 링크에서 **참가 → 플레이**를 선택하면 됩니다.

가져온 세계를 공유하면 선택한 파일이 WebRTC를 통해 상대방에게 전송됩니다. 용량 제한은 128 MiB입니다. 신뢰할 수 있는 사람만 초대하세요. 변경 사항은 호스트가 저장하며 리소스 팩은 전송되지 않습니다.

## 오프라인 플레이

설치한 앱을 온라인에서 한 번 여세요. 저장한 샘플은 **오프라인 플레이용 다운로드**를 누르고 **오프라인 플레이 가능**이 표시되면 연결을 끊어도 됩니다.

## 개발 안내

Node.js 22.12+ · TypeScript · Three.js · Vite

```sh
npm ci
npm run dev
```

[개발 안내 (English)](README.md#development) · [Cloudflare Workers & R2](docs/hosting.md) · [크레딧](public/menu/credits.html)

Mojang, Microsoft, Nintendo, 4J Studios의 승인이나 제휴 없이 제작한 비공식 프로젝트입니다. 게임 자료의 권리는 각 권리자에게 있습니다.
