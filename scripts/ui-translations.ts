// Viewer-specific text. Columns: Japanese, simplified Chinese, traditional Chinese, Korean.
export const translations:Record<string,[string,string,string,string]>={
  'Key Bindings':['キー割り当て','按键绑定','按鍵綁定','키 설정'],
  'Reset All Bindings':['キーをすべてリセット','重置所有按键','重設所有按鍵','모든 키 초기화'],
  'Select a binding to change it.':['変更するキーを選んでください。','请选择要更改的按键。','請選擇要更改的按鍵。','변경할 키를 선택하세요.'],
  'Press a key or mouse button.':['キーかマウスボタンを押してください。','请按键盘或鼠标按键。','請按鍵盤或滑鼠按鍵。','키 또는 마우스 버튼을 누르세요.'],  'Esc: Clear Binding':['Esc：割り当てを解除','Esc：解除绑定','Esc：解除綁定','Esc: 할당 해제'],  'Move Forward':['前進','向前移动','向前移動','앞으로 이동'],
  'Move Left':['左へ移動','向左移动','向左移動','왼쪽으로 이동'],
  'Move Back':['後退','向后移动','向後移動','뒤로 이동'],
  'Move Right':['右へ移動','向右移动','向右移動','오른쪽으로 이동'],
  'World and View':['ワールドと視点','世界与视角','世界與視角','세계와 시점'],
  'Attack / Break':['攻撃 / 破壊','攻击 / 破坏','攻擊 / 破壞','공격 / 파괴'],
  'Use / Place Block':['使用 / ブロック設置','使用 / 放置方块','使用 / 放置方塊','사용 / 블록 놓기'],
  'Pick Block':['ブロック選択','选取方块','選取方塊','블록 선택'],
  'Debug Overlay':['デバッグ表示','调试信息','除錯資訊','디버그 표시'],
  'Hotbar Slot {slot}':['ホットバー {slot}','快捷栏 {slot}','快捷欄 {slot}','핫바 {slot}'],
  'Previous Hotbar Slot':['前のスロット','上一个快捷栏位','上一個快捷欄位','이전 핫바 슬롯'],
  'Next Hotbar Slot':['次のスロット','下一个快捷栏位','下一個快捷欄位','다음 핫바 슬롯'],
  'Left Mouse':['左クリック','鼠标左键','滑鼠左鍵','마우스 왼쪽'],
  'Middle Mouse':['中クリック','鼠标中键','滑鼠中鍵','마우스 가운데'],
  'Right Mouse':['右クリック','鼠标右键','滑鼠右鍵','마우스 오른쪽'],
  'Wheel Up':['ホイール上','滚轮向上','滾輪向上','휠 위'],
  'Wheel Down':['ホイール下','滚轮向下','滾輪向下','휠 아래'],
  'Unbound':['未割り当て','未绑定','未綁定','할당 안 됨'],
  'Also assigned to {actions}':['{actions} と重複しています','也分配给了 {actions}','也分配給了 {actions}','{actions}에도 할당됨'],
  'Change {action}: {keys}':['{action}の割り当てを変更：{keys}','更改{action}：{keys}','更改{action}：{keys}','{action} 변경: {keys}'],
  'Reset {action}':['{action}をリセット','重置{action}','重設{action}','{action} 초기화'],
  'Destruction Mode':['物理破壊モード','物理破坏模式','物理破壞模式','물리 파괴 모드'],
  'Rocket Launcher':['ロケットランチャー','火箭发射器','火箭發射器','로켓 발사기'],
  'Adds the Rocket Launcher':['ロケットランチャーを追加','添加火箭发射器','加入火箭發射器','로켓 발사기 추가'],
  'Blast Radius':['爆破半径','爆炸半径','爆炸半徑','폭발 반경'],
  'Fire Interval':['連射間隔','连射间隔','連射間隔','연사 간격'],
  'Install App':['アプリをインストール','安装应用','安裝應用程式','앱 설치'],
  'Download for Offline Play':['オフライン用にダウンロード','下载以离线游玩','下載以離線遊玩','오프라인 플레이용 다운로드'],
  'Cancel Download':['ダウンロードを中止','取消下载','取消下載','다운로드 취소'],
  'Downloading World… {percent}%':['ワールドをダウンロード中… {percent}%','正在下载世界… {percent}%','正在下載世界… {percent}%','세계 다운로드 중… {percent}%'],
  'Available Offline':['オフラインでプレイ可能','可离线游玩','可離線遊玩','오프라인 플레이 가능'],
  'Download incomplete. Try again.':['ダウンロードが完了しませんでした。もう一度お試しください。','下载未完成，请重试。','下載未完成，請再試一次。','다운로드가 끝나지 않았습니다. 다시 시도하세요.'],
  'Preparing Offline Play…':['オフラインプレイの準備中…','正在准备离线游玩…','正在準備離線遊玩…','오프라인 플레이 준비 중…'],
  'Connect to prepare this world for offline play.':['オンラインでこのワールドのオフライン準備を行ってください。','请连接网络以准备此世界的离线游玩。','請連線以準備此世界的離線遊玩。','이 세계를 오프라인에서 플레이하려면 인터넷에 연결하세요.'],
  '{seconds} s':['{seconds}秒','{seconds} 秒','{seconds} 秒','{seconds}초'],
  'Terrain Scorch':['爆発跡の焦げ','地形焦痕','地形焦痕','폭발 자국 그을림'],
  'Debris Scorch':['破片の焦げ','碎块焦痕','碎塊焦痕','파편 그을림'],
  '{count} blocks':['{count}ブロック','{count} 格','{count} 格','{count}블록'],
  'Saving World...':['ワールドを保存中...','正在保存世界...','正在儲存世界...','세계 저장 중...'],
  'Could not save this world.':['ワールドを保存できませんでした。','无法保存此世界。','無法儲存此世界。','이 세계를 저장할 수 없습니다.'],
  'Quit to Title':['タイトルに戻る','返回标题画面','返回標題畫面','타이틀로 나가기'],
  'Invalid NBT list':['NBTリストが不正です','NBT列表无效','NBT清單無效','NBT 목록이 잘못되었습니다'],
  'Unsupported chunk compression type':['未対応のチャンク圧縮形式','不支持的区块压缩类型','不支援的區塊壓縮類型','지원하지 않는 청크 압축 형식'],
  'Block asset missing':['ブロック素材がありません','缺少方块资源','缺少方塊資源','블록 리소스가 없습니다'],
  'Back to Viewer':['ビューアに戻る','返回查看器','返回檢視器','뷰어로 돌아가기'],
  'Game assets and trademarks':['ゲーム素材と商標','游戏资源与商标','遊戲資源與商標','게임 리소스 및 상표'],
  'Sources and community contributors':['出典とコミュニティの貢献者','来源与社区贡献者','來源與社群貢獻者','출처 및 커뮤니티 기여자'],
  'Open-source software':['オープンソースソフトウェア','开源软件','開源軟體','오픈 소스 소프트웨어'],
  'Rights and usage':['権利と利用について','权利与使用','權利與使用','권리 및 사용'],
  'Unofficial Minecraft viewer. Not approved by or associated with Mojang or Microsoft.':['非公式のMinecraftビューアです。MojangやMicrosoftの承認・提携を受けたものではありません。','非官方Minecraft查看器。未经Mojang或Microsoft批准，亦与其无关联。','非官方Minecraft檢視器。未經Mojang或Microsoft核准，亦與其無關聯。','비공식 Minecraft 뷰어입니다. Mojang 또는 Microsoft의 승인이나 제휴를 받지 않았습니다.'],
  'This project is also not affiliated with Nintendo or 4J Studios.':['Nintendoや4J Studiosとも提携していません。','本项目亦与Nintendo或4J Studios无关联。','本專案亦與Nintendo或4J Studios無關聯。','이 프로젝트는 Nintendo 또는 4J Studios와도 제휴 관계가 없습니다.'],
  'Minecraft World Viewer is maintained by':['Minecraft World Viewerの管理者：','Minecraft World Viewer维护者：','Minecraft World Viewer維護者：','Minecraft World Viewer 관리자:'],
  'Minecraft name, brand, game textures, models, fonts and sound effects: © Mojang AB / Microsoft. All rights reserved.':['Minecraftの名称・ブランド・テクスチャ・モデル・フォント・効果音：© Mojang AB / Microsoft。無断転載を禁じます。','Minecraft名称、品牌、纹理、模型、字体和音效：© Mojang AB / Microsoft。保留所有权利。','Minecraft名稱、品牌、材質、模型、字型和音效：© Mojang AB / Microsoft。保留所有權利。','Minecraft 이름, 브랜드, 텍스처, 모델, 글꼴 및 효과음: © Mojang AB / Microsoft. 모든 권리 보유.'],
  'Super Mario characters, artwork and music: © Nintendo. All rights reserved. Super Mario is a trademark of Nintendo.':['Super Marioのキャラクター・アート・音楽：© Nintendo。無断転載を禁じます。Super MarioはNintendoの商標です。','Super Mario角色、美术和音乐：© Nintendo。保留所有权利。Super Mario是Nintendo的商标。','Super Mario角色、美術和音樂：© Nintendo。保留所有權利。Super Mario是Nintendo的商標。','Super Mario 캐릭터, 아트 및 음악: © Nintendo. 모든 권리 보유. Super Mario는 Nintendo의 상표입니다.'],
  'Legacy Console Edition tutorial worlds and original Mash-up content: development and art credits to 4J Studios, Mojang, Microsoft and the original creators.':['Legacy Console EditionのチュートリアルワールドとMash-upコンテンツ：開発・アートのクレジットは4J Studios、Mojang、Microsoftおよび原作者に帰属します。','Legacy Console Edition教程世界和原始混搭内容：开发与美术归功于4J Studios、Mojang、Microsoft及原作者。','Legacy Console Edition教學世界和原始混搭內容：開發與美術歸功於4J Studios、Mojang、Microsoft及原作者。','Legacy Console Edition 튜토리얼 세계 및 원본 매시업 콘텐츠: 개발 및 아트 제작자는 4J Studios, Mojang, Microsoft 및 원작자입니다.'],
  "Music credits include Daniel Rosenfeld (C418), Gareth Coker and Nintendo's composers. Music recordings and compositions belong to their respective rights holders.":['音楽：Daniel Rosenfeld（C418）、Gareth Coker、Nintendoの作曲家。録音・楽曲の権利は各権利者に帰属します。','音乐作者包括Daniel Rosenfeld（C418）、Gareth Coker和Nintendo的作曲家。录音与作品属于各自权利人。','音樂作者包括Daniel Rosenfeld（C418）、Gareth Coker和Nintendo的作曲家。錄音與作品屬於各自權利人。','음악 제작자: Daniel Rosenfeld (C418), Gareth Coker 및 Nintendo의 작곡가들. 녹음 및 작곡의 권리는 각 권리자에게 있습니다.'],
  'Imported worlds and resource packs belong to their respective creators and rights holders.':['読み込んだワールドとリソースパックの権利は各制作者・権利者に帰属します。','导入的世界和资源包属于各自创作者和权利人。','匯入的世界和資源包屬於各自創作者和權利人。','가져온 세계 및 리소스 팩의 권리는 각 제작자 및 권리자에게 있습니다.'],
  'Menu images, bitmap fonts, click sound and menu music: resources extracted from the supplied Minecraft 1.12.2 offline web client. The web client itself is not included.':['メニュー画像・ビットマップフォント・クリック音・メニュー音楽：提供されたMinecraft 1.12.2オフラインWebクライアントから抽出。クライアント本体は含みません。','菜单图像、位图字体、点击音和菜单音乐：提取自提供的Minecraft 1.12.2离线网页客户端。不包含客户端本体。','選單圖像、點陣字型、點擊音和選單音樂：擷取自提供的Minecraft 1.12.2離線網頁客戶端。不包含客戶端本體。','메뉴 이미지, 비트맵 글꼴, 클릭음 및 메뉴 음악: 제공된 Minecraft 1.12.2 오프라인 웹 클라이언트에서 추출. 클라이언트 본체는 포함하지 않습니다.'],
  'Native reference data: official Minecraft client resources and':['本家の参照データ：Minecraft公式クライアントの素材、および','原版参考数据：Minecraft官方客户端资源和','原版參考資料：Minecraft官方客戶端資源及','원본 참조 자료: 공식 Minecraft 클라이언트 리소스 및'],
  'Tutorial world conversion sources:':['チュートリアルワールドの変換元：','教程世界转换来源：','教學世界轉換來源：','튜토리얼 세계 변환 출처:'],
  'Legacy Mash-up source references:':['Legacy Mash-upの参照元：','Legacy混搭参考来源：','Legacy混搭參考來源：','Legacy 매시업 참조 출처:'],
  'Festive Mash-up Patch contributors:':['Festive Mash-up Patchの貢献者：','Festive混搭补丁贡献者：','Festive混搭修補貢獻者：','Festive 매시업 패치 기여자:'],
  'See the':['参照：','请参阅','請參閱','참조:'],
  'complete bundled contributor credits':['同梱の貢献者クレジット全文','完整贡献者名单','完整貢獻者名單','전체 기여자 명단'],
  'The viewer uses':['使用ソフトウェア：','查看器使用','檢視器使用','뷰어 사용 소프트웨어:'],
  'and':['および','和','及','및'],
  'Their MIT copyright and license notices are preserved in':['MITライセンスの著作権・利用許諾の原文：','MIT版权和许可声明原文保留于','MIT版權和授權聲明原文保留於','MIT 저작권 및 라이선스 원문:'],
  'Third-Party Notices':['第三者の権利表記','第三方声明','第三方聲明','제삼자 권리 안내'],
  "Third-party game assets are not covered by a license for the viewer's original code. Attribution records authorship and provenance; it does not grant permission to redistribute those assets.":['第三者のゲーム素材には、このビューア独自のコードのライセンスは適用されません。クレジットは作者・出典の記録であり、素材の再配布許可を与えるものではありません。','第三方游戏资源不受查看器原创代码许可证覆盖。署名记录作者与来源，并不授予资源再分发许可。','第三方遊戲資源不受檢視器原創程式碼授權涵蓋。署名記錄作者與來源，並不授予資源再散布許可。','제삼자 게임 리소스에는 뷰어 원본 코드의 라이선스가 적용되지 않습니다. 출처 표기는 저자와 출처를 기록하며, 리소스 재배포 권한을 부여하지 않습니다.'],
  'Refer to the':['参照：','请参阅','請參閱','참조:'],
  'Minecraft Usage Guidelines':['Minecraft使用ガイドライン','Minecraft使用准则','Minecraft使用準則','Minecraft 사용 지침'],
  'Minecraft EULA':['Minecraft EULA','Minecraft EULA','Minecraft EULA','Minecraft EULA'],
  'official Minecraft credits':['Minecraft公式クレジット','Minecraft官方制作人员','Minecraft官方製作人員','Minecraft 공식 제작진'],
  "and the relevant rights holders' terms.":['および各権利者の利用条件。','以及相关权利人的条款。','以及相關權利人的條款。','및 각 권리자의 약관.'],
  '{name} (Included)':['{name}（同梱）','{name}（内置）','{name}（內建）','{name} (기본 제공)'],
  'Select World':['ワールドを選択','选择世界','選擇世界','세계 선택'],
  'Play':['プレイ','游戏','遊戲','플레이'],
  'Settings':['設定','设置','設定','설정'],
  'Skin':['スキン','皮肤','外觀','스킨'],
  'Skin...':['スキン...','皮肤...','外觀...','스킨...'],
  'Import Skin...':['スキンを読み込む...','导入皮肤...','匯入外觀...','스킨 가져오기...'],
  'Default Skin':['標準スキン','默认皮肤','預設外觀','기본 스킨'],
  'Model':['モデル','模型','模型','모델'],
  'Classic (Steve)':['クラシック（Steve）','经典（Steve）','經典（Steve）','클래식 (Steve)'],
  'Slim (Alex)':['スリム（Alex）','纤细（Alex）','纖細（Alex）','슬림 (Alex)'],
  'Saved in this browser.':['このブラウザに保存されます。','保存在此浏览器中。','儲存在此瀏覽器中。','이 브라우저에 저장됩니다.'],
  'Choose a PNG skin.':['PNG形式のスキンを選択してください。','请选择PNG皮肤。','請選擇PNG外觀。','PNG 스킨을 선택하세요.'],
  'Use a 64×64, 64×32 or 128×128 skin.':['64×64、64×32、128×128のスキンを選択してください。','请选择64×64、64×32或128×128皮肤。','請選擇64×64、64×32或128×128外觀。','64×64, 64×32 또는 128×128 스킨을 선택하세요.'],
  'Skin file is too large.':['スキンのファイルサイズが大きすぎます。','皮肤文件过大。','外觀檔案過大。','스킨 파일이 너무 큽니다.'],
  'Skin applied for this session.':['スキンは今回のセッションに適用されました。','皮肤已应用于此次会话。','外觀已套用至此次工作階段。','스킨이 현재 세션에 적용되었습니다.'],
  'Player preview. Drag to rotate.':['プレイヤーのプレビュー。ドラッグで回転。','玩家预览。拖动以旋转。','玩家預覽。拖曳以旋轉。','플레이어 미리보기. 드래그하여 회전합니다.'],
  'Mobile Home textures:':['スマホ版Homeのテクスチャ：','手机版主界面纹理：','手機版首頁材質：','모바일 홈 텍스처:'],
  'Sample Worlds':['サンプルワールド','示例世界','範例世界','샘플 세계'],
  'Options':['設定','选项','選項','설정'],
  'Options...':['設定...','选项...','選項...','설정...'],
  'Controls':['操作設定','控制','控制','조작 설정'],
  'Controls...':['操作設定...','控制...','控制...','조작 설정...'],
  'World':['ワールド','世界','世界','세계'],
  'Play Selected World':['選択したワールドで遊ぶ','进入所选世界','進入所選世界','선택한 세계 플레이'],
  'Add World':['ワールドを追加','添加世界','新增世界','세계 추가'],
  'Delete':['削除','删除','刪除','삭제'],
  'Samples':['サンプル','示例','範例','샘플'],
  'Your Worlds':['追加したワールド','你的世界','你的世界','내 세계'],
  'Cancel':['キャンセル','取消','取消','취소'],
  'World Name':['ワールド名','世界名称','世界名稱','세계 이름'],
  'New World':['新しいワールド','新的世界','新的世界','새로운 세계'],
  'Saved Java Edition world':['Java Editionの保存済みワールド','已保存的Java版世界','已儲存的Java版世界','저장된 Java Edition 세계'],
  'Select ZIP...':['ZIPを選択...','选择ZIP...','選擇ZIP...','ZIP 선택...'],
  'Select Folder...':['フォルダーを選択...','选择文件夹...','選擇資料夾...','폴더 선택...'],
  'None selected':['選択されていません','尚未选择','尚未選擇','선택되지 않음'],
  'Resource Pack':['リソースパック','资源包','資源包','리소스 팩'],
  'Resource Pack...':['リソースパック...','资源包...','資源包...','리소스 팩...'],
  'Default':['デフォルト','默认','預設','기본'],
  'Worlds are saved in this browser.':['ワールドはこのブラウザに保存されます。','世界保存在此浏览器中。','世界儲存在此瀏覽器中。','세계는 이 브라우저에 저장됩니다.'],
  'Loading world':['ワールドを読み込み中','正在加载世界','正在載入世界','세계 불러오는 중'],
  'Loading world...':['ワールドを読み込み中...','正在加载世界...','正在載入世界...','세계 불러오는 중...'],
  'Loading assets...':['素材を読み込み中...','正在加载资源...','正在載入資源...','리소스 불러오는 중...'],
  'Open World':['ワールドを開く','打开世界','開啟世界','세계 열기'],
  'Back to World':['ワールドに戻る','返回世界','返回世界','세계로 돌아가기'],
  'Return to Spawn':['スポーン地点に戻る','返回出生点','返回重生點','시작 지점으로 이동'],
  'Reset World':['ワールドをリセット','重置世界','重設世界','세계 초기화'],
  'Save and Quit to Title':['保存してタイトルに戻る','保存并返回标题画面','儲存並返回標題畫面','저장하고 타이틀로 나가기'],
  'Reset this world?':['ワールドをリセットしますか？','重置此世界？','重設此世界？','이 세계를 초기화할까요?'],
  'Restores placed and broken blocks and door states.':['設置・破壊したブロックとドアの状態を戻します。','恢复放置、破坏的方块及门的状态。','還原放置、破壞的方塊及門的狀態。','설치·파괴한 블록과 문의 상태를 복원합니다.'],
  'Your original world files will stay unchanged.':['元のワールドファイルは変更されません。','原始世界文件不会改变。','原始世界檔案不會變更。','원본 세계 파일은 변경되지 않습니다.'],
  'Reset':['リセット','重置','重設','초기화'],
  'Delete this world?':['ワールドを削除しますか？','删除此世界？','刪除此世界？','이 세계를 삭제할까요?'],
  'Deletes the world saved in this browser.':['このブラウザに保存したワールドを削除します。','删除保存在此浏览器中的世界。','刪除儲存在此瀏覽器中的世界。','이 브라우저에 저장된 세계를 삭제합니다.'],
  'FOV':['視野角','视野','視野','시야'],
  'Style':['表示','显示风格','顯示風格','화면 스타일'],
  'Music & Sounds':['サウンド設定','音乐和声音','音樂和音效','음악 및 소리'],
  'Music & Sounds...':['サウンド設定...','音乐和声音...','音樂和音效...','음악 및 소리...'],
  'Video Settings':['ビデオ設定','视频设置','影像設定','비디오 설정'],
  'Video Settings...':['ビデオ設定...','视频设置...','影像設定...','비디오 설정...'],
  'Time & Weather':['時刻と天候','时间与天气','時間與天氣','시간과 날씨'],
  'Time & Weather...':['時刻と天候...','时间与天气...','時間與天氣...','시간과 날씨...'],
  'Reset Options':['設定を初期化','重置选项','重設選項','설정 초기화'],
  'Done':['完了','完成','完成','완료'],
  'Gamma':['ガンマ','伽马','伽瑪','감마'],
  'Brightness':['明るさ','亮度','亮度','밝기'],
  'Render Distance':['描画距離','渲染距离','視野距離','렌더 거리'],
  'Resolution':['描画解像度','分辨率','解析度','해상도'],
  'Window':['画面と同じ','窗口大小','視窗大小','창 크기'],
  'Mipmaps':['ミップマップ','Mipmap','Mipmap','밉맵'],
  'View Bobbing':['視点の揺れ','视角摇晃','視角晃動','화면 흔들림'],
  'Clouds':['雲','云','雲','구름'],
  'Music':['BGM','音乐','音樂','음악'],
  'Sound Effects':['効果音','音效','音效','효과음'],
  'Sensitivity':['マウス感度','鼠标灵敏度','滑鼠靈敏度','마우스 감도'],
  'Key Bindings...':['キー割り当て...','按键设置...','按鍵設定...','키 설정...'],
  'Time':['時刻','时间','時間','시간'],
  'Weather':['天候','天气','天氣','날씨'],
  'Clear':['晴れ','晴天','晴天','맑음'],
  'Rain':['雨','下雨','下雨','비'],
  'Thunderstorm':['雷雨','雷雨','雷雨','뇌우'],
  'Snow Everywhere':['雪（全域）','全区域下雪','全區域下雪','모든 지역에 눈'],
  'Daylight Cycle':['昼夜サイクル','昼夜循环','日夜循環','낮과 밤 주기'],
  'Weather Cycle':['天候の自動変化','天气循环','天氣循環','날씨 주기'],
  'Day Length':['1日の長さ','一天长度','一天長度','하루 길이'],
  'Weather Interval':['天候の変化間隔','天气变化间隔','天氣變化間隔','날씨 변화 간격'],
  'Precipitation':['降水量','降水强度','降水強度','강수량'],
  'Set Time':['時刻を変更','设置时间','設定時間','시간 설정'],
  'Day':['昼','白天','白天','낮'],
  'Noon':['正午','正午','正午','정오'],
  'Night':['夜','夜晚','夜晚','밤'],
  'Midnight':['深夜','午夜','午夜','자정'],
  'Available Resource Packs':['利用可能なリソースパック','可用资源包','可用資源包','사용 가능한 리소스 팩'],
  'Selected Resource Pack':['選択中のリソースパック','已选资源包','已選資源包','선택한 리소스 팩'],
  'Saved for each world.':['ワールドごとに保存されます。','为每个世界单独保存。','每個世界分別儲存。','세계마다 따로 저장됩니다.'],
  'Restore Default':['デフォルトに戻す','恢复默认','還原預設','기본값으로 복원'],
  'Move':['移動','移动','移動','이동'],
  'Jump / Fly Up':['ジャンプ / 上昇','跳跃 / 上升','跳躍 / 上升','점프 / 상승'],
  'Sneak / Fly Down':['スニーク / 下降','潜行 / 下降','潛行 / 下降','웅크리기 / 하강'],
  'Sprint':['ダッシュ','疾跑','疾跑','달리기'],
  'Toggle Flight':['飛行の切り替え','切换飞行','切換飛行','비행 전환'],
  'Double-tap Space':['Spaceを2回','按两次Space','按兩次Space','Space 두 번'],
  'Attack / Use / Pick Block':['破壊 / 使用 / 取得','破坏 / 使用 / 选取','破壞 / 使用 / 選取','공격 / 사용 / 블록 선택'],
  'Left / Right / Middle Mouse':['左 / 右 / 中クリック','鼠标左 / 右 / 中键','滑鼠左 / 右 / 中鍵','마우스 왼쪽 / 오른쪽 / 가운데'],
  'Inventory':['インベントリ','物品栏','物品欄','보관함'],
  'Hotbar':['ホットバー','快捷栏','快捷欄','핫바'],
  '1-9 / Mouse Wheel':['1–9 / ホイール','1–9 / 滚轮','1–9 / 滾輪','1–9 / 마우스 휠'],
  'Perspective / Menu':['視点切替 / メニュー','切换视角 / 菜单','切換視角 / 選單','시점 전환 / 메뉴'],
  'Search Items':['アイテムを検索','搜索物品','搜尋物品','아이템 검색'],
  'Items':['アイテム一覧','物品列表','物品清單','아이템 목록'],
  '3D World':['3Dワールド','3D世界','3D世界','3D 세계'],
  'Empty Slot':['空のスロット','空槽位','空欄位','빈 슬롯'],
  'Creative Mode':['クリエイティブ','创造模式','創造模式','크리에이티브 모드'],
  'No worlds found':['ワールドがありません','没有世界','沒有世界','세계가 없습니다'],
  'Select a world first.':['先にワールドを選択してください。','请先选择世界。','請先選擇世界。','먼저 세계를 선택하세요.'],
  'Included':['同梱','内置','內建','기본 제공'],
  'Language':['言語','语言','語言','언어'],
  'Language...':['言語...','语言...','語言...','언어...'],
  'ON':['オン','开','開','켜짐'],
  'OFF':['オフ','关','關','꺼짐'],
  'Normal':['標準','标准','標準','보통'],
  'Quake Pro':['最大','最大','最大','최대'],
  'Moody':['暗い','昏暗','昏暗','어둡게'],
  'Bright':['明るい','明亮','明亮','밝게'],
  'chunks':['チャンク','区块','區塊','청크'],
  'min':['分','分钟','分鐘','분'],
  'Flying':['飛行中','飞行中','飛行中','비행 중'],
  'Swimming':['遊泳中','游泳中','游泳中','수영 중'],
  'Walking':['歩行中','行走中','行走中','걷는 중'],
  'Credits & Notices':['クレジット・権利表記','制作人员与版权','製作人員與版權','제작진 및 권리 안내'],
  'Unofficial project notice':['非公式プロジェクトの表記','非官方项目声明','非官方專案聲明','비공식 프로젝트 안내'],
  'Unofficial Minecraft viewer.':['非公式のMinecraftビューアです。','非官方Minecraft查看器。','非官方Minecraft檢視器。','비공식 Minecraft 뷰어입니다.'],
  'Not approved by or associated with':['次の企業による承認・提携はありません：','未经批准，亦无关联：','未經核准，亦無關聯：','다음 기업의 승인·제휴를 받지 않았습니다:'],
  'Mojang or Microsoft.':['Mojang / Microsoft','Mojang / Microsoft','Mojang / Microsoft','Mojang / Microsoft'],
  'Unable to load an image. Please reload the page.':['画像を読み込めません。ページを再読み込みしてください。','无法加载图片。请刷新页面。','無法載入圖片。請重新載入頁面。','이미지를 불러올 수 없습니다. 페이지를 새로고침하세요.'],
  'Rendering was interrupted. Please reload the page.':['描画が中断されました。ページを再読み込みしてください。','渲染已中断。请刷新页面。','繪製已中斷。請重新載入頁面。','렌더링이 중단되었습니다. 페이지를 새로고침하세요.'],
  'Unable to open browser storage':['ブラウザの保存領域を開けません','无法打开浏览器存储','無法開啟瀏覽器儲存空間','브라우저 저장소를 열 수 없습니다'],
  'Unable to play audio':['音声を再生できません','无法播放音频','無法播放音訊','소리를 재생할 수 없습니다'],
  'Unable to load music. Please reload the page.':['BGMを読み込めません。ページを再読み込みしてください。','无法加载音乐。请刷新页面。','無法載入音樂。請重新載入頁面。','음악을 불러올 수 없습니다. 페이지를 새로고침하세요.'],
  'Unable to load sound effect':['効果音を読み込めません','无法加载音效','無法載入音效','효과음을 불러올 수 없습니다'],
  'Unable to load UI assets.':['UI素材を読み込めません。','无法加载界面资源。','無法載入介面資源。','UI 리소스를 불러올 수 없습니다.'],
  'Saved world not found':['保存したワールドが見つかりません','找不到已保存的世界','找不到已儲存的世界','저장된 세계를 찾을 수 없습니다'],
  'Import data not found':['読み込み用データがありません','找不到导入数据','找不到匯入資料','가져오기 데이터를 찾을 수 없습니다'],
  'Loading cancelled':['読み込みを中断しました','加载已取消','已取消載入','불러오기를 취소했습니다'],
  'Unpacking world...':['ワールドを展開中...','正在解压世界...','正在解壓縮世界...','세계 압축 해제 중...'],
  'Loading chunks...':['チャンクを読み込み中...','正在加载区块...','正在載入區塊...','청크 불러오는 중...'],
  'Missing level.dat. Select a Java Edition world ZIP or folder.':['level.datがありません。Java版のワールドを選択してください。','缺少level.dat。请选择Java版世界ZIP或文件夹。','缺少level.dat。請選擇Java版世界ZIP或資料夾。','level.dat이 없습니다. Java Edition 세계 ZIP이나 폴더를 선택하세요.'],
  'Missing Data in level.dat':['level.datにDataがありません','level.dat中缺少Data','level.dat中缺少Data','level.dat에 Data가 없습니다'],
  'No Overworld region/*.mca files found':['Overworldのregion/*.mcaがありません','找不到主世界region/*.mca文件','找不到主世界region/*.mca檔案','오버월드 region/*.mca 파일이 없습니다'],
  'No saved terrain found':['保存された地形がありません','没有保存的地形','沒有已儲存的地形','저장된 지형이 없습니다'],
  'Truncated NBT data':['NBTデータが途中で切れています','NBT数据不完整','NBT資料不完整','NBT 데이터가 잘렸습니다'],
  'Invalid NBT array length':['NBT配列の長さが不正です','NBT数组长度无效','NBT陣列長度無效','NBT 배열 길이가 잘못되었습니다'],
  'NBT structure is too large':['NBTの構造が大きすぎます','NBT结构过大','NBT結構過大','NBT 구조가 너무 큽니다'],
  'Unsupported NBT tag':['未対応のNBTタグ','不支持的NBT标签','不支援的NBT標籤','지원하지 않는 NBT 태그'],
  'Not a Java Edition NBT file':['Java版のNBTデータではありません','不是Java版NBT文件','不是Java版NBT檔案','Java Edition NBT 파일이 아닙니다'],
  'Truncated block state array':['ブロック状態の配列が不完全です','方块状态数组不完整','方塊狀態陣列不完整','블록 상태 배열이 잘렸습니다'],
  'Invalid block palette':['ブロックパレットが不正です','方块调色板无效','方塊調色盤無效','블록 팔레트가 잘못되었습니다'],
  'Truncated region file':['リージョンファイルが不完全です','区域文件不完整','區域檔案不完整','지역 파일이 잘렸습니다'],
  'Invalid region':['リージョンが不正です','区域无效','區域無效','지역이 잘못되었습니다'],
  'Invalid chunk length':['チャンクの長さが不正です','区块长度无效','區塊長度無效','청크 길이가 잘못되었습니다'],
  'External .mcc chunks are not supported yet':['外部.mccチャンクは未対応です','暂不支持外部.mcc区块','尚不支援外部.mcc區塊','외부 .mcc 청크는 아직 지원하지 않습니다'],
  'Unpacking resource pack...':['リソースパックを展開中...','正在解压资源包...','正在解壓縮資源包...','리소스 팩 압축 해제 중...'],
  'Resource pack is missing pack.mcmeta':['リソースパックにpack.mcmetaがありません','资源包缺少pack.mcmeta','資源包缺少pack.mcmeta','리소스 팩에 pack.mcmeta가 없습니다'],
  'Invalid pack.mcmeta format':['pack.mcmetaの形式が不正です','pack.mcmeta格式无效','pack.mcmeta格式無效','pack.mcmeta 형식이 잘못되었습니다'],
  'Invalid animation frames':['アニメーションのフレームが不正です','动画帧无效','動畫影格無效','애니메이션 프레임이 잘못되었습니다'],
  'Resource pack animations exceed atlas capacity':['アニメーションがアトラス容量を超えます','资源包动画超出图集容量','資源包動畫超出圖集容量','리소스 팩 애니메이션이 아틀라스 용량을 초과합니다'],
  'Circular model inheritance':['モデルの親が循環しています','模型继承存在循环','模型繼承存在循環','모델 상속에 순환이 있습니다'],
  'Circular model texture reference':['モデルのテクスチャ参照が循環しています','模型纹理引用存在循环','模型材質引用存在循環','모델 텍스처 참조에 순환이 있습니다'],
  'Loaded {count} textures':['テクスチャを{count}枚読み込みました','已加载{count}张纹理','已載入{count}張材質','텍스처 {count}개를 불러왔습니다'],
  'Invalid file path':['ファイルパスが不正です','文件路径无效','檔案路徑無效','파일 경로가 잘못되었습니다'],
  'Unable to load weather data':['天候データを読み込めません','无法加载天气数据','無法載入天氣資料','날씨 데이터를 불러올 수 없습니다'],
  'Weather data not found':['天候データがありません','找不到天气数据','找不到天氣資料','날씨 데이터가 없습니다'],
  'Unable to load chunk':['チャンクを読み込めません','无法加载区块','無法載入區塊','청크를 불러올 수 없습니다'],
  'Unable to update terrain':['地形を更新できません','无法更新地形','無法更新地形','지형을 업데이트할 수 없습니다'],
  'Assets not found. Run npm run assets.':['素材がありません。npm run assetsを実行してください。','找不到资源。请运行npm run assets。','找不到資源。請執行npm run assets。','리소스가 없습니다. npm run assets를 실행하세요.'],
  'Chunk and asset versions do not match. Run npm run assets.':['素材とチャンクのバージョンが一致しません。npm run assetsを実行してください。','区块与资源版本不一致。请运行npm run assets。','區塊與資源版本不一致。請執行npm run assets。','청크와 리소스 버전이 다릅니다. npm run assets를 실행하세요.'],
  'Unable to load language.':['言語データを読み込めません。','无法加载语言。','無法載入語言。','언어를 불러올 수 없습니다.'],
  'invalid zip data':['ZIPデータが不正です','ZIP数据无效','ZIP資料無效','ZIP 데이터가 잘못되었습니다'],
  '1.12 or earlier':['1.12以前','1.12或更早版本','1.12或更早版本','1.12 이전'],
  "Touch...":["タッチ操作...","触摸操作...","觸控操作...","터치..."],
  "Touch Controls":["タッチ操作","触摸操作","觸控操作","터치 조작"],
  "Control Mode":["操作モード","控制模式","控制模式","조작 모드"],
  "Joystick & Tap to Interact":["ジョイスティック＆タップ操作","摇杆与点击交互","搖桿與點按互動","조이스틱 및 탭 상호작용"],
  "D-Pad & Tap to Interact":["十字キー＆タップ操作","方向键与点击交互","方向鍵與點按互動","방향 패드 및 탭 상호작용"],
  "Joystick & Aim Crosshair":["ジョイスティック＆照準操作","摇杆与瞄准十字线","搖桿與準星瞄準","조이스틱 및 조준점"],
  "Touch Sensitivity":["タッチ感度","触摸灵敏度","觸控靈敏度","터치 감도"],
  "Button Size":["ボタンサイズ","按钮大小","按鈕大小","버튼 크기"],
  "Button Opacity":["ボタンの不透明度","按钮不透明度","按鈕不透明度","버튼 불투명도"],
  "Fixed Joystick":["ジョイスティックを固定","固定摇杆","固定搖桿","고정 조이스틱"],
  "Sprint on Movement":["最大入力でダッシュ","移动时疾跑","移動時疾跑","이동 시 달리기"],
  "Show Action Buttons":["操作ボタンを表示","显示操作按钮","顯示操作按鈕","동작 버튼 표시"],
  "Auto Jump":["オートジャンプ","自动跳跃","自動跳躍","자동 점프"],
  "Delayed Block Breaking":["ブロック破壊を遅延","延迟破坏方块","延遲破壞方塊","블록 파괴 지연"],
  "Drag to look. Tap to use. Hold to break. Double-tap Jump to fly.":["スワイプで視点操作。タップで使用。長押しで破壊。ジャンプを二度押しで飛行。","滑动查看，点击使用，长按破坏，双击跳跃飞行。","滑動查看，點按使用，長按破壞，連按兩次跳躍飛行。","드래그로 둘러보기. 탭으로 사용. 길게 눌러 파괴. 점프 두 번 탭으로 비행."],
  "Attack":["攻撃","攻击","攻擊","공격"],
  "Use":["使用","使用","使用","사용"],
  "Pause":["一時停止","暂停","暫停","일시 정지"],
  "Sneak":["スニーク","潜行","潛行","웅크리기"],
  "Perspective":["視点切り替え","切换视角","切換視角","시점 전환"],
  "Touch button textures:":["タッチボタンのテクスチャ：","触摸按钮纹理：","觸控按鈕材質：","터치 버튼 텍스처:"],
  'Could not start the viewer.':['ビューアを起動できませんでした。','无法启动查看器。','無法啟動檢視器。','뷰어를 시작할 수 없습니다.'],
  'Reload':['再読み込み','重新加载','重新載入','새로고침'],
  'Invite link or room code':['招待リンクまたはルームコード','邀请链接或房间码','邀請連結或房間代碼','초대 링크 또는 방 코드'],
  'Invite link':['招待リンク','邀请链接','邀請連結','초대 링크'],
  'Copy invite link':['招待リンクをコピー','复制邀请链接','複製邀請連結','초대 링크 복사'],
  'Manual connection':['手動接続','手动连接','手動連線','수동 연결'],
  'Reconnecting to the signaling server...':['接続サーバーに再接続中…','正在重新连接信令服务器…','正在重新連線至信令伺服器…','시그널링 서버에 다시 연결 중…'],
  'Could not establish a WebRTC connection. Check both networks and try again.':['WebRTC で接続できませんでした。両方のネットワークを確認して、もう一度お試しください。','无法建立 WebRTC 连接。请检查双方的网络后重试。','無法建立 WebRTC 連線。請檢查雙方的網路後再試一次。','WebRTC 연결에 실패했습니다. 양쪽 네트워크를 확인한 후 다시 시도하세요.'],
  'Connecting to the signaling server...':['接続サーバーに接続中…','正在连接信令服务器…','正在連線至信令伺服器…','시그널링 서버에 연결 중…'],
  'Waiting for the host to open the world.':['ホストがワールドを開くのを待っています。','正在等待房主打开世界。','正在等待房主開啟世界。','호스트가 월드를 열기를 기다리는 중입니다.'],
  'Connecting to the host...':['ホストに接続中…','正在连接房主…','正在連線至房主…','호스트에 연결 중…'],
  'Share the invite link and keep this tab open.':['招待リンクを共有し、このタブを開いたままにしてください。','分享邀请链接并保持此标签页打开。','分享邀請連結並保持此分頁開啟。','초대 링크를 공유하고 이 탭을 열어 두세요.'],
  'Could not reach the signaling server.':['接続サーバーに接続できませんでした。','无法连接信令服务器。','無法連線至信令伺服器。','시그널링 서버에 연결할 수 없습니다.'],
  'WebRTC requires a supported browser and HTTPS.':['WebRTC には対応ブラウザと HTTPS が必要です。','WebRTC 需要受支持的浏览器和 HTTPS。','WebRTC 需要支援的瀏覽器與 HTTPS。','WebRTC를 사용하려면 지원되는 브라우저와 HTTPS가 필요합니다.'],
  'This room uses a different viewer version. Reload the viewer.':['ホストとビューアのバージョンが異なります。ページを再読み込みしてください。','房主使用的查看器版本不同。请刷新页面。','房主使用的檢視器版本不同。請重新載入頁面。','호스트와 뷰어 버전이 다릅니다. 페이지를 새로고침하세요.'],
  'Could not receive the shared world. Imported worlds must be 128 MiB or smaller.':['共有ワールドを受信できませんでした。インポートしたワールドは128 MiB以下にしてください。','无法接收共享世界。导入的世界必须不超过 128 MiB。','無法接收共享世界。匯入的世界必須不超過 128 MiB。','공유 월드를 받을 수 없습니다. 가져온 월드는 128 MiB 이하여야 합니다.'],
  'The shared world has too many saved edits.':['このワールドには共有できる上限を超える編集が保存されています。','共享世界中保存的编辑过多。','共享世界中儲存的編輯過多。','공유 월드에 저장된 편집이 너무 많습니다.'],
  "Multiplayer":["マルチプレイ","多人游戏","多人遊戲","멀티플레이"],
  "Create":["作成","创建","建立","만들기"],
  "Join":["参加","加入","加入","참가"],
  "Room code":["ルームコード","房间代码","房間代碼","방 코드"],
  "Host left the session":["ホストが退出しました","房主已退出会话","房主已退出連線","호스트가 세션을 나갔습니다"],
  "Connection to the host was lost":["ホストへの接続が切れました","与房主的连接已断开","與房主的連線已中斷","호스트와의 연결이 끊어졌습니다"],
  "Invalid room code":["ルームコードが不正です","房间代码无效","房間代碼無效","방 코드가 잘못되었습니다"],
  "Offer":["オファー","提议","提議","제안"],
  "Answer":["アンサー","应答","回應","응답"],
  "Connect":["接続","连接","連線","연결"],
  "Copy Offer":["オファーをコピー","复制提议","複製提議","제안 복사"],
  "Copy Answer":["アンサーをコピー","复制应答","複製回應","응답 복사"],
  "Tap the code to copy it":["コードはタップでコピー","点击代码即可复制","點選代碼即可複製","코드를 탭하여 복사"],
  "Paste the host offer first.":["ホストのオファーを先に貼ってください","请先粘贴房主的提议","請先貼上房主的提議","호스트의 제안을 먼저 붙여넣으세요"],
  "Send the code and Offer, then paste their Answer and Connect.":["コードとオファーを送り、相手のアンサーが返ってきたら貼って接続してください","发送代码和提议，收到对方的应答后粘贴并连接","傳送代碼和提議，收到對方的回應後貼上並連線","코드와 제안을 보내고, 상대의 응답이 오면 붙여넣고 연결하세요"],
  "Paste the host Offer, Connect, then send back your Answer.":["ホストのオファーを貼って接続し、自分のアンサーを返送してください","粘贴房主的提议并连接，然后回传你的应答","貼上房主的提議並連線，然後回傳你的回應","호스트의 제안을 붙여넣고 연결한 뒤, 당신의 응답을 돌려보내세요"],
  "Send your Answer back and wait for World ready.":["アンサーを返送してWorld readyを待ってください","回传你的应答并等待世界就绪","回傳你的回應並等待世界就緒","응답을 돌려보내고 World ready를 기다리세요"],
  "Could not reach the host. Ask for a fresh code and keep the host screen open.":["ホストに接続できませんでした。新しいコードをもらって、ホスト側の画面は開いたままにしてください","无法连接到房主。请索取新的代码，并保持房主界面开启","無法連線到房主。請索取新的代碼，並保持房主畫面開啟","호스트에 연결할 수 없습니다. 새 코드를 받고 호스트 화면을 열어 두세요"],
  "That is not the host Offer. Copy the full text from the host screen.":["ホストのオファーではありません。ホスト画面の全文をコピーしてください","这不是房主的提议。请复制房主界面的完整内容","這不是房主的提議。請複製房主畫面的完整內容","호스트의 제안이 아닙니다. 호스트 화면의 전체 내용을 복사하세요"],
  "That is not the guest Answer. Copy the full text from the guest screen.":["ゲストのアンサーではありません。ゲスト画面の全文をコピーしてください","这不是客人的应答。请复制客人界面的完整内容","這不是客人的回應。請複製客人畫面的完整內容","게스트의 응답이 아닙니다. 게스트 화면의 전체 내용을 복사하세요"],
  "Copied":["コピーしました","已复制","已複製","복사됨"],
  "Waiting for connection...":["接続を待っています...","正在等待连接...","正在等待連線...","연결을 기다리는 중..."],
  "Receiving world...":["ワールドを受信中...","正在接收世界...","正在接收世界...","세계 받는 중..."],
  "World ready":["ワールドの準備ができました","世界已就绪","世界已就緒","세계 준비 완료"],
};
