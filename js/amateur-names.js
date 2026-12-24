// 架空のアマチュア選手の名前（スカウト20年記・ドラフト候補ガチャ）。
// ・2025年の春（センバツ）と夏の甲子園に出た高校の選手名を参考に、いまの高校生らしい名字と名前を選んである。
//   名字と名前は別々の一覧で、組み合わせは乱数で決める（特定の選手の名前をそのまま使うことはない）
// ・実在の人と同じ組み合わせは出さない（MARK）。もとの名前に戻せないように、16ビットの印だけを持つ
// 使い方：AmateurNames.random(rnd, { pref: '沖縄' }) → '比嘉 大和'（pref は無くてもよい）
(function (root) {
  'use strict';
  const cut = s => s.split(' ');
  // 名字：よくある順に3つ
  const SEI = [
    [30, cut(`佐藤 鈴木 高橋 田中 伊藤 渡辺 山本 中村 小林 加藤 吉田 山田 佐々木 山口 松本 井上 木村 林 斎藤 清水`)],
    [32, cut(`山崎 森 池田 橋本 阿部 石川 山下 中島 石井 小川 前田 岡田 長谷川 藤田 後藤 近藤 村上 遠藤 青木 坂本 福田 太田 西村 藤井 金子 岡本 藤原 三浦 中野 原田 松田 竹内 小野 中山 石田 上田 森田 原 柴田 酒井 工藤 横山 宮崎 宮本 内田 高木 安藤 谷口 大野 丸山 今井 高田 藤本 武田 村田 上野 杉山 増田 平野 大塚 千葉 久保 松井 小島 岩崎 桜井 野口 松尾 木下 野村 菊地 佐野 大西 杉本 新井 浜田 菅原 市川 水野 小松 島田 古川 小山 高野 西田 菊池 山内 西川 北村`)],
    [38, cut(`一戸 三島 三木 三枝 三池 三田 三澤 上原 上村 上林 下川 下山 下平 中井 中川 中岡 中本 中田 中谷 丸岡 丹羽 亀山 二木 井口 井本 井筒 今岡 今村 今津 今里 仲村 伊佐 伊東 伊波 佐伯 佐川 佐竹 元木 入江 内山 内藤 冨田 前川 加納 北嶋 北川 千原 南 原山 古市 古田 古賀 吉井 吉川 吉本 吉村 向井 和泉 和田 園原 土井 坂口 坂下 坂根 城下 堀井 堀田 堤 塚原 塩田 大久保 大場 大島 大木 大杉 大槻 大橋 大澤 大門 天野 奈良 奥 奥村 守屋 安部 宝田 宮下 宮川 宮里 富田 寺下 寺本 寺田 小俣 小原 小堀 小寺 小栗 小田 小西 尾上 山中 山岸 山根 岡 岡崎 岡部 岩下 岩永 岩瀬 岩田 岸上 岸本 峯 峯田 川上 川原 川島 川崎 川本 川村 川端 平山 平沢 廣瀬 徳原 志摩 成瀬 成田 新田 日野 早坂 曽根 有本 服部 木内 木本 末吉 末田 本多 本田 本間 村井 松原 松岡 松嶋 松村 松永 松浦 林田 柿沼 栗原 桑山 梅原 梅村 梶原 梶山 森下 森本 榎本 楠本 横尾 横川 橋口 橘 正木 武市 武智 武藤 水木 水谷 永井 永友 永野 江守 江藤 池添 河合 河村 河田 津島 浅井 浦野 深谷 清瀬 湊 湯山 滝川 澤田 瀬口 熊野 片岡 犬飼 猪俣 生田 田上 田代 田口 田崎 田村 田渕 畠山 白鳥 相原 矢口 矢田 矢野 石原 石垣 石山 石澤 石黒 砂田 磯田 磯谷 磯貝 神崎 神村 秋元 秋山 秋田 秦野 稲葉 稲山 窪田 立山 竹中 竹岡 竹本 篠原 細谷 結城 緒方 脇山 船橋 花井 芳賀 芹川 荒井 荒木 菅 菅田 菅野 葛西 葛原 藤村 藤江 藤野 衛藤 西原 西垣 西山 西岡 西條 西野 諸岡 谷 豊泉 貝原 赤城 赤塚 赤松 越後 辻 辻田 進藤 遠矢 野上 野原 野本 野田 金丸 金野 鎌田 長尾 長屋 関口 須藤 飯塚 飯高 馬場 高垣 高山 高畑 高部 鳴海 鶴岡 黒川 五十嵐 安田 川口 平田 飯田 久保田 関 中西 樋口 福島 土屋 広瀬 松下 吉岡 小池 浅野 熊谷 星野 黒田 尾崎 永田 望月 堀 田辺 早川 片山 栗田 横田 岡村 大石 桑原 河野 児玉 岩本 大森 東 吉野 三宅 西尾 石橋 福井 白石 青山 平井 堀内 川嶋 関根 宮田 戸田 津田 八木 岸 岸田 森川 大山 大竹 大平 大和田 富永 土居 内海 二宮 西本 西島 沼田 根岸 野崎 野中 萩原 荻野 橋爪 長谷部 畑 浜口 原口 日高 平川 平岡 平松 平尾 広田 深沢 福岡 福原 福山 福地 福永 藤川 藤沢 藤島 藤岡 藤森 藤山 古谷 古屋 細川 細田 細野 堀江 堀口 堀川 本郷 前原 牧野 町田 松山 松川 松崎 松木 松島 三上 三好 三輪 三村 水上 水口 水島 溝口 皆川 宮内 宮島 宮原 村山 村松 村岡 村瀬 室井 毛利 茂木 森山 森岡 森脇 森永 門脇 門田 矢島 矢部 安井 安達 足立 柳 柳田 柳沢 山川 山岡 山村 山上 山野 湯浅 横井 吉沢 吉永 吉見 米田 若林 若松 鷲尾 相川 相沢 相馬 青柳 青野 赤坂 赤木 秋葉 秋吉 浅田 浅川 朝倉 麻生 荒川 有馬 有田 有村 飯島 飯沼 飯野 池上 石塚 石渡 石倉 石岡 泉 磯部 板倉 板垣 板東 市原 市村 一ノ瀬 稲垣 稲田 稲村 今川 今野 今泉 今西 岩井 岩村 岩間 植田 植木 植松 植村 上杉 臼井 宇野 宇佐美 梅田 梅津 浦田 江口 江川 江原 榎田 及川 岡野 岡島 小笠原 小椋 小倉 小坂 小柳 小谷 小泉 小出 小森 小宮 小嶋 小暮 小幡 小関 小野寺 小野田 小沼 大熊 大友 大滝 大坪 大宮 大崎 大庭 奥山 奥野 落合 越智 折原 恩田 甲斐 貝塚 香川 影山 笠原 笠井 柏木 柏原 梶田 梶谷 春日 片桐 片倉 勝又 勝田 桂 金井 金沢 金田 金山 亀井 亀田 神谷 神田 川瀬 川野 川越 川西 河原 河本 河内 河井 木原 木戸 喜多 北野 北原 北山 北島 鬼頭 清原 桐山 久米 久野 熊田 倉田 倉本 栗山 栗林 黒木 黒沢 黒岩 黒崎 桑野 古城 越川 五味 坂井 坂田 坂上 桜庭 桜田 桜木 笹川 笹原 佐久間 佐原 佐山 真田 沢村 沢井 塩見 塩谷 塩崎 塩野 志田 志村 重信 篠田 篠崎 芝田 柴崎 渋谷 島崎 島村 島津 下田 下村 首藤 庄司 庄子 東海林 白川 白崎 陣内 末永 杉浦 杉田 杉原 杉村 須田 須山 住田 瀬戸 瀬川 瀬尾 関川 関谷 芹沢 千田 仙波 曽我 染谷 園田 高井 高島 高瀬 高松 高梨 高村 高崎 高岡 高原 高尾 高宮 高柳 高杉 滝沢 滝口 滝本 田島 田宮 田原 田所 田畑 武井 武石 竹下 竹田 竹村 竹原 立川 立花 立石 辰巳 伊達 谷川 谷本 玉井 玉木 塚田 塚本 辻井 辻本 津川 都築 坪井 鶴田 手塚 寺島 寺内 土肥 東條 遠山 徳田 徳永 戸塚 友田 外山 豊田 鳥居 直江 中尾 中原 中里 中嶋 中森 中林 中根 中塚 中平 仲田 長島 永島 永瀬 長田 長井 長野 長沢 長坂 長岡 長瀬 名取 鍋島 成宮 南部 新美 仁科 沼尾 野坂 野沢 野島 蓮沼 花田 羽田 羽鳥 浜野 早瀬 原島 春山 樋渡 日向 平賀 平塚 平林 深川 福留 福村 藤枝 藤倉 藤代 二村 船越 舟橋 逸見 保坂 細井 堀越 本庄 本橋 真壁 真鍋 真野 前島 間宮 間瀬 丸尾 三橋 三角 宮脇 宮地 宮坂 村野 村木 室田 目黒 元山 森崎 森重 森友 守田 八重樫 八代 八幡 矢崎 矢吹 安岡 柳井 柳生 藪田 山県 山脇 山名 弓削 湯川 横沢 横瀬 吉住 吉成 吉松 米倉 米村 若宮 若杉 脇田 脇本 鷲見 綿貫 渡瀬 我妻 明石 芦田 雨宮 鮎川 新川 有吉 粟田 安西 伊沢 出口 石神 石坂 井戸 岩城 岩橋 岩渕 岩切 宇都宮 宇田川 鵜飼 氏家 江島 江村 沖田 奥平 奥谷 織田 加賀谷 加地 加瀬 柿本 風間 梶本 鹿島 鹿野 狩野 鎌倉 河上 川尻 岸川 城戸 君島 桐原 桐谷 草野 日下部 久山 黒柳 郡山 桑島 香田 駒井 権藤 榊 榊原 相良 笹岡 椎名 椎葉 塩川 塩沢 志賀 篠宮 柴山 新宮 新村 末広 末松 杉森 関本 副島 高城 高倉 高森 多田 立野 田部 土橋 椿 土岐 富樫 富山 鳥山 長江 中垣 長縄 中道 中溝 名和 並木 難波 新島 新津 西森 西谷 西脇 野尻 橋詰 蓮見 畑中 畑山 花岡 花村 早田 半田 平原 平元 広沢 福森 藤尾 藤崎 古橋 古山 別府 星川 堀尾 前橋 増井 益田 松倉 松平 松宮 松林 松橋 松谷 丸井 丸田 水越 水原 水本 南野 箕浦 宮尾 宮武 宮腰 宮永 宮野 宮村 宗像 村越 持田 森口 森谷 森園 諸星 安村 安本 矢沢 山際 山部 遊佐 湯本 横内 横島 吉武 吉留 和久井 斉藤 齋藤 渡邊 渡邉 渡部 櫻井 濱田 桒原 小澤`)]
  ];
  // その地方に多い名字
  const LOCAL = {
    青森: '工藤 成田 三上 葛西 木村 斉藤 一戸 三浦',
    岩手: '佐々木 菊池 千葉 及川 高橋 小野寺 八重樫 菅原',
    宮城: '佐藤 千葉 菅原 及川 遠藤 阿部 庄子 早坂',
    秋田: '佐々木 佐藤 伊藤 鎌田 石川 畠山 加賀谷 工藤',
    山形: '佐藤 五十嵐 後藤 東海林 高橋 齋藤 斎藤 遠藤',
    福島: '遠藤 渡部 菅野 佐藤 橋本 鈴木 斎藤 早川',
    茨城: '飯田 根本 菊池 木村 飯島 鈴木',
    栃木: '福田 手塚 大橋 君島 渡辺 青木',
    群馬: '新井 狩野 星野 関口 高橋 清水',
    埼玉: '新井 関根 島田 内田 根岸 高橋',
    千葉: '石井 椎名 越川 林 鈴木 高橋',
    新潟: '五十嵐 本間 長谷川 丸山 渡辺 小林',
    富山: '山崎 吉田 酒井 谷口 山本 林',
    石川: '山本 北村 東 西田 中村 吉田',
    福井: '吉田 山田 山本 田中 小林 斎藤',
    山梨: '望月 深沢 古屋 三枝 保坂 小俣 渡辺',
    長野: '小林 滝沢 丸山 柳沢 北原 高橋',
    静岡: '鈴木 望月 杉山 大石 増田 渡辺',
    愛知: '加藤 伊藤 水野 鈴木 近藤 服部',
    岐阜: '後藤 加藤 林 安藤 大野 高橋',
    三重: '伊藤 中村 小林 服部 西村 田中',
    滋賀: '北川 西川 中川 中村 山本 田中',
    京都: '西村 井上 中川 山本 田中 中村',
    大阪: '山本 田中 中村 吉田 松本 井上',
    兵庫: '藤原 井上 田中 山本 藤本 前田',
    奈良: '吉川 上田 辻 山本 中川 岡本',
    和歌山: '山本 宮本 前田 田中 中村 坂本',
    鳥取: '山根 松本 足立 田中 山本 谷口',
    島根: '原 山根 佐々木 田中 渡部 森脇',
    岡山: '藤原 三宅 藤井 平松 山本 守屋',
    広島: '藤井 村上 高橋 山根 山本 佐々木',
    山口: '河村 藤井 原田 山本 田中 中村',
    徳島: '近藤 佐藤 森 板東 吉田 武市',
    香川: '大西 高橋 宮武 山下 田中 森',
    愛媛: '越智 村上 山内 武智 渡部 高橋',
    高知: '山本 川村 浜田 高橋 小松 山崎',
    福岡: '古賀 田中 井上 中村 山本 松尾',
    佐賀: '古賀 山口 江口 副島 田中 中島',
    長崎: '山口 松尾 中村 田中 前田 松本',
    熊本: '緒方 坂本 村上 松本 中村 田上',
    大分: '衛藤 後藤 佐藤 河野 安部 首藤',
    宮崎: '黒木 甲斐 日高 河野 岩切 椎葉',
    鹿児島: '山下 川畑 前田 有村 上村 吉留 永田',
    沖縄: '比嘉 金城 大城 宮城 新垣 玉城 上原 島袋 平良 山城 宮里 照屋 砂川 新里 伊波 知花 仲村 与那嶺'
  };
  // 名前：よくある名前、2文字、3文字、1文字、カタカナ
  const MEI = [
    [22, cut(`大翔 大和 大智 翔太 愛斗 太陽 陽向 陽斗 大雅 陽翔 琉生 翔大 一真 裕太 颯汰 翔琉 海翔 響生 聡太 蓮斗 翔真 駿太 瑛太 陽太 拓夢 瑛斗 大輝 大地 悠斗 悠人 優斗 拓海 健太 颯太 悠真 海斗 優太 航大 拓真 大成 大我 優翔 拓実 蒼空 雄大 拓斗 悠仁 航輝 康太 大樹 優樹 遥斗 蒼太 奏太 颯真 晴斗 隼人 直樹 匠海 健斗 圭吾 遼太郎 琉斗 優真 涼太 大貴 恵太 翔平 一輝 亮太 結翔 湊斗`)],
    [54.4, cut(`淳弥 拓己 由和 凌空 一心 留生 翔也 宏樹 将吾 遥真 拓志 寧央 心大 晃輔 知正 桜太 慧心 慈心 星輝 正剛 恭瑛 舜也 蓮音 啓仁 稀翠 皓大 陽大 脩汰 英太 琉星 璃空 英司 翔一 悠晴 悠里 幸大 柊二 秀真 莉雄 晃真 謙成 滉起 隆樹 知輝 琥己 来翔 正也 元太 大河 篤希 凌太 唯一 一樹 侑大 悠成 陽聖 朋寛 隼也 朔太 颯斗 光佑 太一 天星 煌成 泰輝 航成 隆也 大惺 匠太 聖也 勘太 路歩 翔矢 雄飛 昂佑 湧斗 陽輝 快晟 悠吾 侑真 歩真 哲平 歩夢 玲輝 光洋 竜暉 遼平 文翔 翔夢 恵夢 龍斗 穂高 真聖 鉄平 康平 諒大 泰成 空輝 友翔 凱斗 弘晴 直大 耕平 海星 海成 伸伍 柊真 莉玖 健登 琉羽 稜也 冬馬 晃平 遥陽 晴翔 岳士 晃生 桔平 純輔 虎将 将大 幹大 宏成 尚太 歩武 貫太 圭介 希翔 遼太 敦也 智貴 新大 誠大 晴樹 遼希 竜典 雄弥 渉真 悠佑 孝汰 悠汰 紘大 憲汰 幸希 怜央 耕司 龍輝 力斗 謙信 遼馬 孝輔 謙太 亮河 天斗 一馬 賢汰 湊暉 翔音 大星 大将 遼夢 瑛大 瑞稀 光希 朝陽 恭平 悠眞 隼士 一翔 瑛二 鷹大 琉惺 旬希 良太 真大 将真 律輝 慎一 悠徳 一太 光成 清吾 侑志 蒼生 晃大 伸広 琉真 亮佑 天真 蒼亮 朋希 和真 智希 絢心 朋貴 悠矢 祐帆 勇琉 奏風 暖太 遼介 龍生 太河 宏伸 昌平 温大 康生 朋樹 悠也 春輝 虎徹 瑛真 昊真 龍太 一斗 駿輝 大登 亮祐 友哉 右京 竣也 優也 敦士 悠希 永遠 健汰 広貴 斗真 遥翔 公輔 凰雅 悠利 健真 悠生 真尋 哉斗 来空 晶翔 大晟 功成 稜介 涼真 凱也 大悟 勇飛 息吹 知希 柊斗 真寛 陸翔 敬祐 秀哉 奏良 煌大 健聖 寛也 聡志 皇成 健心 雄星 誠吾 隆晴 琉聖 稜太 悠翔 龍我 翔斗 風汰 慶翔 謙士 和哉 龍空 一颯 壮真 優智 秀明 啓汰 拓隼 柊哉 楓雅 幸多 丈治 真陽 蒼汰 颯志 絃太 直希 裕真 陽生 龍平 羚斗 優雅 颯大 一平 春翔 陸空 大馳 直哉 雅也 颯空 晃造 翔惺 伊織 修五 悟志 真翔 銀士 勝斗 幸輝 祐斗 俊介 佑樹 亮汰 侑成 泰晟 文太 淳哉 亮哉 亮大 夏輝 陽希 俊輔 遥希 蒼介 知季 将志 友春 海生 颯我 颯樹 健人 悠太 祐介 亮介 雄斗 陸斗 樹生 直人 奏斗 湊大 慶太 慶次 慶人 啓太 啓介 健吾 健介 健翔 賢人 賢吾 賢太 航平 航希 航太 晃希 晃成 幸太 幸成 幸喜 岳斗 岳大 海吏 海人 魁斗 開斗 快斗 快成 快人 一成 郁斗 郁弥 育斗 陽介 陽平 陽仁 陽真 陽呂 悠馬 悠平 悠雅 勇斗 勇気 勇人 勇翔 勇輝 優成 優生 優輝 優磨 佑真 佑太 佑斗 結斗 結仁 結大 由真 友希 友樹 裕貴 裕斗 祐希 祐真 雄介 雄士 雄真 雄登 義人 吉平 嘉人 理人 理玖 璃久 律希 律斗 諒太 諒真 凌大 凌雅 凌我 涼平 涼雅 涼斗 龍也 龍馬 龍翔 龍聖 龍星 竜也 竜馬 竜聖 琉太 琉輝 玲央 玲音 怜斗 蓮也 蓮哉 蓮太 蓮大 蓮翔 朗人 和希 和斗 和也 和樹 和輝 渉太 正樹 正悟 正真 誠也 誠人 聖斗 聖真 聖大 聖人 星斗 星哉 晴太 晴輝 晴人 晴生 清志 清太 修平 修斗 修真 秀太 秀斗 秀人 柊太 柊人 柊吾 俊太 俊平 駿斗 駿介 駿平 駿也 隼斗 隼平 隼太 順平 春斗 春樹 春馬 旬哉 潤平 翔吾 翔馬 翔悟 翔哉 将太 将斗 将輝 尚希 尚輝 尚人 昇太 祥太 祥平 渓太 渓斗 真也 真斗 真生 真人 真輝 慎也 慎吾 心翔 仁太 仁斗 迅斗 進太 新太 颯一 颯人 颯哉 颯馬 蒼真 蒼大 蒼士 蒼馬 蒼樹 蒼人 創太 創士 壮太 壮志 壮大 宗真 宗太 宗汰 奏多 奏汰 奏人 奏佑 泰雅 泰地 泰斗 泰生 泰河 大夢 大弥 大心 大喜 大翼 太智 太志 太洋 太雅 太希 琢磨 琢真 拓哉 拓也 拓巳 拓人 匠真 匠人 丈太 丈斗 知也 知樹 智也 智哉 智大 智樹 智輝 千尋 朝日 天馬 天翔 斗亜 斗希 登真 透真 橙真 冬真 透也 藤吾 瑠斗 瑠偉 直弥 直也 直生 直輝 夏生 虹太 隼大 陽登 飛翔 飛鳥 飛向 響太 響斗 響希 響平 文哉 文也 歩希 歩斗 豊大 帆高 北翔 将生 雅斗 雅人 雅貴 雅樹 雅大 政宗 正宗 真幸 瑞樹 瑞生 瑞人 瑞季 充輝 湊人 湊太 宗佑 宗史 元希 元気 柾斗 礼人 基樹 康介 康誠 康成 恒太 恒輝 紘斗 紘生 紘希 煌斗 煌太 煌生 煌牙 光稀 光輝 光生 倖太 倖斗 倖大 虎大 虎哲 虎鉄 琥太 玄太 元基 絃斗 謙斗 謙吾 謙心 憲太 憲伸 慧太 慧斗 恵斗 恵大 圭佑 圭太 圭人 圭汰 敬太 敬人 景太 銀太 恭介 恭吾 恭太 恭弥 京介 京太 京平 杏太 鷹斗 鷹也 勘介 寛太 寛人 寛大 幹太 栞太 空翔 空大 空斗 空良 昂生 昂大 昂輝 昂平 晃太 弘樹 弘人 弘大 宏太 宏斗 広大 広夢 洸太 洸斗 洸希 洸介 滉大 滉太 滉斗 浩太 浩平 晄大 碧人 碧斗 碧生 碧海 彩人 朔也 朔斗 朔矢 咲太 桜介 桜雅 桜士 志音 志温 志門 獅童 時生 樹里 秋斗 逸生 逸斗 逸平 一護 一誠 一晟 一翼 伊吹 伊月 維月 樹希 維新 偉月 瑛人 瑛心 瑛仁 瑛士 瑛介 英寿 英斗 英知 永真 永斗 叡人 詠太 燈真 旺佑 旺太 旺汰 央雅 央翔 音弥 温人 暖人 温真 海音 海里 楓太 楓斗 楓馬 風雅 風太 風馬 岳人 義斗 規介 輝人 輝政 輝大 輝星 基生 貴大 貴斗 貴也 貴裕 恭佑`)],
    [11, cut(`虎太郎 龍之介 朔太郎 陽之介 誠志郎 颯之介 耕太朗 仁悟朗 侑太郎 心太郎 賢志郎 洸史郎 祥太郎 涼太郎 真太郎 大志郎 源二郎 慎太郎 翔一郎 浩志郎 隼之介 信之介 誠之助 迅一郎 優一朗 光志朗 丈一郎 雄太郎 蓮太朗 連太郎 晄太朗 健太郎 宗二郎 那由太 健士朗 隆一郎 悠之介 孝太郎 光太郎 惣一朗 晃太朗 太一朗 竜之介 仁一郎 琥太郎 倫太郎 奏太朗 京太郎 龍太郎 桜太郎 隼太朗 壮一郎 慶一郎 新之助 清志郎 優太郎 虎之介 凛太郎 宗一郎 修一郎 恭一郎 幸四郎 小太郎 正太郎 銀次郎 廉太郎 寛太朗 圭一郎 勇太朗 航太郎 泰一郎 泰士朗 航一朗 晴太郎 陽太郎 瑛太郎 栄一郎 敬太郎 幸太郎 慧太郎 啓太郎 蒼太郎 創一郎 創太郎 総一郎 惺太郎 誠一郎 善太郎 大二郎 忠太郎 徹太郎 理一郎 諒太郎 亮太朗 凌太郎 林太郎 礼次郎 麟太郎 鉄太郎 寅次郎 寅之助 辰之助`)],
    [12, cut(`蓮 颯 翔 陸 湊 樹 輝 塁 元 仁 瞬 力 歩 丈 銀 凛 大 昴 舜 玄 涼 惇 凪 真 澪 泰 柊 翼 悠 潤 心 皓 玲 諒 渉 尊 遼 瑶 天 巧 秀 豪 響 快 漣 裕 匠 祥 健 亮 駿 隼 凌 楓 晴 新 奏 迅 航 岳 櫂 暁 慧 稜 旭 律 蒼 陽 光 圭 空 海 慶 慎 誠 剛 学 薫 駆 創 直 暖 令 円 賢 士 嵐 青 桂 蔵 環 錬 廉 滉 昊 櫓`)],
    [0.6, cut(`レオ カイ ルイ ノア ジョエル アレックス ルーカス マイケル ダニエル ジェームズ レイ ケビン ブライアン アンディ ハロルド`)]
  ];
  const MARK = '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j02pTbNNxE3FTf9ND04kTkJOT05sTo9Ow07KTtFO207lTghPFk9dT19Pa09zT4RPh0+RT6dPqE+yT8dP4k/4Tw5QElAZUBtQHlA6UD5QQVBFUF1QaFBtUIdQjlCTULdQxFDOUOpQ7FDuUAZRGFEqUURRV1FaUXZRflGKUZtRtlG8UeVR81EyUkJSRFJPUlZSiVKsUrZS01L6UvtSA1MOUw9TE1NTU1pTh1OlU6ZTulPUU+JT7FP2UxFUQ1R/VI5UklSoVMdU1lTYVN9U6FTrVOxUJFUpVUJVa1WFVZtVsVXBVcJV2VXbVQZWLVYuVjpWUlZTVlpWaVaWVspWy1bNVvBWBlcHV1pXXFdeV4VXkletV7dXy1fcV+1X+Vf/Vw1YElgWWBpYOVhcWF5YcFimWLFYuVjIWBZZL1lQWVtZZFmLWZFZnFmdWalZs1nhWfpZ/1kKWjtaPVp5WnpagFqPWu9aDlsjWy1bd1uCW49bs1u2W8hbBFwLXBVcIVw5XGNcZ1yJXJFclFyZXMxc0FwsXUFdVV1WXWZdfF2DXYxdsF26Xbxdvl3OXdFdAV4tXkleVF5XXllea15/XqxeAV8VXxdfRF9SX15fZF9mX3hfvV/8XxlgNmA5YEBgbGBuYIhgp2CwYLVguGC6YPhg/GARYRVhWGF2YYthkmGfYdZh2GHbYeRh/WEQYn1ihGKMYpdirGKzYrpivWLYYuRi+GL7Yv5iKWMsYzpjRGNJY1tjX2NrY29jjmOaY8Rj2WPbY+Jj+WP7YwlkEmQgZFFkaGR0ZIJko2TbZONk+2QmZS1lSGVXZVplbWVyZYxlmGXKZexl+GX6ZQ5mO2ZHZoRmqmazZgdnF2chZzNnTmeXZ7NnwGf7ZxFoTGhhaGJoamh5aH1ohmimaMJozWjYaA1pM2k/aWJpemmsadlp4mnjaQRqOGo8ak9qUWpeaoJquGrYauJq9moCawZrFGsxazdrOWtta81r1mvqawFsGWwkbCVsaGxtbI5somy5bOxs+GwVbRZtLW0+bUptWm1zbZRtlm3ObQ5uD243bmBujG6SbqBuqm7ebutu+G4CbxNvI28sby1vWm9rb5Vvw2/nbw9wFnAbcCxwYnB2cJZw3HDucAlxEHEWcU1xV3FZcXRxh3GPcZBxvHHqcetx9XH8cSRyLHI8cnJyinKrcrZy0nLWcuZy63L2cgtzJnNVc2xzcHNyc6Fzt3Pdc99z/nMcdCB0LnRBdHt0gXSldKh0t3TfdPN0EXUfdSB1KHVWdV91ZHVydZR1AnYUdjh2XHZmdm52g3abdr924nb3dvh2FXcWdy53c3eAd4l3nXfJd9d34Hfjdwh4M3iTeJp4sXi0eLV4ynjTeNx49nj8eAd5PHlIeVZ5V3leeXt5iHmUeah5vXnXeeJ543n5eSl6Lnoxek56XHqOerR633riehZ7GHsye057h3uIe6l7wnvTe0d8W3xhfGV8ZnyTfK181XzXfBJ9JX00fUl9U31kfWx9dH15fYh9j32cfaF9pH2ofb19wn3Ofdp9CX4Vfhh+P35Lfk1+o36sfrV+yX7bfgF/An8Qfy5/MH89f0Z/U39of35/q3/Sf+x/A4ALgDWAZoDFgOGA8IAPgSyBL4E6gUiBS4FwgXaBvYHJgdGBD4IZgiOCgoKNgqiCroLQgteCCoMLgw6DbYN1g36Dl4Ofg6aDtYPUg96D9oP5gzCEf4SrhMqEA4UJhQ+FEIUchSKFMoVbhXGFioWYhaaF1YXbhd+F74XxhSaGLYYvhkWGVYZchqWGqobFhtaG5obxhgaHboeTh5+Hooekh62Hw4fNh9KH5ocAiAyITIhoiG+IgYiDiJyIoYiqiNOI84j+iASJFokmiTiJT4mZiQmKD4oVijOKVIpcimaKi4rBiuGK8IoBiw6LIIsqi1KLWYt7i66Ly4vZi+KL5Yvvi/OLF4wkjCaMOIw7jEOMYIxrjKCMpYz5jBiNJI0yjV6Nbo16jZON043UjRqOG440jkqOaY54jo2OlI6fjseO0o7ajviOXI9fj3qPf4+Wj72Px4/5jwuQJZAokFiQdZCdkLKQu5DUkNaQ6pD7kAWRCJETkRWRbJFvkX2Rs5HLkeWREZI5kkKSTpJjknaSfZKVkrGSz5LVku6SBpMLkxuTKJNQk2+TiZOZk6GTpJPek/6TApQvlFSUVpRZlHOUfpSFlJWUy5TclN6U9ZQWlU+VWZWilcCVx5XNlc+V1JX9lQ2WF5YalkeWj5bZluaW9Zb5lv2WJ5c+l0CXRJdIl36XiZful/SXD5gUmCSYT5hQmFGYdpiKmJeYp5ismMKYB5kOmSGZQpmSma6ZsJmxmbOZ1JnXmRyaM5o3mkqaWpppmnGadJp2msGawprOmtGa75rwmhObHpsym3Sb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';
  let marks = null;
  const SAME = { 髙: '高', 﨑: '崎', 濵: '濱', 邊: '辺', 邉: '辺', 澤: '沢', 齋: '斎', 齊: '斉', 櫻: '桜', 廣: '広', 國: '国', 眞: '真', 桒: '桑', 嶋: '島' };
  function hash(s) {
    let x = 0x811c9dc5; for (const c of [...s].map(c => SAME[c] || c).join('').replace(/渡部/g, '渡辺')) x = Math.imul(x ^ c.charCodeAt(0), 0x01000193) >>> 0;
    return (x ^ (x >>> 16)) & 0xffff;
  }
  function isReal(full) {
    if (!marks) { marks = new Set(); const b = atob(MARK); for (let i = 0; i < b.length; i += 2) marks.add(b.charCodeAt(i) | b.charCodeAt(i + 1) << 8); }
    return marks.has(hash(full));
  }
  const pick = (a, r) => a[Math.floor(r() * a.length)];
  const from = (T, r) => { let u = r() * 100; for (const [w, a] of T) { if (u < w) return pick(a, r); u -= w; } return pick(T[0][1], r); };
  // 沖縄は名字がはっきり違うので多め、ほかの地方は少しだけ
  const seiOf = (r, pref) => (r() < (pref === '沖縄' ? 0.72 : 0.16) && LOCAL[pref] ? pick(cut(LOCAL[pref]), r) : from(SEI, r));
  function random(rnd = Math.random, o = {}) {
    let n = '';
    for (let i = 0; i < 40; i++) { const a = seiOf(rnd, o.pref), b = from(MEI, rnd); n = `${a} ${b}`; if (a.slice(-1) !== b[0] && !isReal(a + b)) return n; }
    return n;
  }
  const api = { random, isReal, lists: () => ({ sei: [...new Set([...SEI.flatMap(x => x[1]), ...Object.values(LOCAL).flatMap(cut)])], mei: MEI.flatMap(x => x[1]) }) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AmateurNames = api;
})(typeof window !== 'undefined' ? window : globalThis);
