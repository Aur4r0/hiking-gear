/**
 * Curated outdoor gear catalog and trail loadout guides.
 * All specs and prices are approximate reference figures for prototype demonstration.
 */

window.OUTDOOR_DATA = {
  categories: [
    { id: "all", label: "全部装备" },
    { id: "shell", label: "冲锋衣" },
    { id: "insulation", label: "保暖层" },
    { id: "pack", label: "登山包" },
    { id: "footwear", label: "徒步鞋" },
    { id: "sleep", label: "睡眠/庇护" },
    { id: "accessories", label: "配件/炉具" }
  ],

  gears: [
    // --- 冲锋衣 (10 models, matching the MVP idea doc) ---
    {
      id: "arc-beta-lt",
      name: "Beta Lightweight Jacket",
      brand: "Arc'teryx 始祖鸟",
      category: "shell",
      image: "assets/gears/arc-beta-lt.jpg",
      defaultCarry: "base",
      price: 4500,
      weightG: 340,
      rating: 4.8,
      membrane: "GORE-TEX ePE (40D)",
      waterproof: "具体水压待核实",
      breathability: "高 (腋下拉链)",
      scenarios: ["高海拔重装", "多雨山脊", "四季通用"],
      trails: ["wugongshan", "yubeng"],
      summary: "40D 表布兼顾重量与耐磨需求，腋下拉链便于爬升时通风。",
      pros: ["立体剪裁抬手不上缩，背大包不勒肩", "40D 面料在轻量与耐磨之间平衡极佳", "风帽贴合度顶级，强风下不遮挡视线"],
      cons: ["国内专柜溢价高，常年断码", "日常城市通勤略显硬挺"],
      buyingAdvice: "预算充足且打算走多条经典高海拔线路，一步到位选它基本不会后悔；仅走低海拔轻装则性能过剩。",
      buyUrl: "#demo-link"
    },
    {
      id: "montbell-storm-cruiser",
      name: "Storm Cruiser 风暴巡洋舰",
      brand: "Montbell",
      category: "shell",
      image: "assets/gears/montbell-storm-cruiser.jpg",
      defaultCarry: "base",
      price: 1680,
      weightG: 254,
      rating: 4.9,
      membrane: "GORE-TEX 3L C-KNIT (20D)",
      waterproof: "面料标准 ≥20,000mm",
      breathability: "极高 (C-KNIT内衬)",
      scenarios: ["轻量化徒步", "江南多雨", "应急雨壳"],
      trails: ["wugongshan", "hutiaoxia"],
      summary: "旧款三层 GORE-TEX，男款平均重 254 g，适合关注收纳和重量的徒步者。",
      pros: ["重量仅 254g，收纳后只有一个拳头大小", "C-KNIT 内衬贴肤柔软，没有传统硬壳的塑料摩擦声", "海淘/日代价格极香，性价比无敌"],
      cons: ["20D 表布钻密林灌木丛时需小心勾挂", "无腋下拉链，大强度暴汗时依赖面料本身透气"],
      buyingAdvice: "如果你追求轻量化（Base Weight < 8kg）或常走武功山、虎跳峡这类轻重装过渡线路，闭眼入。",
      buyUrl: "#demo-link"
    },
    {
      id: "patagonia-torrentshell-3l",
      name: "Torrentshell 3L 暴雨壳",
      brand: "Patagonia 巴塔哥尼亚",
      category: "shell",
      image: "assets/gears/patagonia-torrentshell-3l.jpg",
      defaultCarry: "base",
      price: 1299,
      weightG: 400,
      rating: 4.6,
      membrane: "H2No 3L (50D 再生尼龙)",
      waterproof: "20,000mm",
      breathability: "中高 (双开腋下拉链)",
      scenarios: ["新手入门", "长线多雨", "耐磨耐造"],
      trails: ["wugongshan", "yubeng"],
      summary: "千元档最稳的 3 层硬壳，50D 面料耐造到可以当传家宝。",
      pros: ["50D 外层面料非常抗造，钻树林摩擦不心疼", "带双向腋下拉链，散热控制比同价位好一截", "可收纳进左侧口袋，环保再生材质"],
      cons: ["面料偏硬，走路时沙沙声较明显", "美版袖子偏长，建议选小一码"],
      buyingAdvice: "预算 1000-1500 元、第一件真正意义上的徒步硬壳首选，比很多虚标参数的国产品牌稳得多。",
      buyUrl: "#demo-link"
    },
    {
      id: "kailas-mont-x",
      name: "MONT-X 全天候硬壳",
      brand: "KAILAS 凯乐石",
      category: "shell",
      image: "assets/gears/kailas-mont-x.jpg",
      defaultCarry: "base",
      price: 2600,
      weightG: 475,
      rating: 4.7,
      membrane: "GORE-TEX 3L (75D)",
      waterproof: "28,000mm+",
      breathability: "中 (腋下拉链)",
      scenarios: ["高海拔重装", "雪山攀登", "极端风雪"],
      trails: ["yubeng"],
      summary: "国产硬壳天花板之一，75D 装甲级防护，版型专为亚洲人优化。",
      pros: ["亚洲人版型友好，袖长与衣长比例舒适", "75D 耐磨面料，重装背负肩带长期摩擦无压力", "防风雪裙与高领口设计在垭口大风天安全感拉满"],
      cons: ["重量接近一斤，轻量化玩家会觉得沉", "夏季低海拔穿着会偏闷"],
      buyingAdvice: "打算走雨崩冬季、哈巴/四姑娘山大峰或高海拔重装线，它是性价比很高的硬核防护壳。",
      buyUrl: "#demo-link"
    },
    {
      id: "marmot-precip-eco",
      name: "PreCip Eco 轻量雨壳",
      brand: "Marmot 土拨鼠",
      category: "shell",
      image: "assets/gears/marmot-precip-eco.jpg",
      defaultCarry: "base",
      price: 680,
      weightG: 286,
      rating: 4.3,
      membrane: "NanoPro 2.5L",
      waterproof: "10,000mm",
      breathability: "中 (腋下拉链)",
      scenarios: ["一日轻徒步", "预算入门", "防风防小雨"],
      trails: ["hutiaoxia"],
      summary: "六七百块带腋下拉链的轻量雨壳，入门体验户外的低成本门票。",
      pros: ["价格亲民，重量不到 300g", "同价位少见地保留了腋下透气拉链", "收纳方便，平时丢包里当备用防风衣毫无负担"],
      cons: ["2.5L 涂层使用 2-3 年后容易老化脱层", "持续大暴雨 3 小时以上会有渗水风险"],
      buyingAdvice: "只走周末一日线或虎跳峡这类成熟商业路线，先花 600+ 试试水，确定爱上徒步再升级 3L GTX。",
      buyUrl: "#demo-link"
    },
    {
      id: "decathlon-mh500",
      name: "MH500 徒步冲锋衣",
      brand: "Decathlon 迪卡侬",
      category: "shell",
      image: "assets/gears/decathlon-mh500.jpg",
      defaultCarry: "base",
      price: 699,
      weightG: 545,
      rating: 4.5,
      membrane: "自研 3L 防水膜",
      waterproof: "25,000mm",
      breathability: "中 (腋下拉链)",
      scenarios: ["新手入门", "多雨山脊", "高性价比"],
      trails: ["wugongshan", "hutiaoxia"],
      summary: "预算有限时可考虑这款三层雨壳。不同货号的重量和防水参数有差异，购买前请核对吊牌。",
      pros: ["价格较低", "可到门店试穿并检查通风开口"],
      cons: ["库内重量与不同地区在售版本不一致，建议实称"],
      buyingAdvice: "先确认具体货号，再比较防水参数和穿着空间。",
      buyUrl: "#demo-link"
    },
    {
      id: "mammut-convey-tour",
      name: "Convey Tour HS 轻量硬壳",
      brand: "Mammut 猛犸象",
      category: "shell",
      image: "assets/gears/mammut-convey-tour.jpg",
      defaultCarry: "base",
      price: 1850,
      weightG: 336,
      rating: 4.6,
      membrane: "GORE-TEX 2.5L Paclite",
      waterproof: "28,000mm",
      breathability: "中高 (腋下拉链)",
      scenarios: ["轻量化徒步", "春秋三季", "颜值通勤"],
      trails: ["wugongshan", "hutiaoxia"],
      summary: "修身利落颜值在线，336g 兼顾 GTX 防护与日常实穿性。",
      pros: ["剪裁偏修身，拍照上镜，红标象 logo 辨识度高", "Paclite 轻量好收纳，带腋下拉链", "活动价经常下探到 1600-1900 元"],
      cons: ["2.5L 内衬出汗后直接贴短袖会有点粘皮肤", "耐磨度不及 3L 重装壳"],
      buyingAdvice: "平时上班也想穿、周末走 1-2 天轻重装徒步，追求颜值与实用兼顾可以选它。",
      buyUrl: "#demo-link"
    },
    {
      id: "rab-firewall",
      name: "Firewall 弹力硬壳",
      brand: "Rab",
      category: "shell",
      image: "assets/gears/rab-firewall.jpg",
      defaultCarry: "base",
      price: 1950,
      weightG: 488,
      rating: 4.7,
      membrane: "Pertex Shield 3L",
      waterproof: "20,000mm",
      breathability: "极高 (动态透气)",
      scenarios: ["高强度爬升", "多雨潮湿", "舒适体感"],
      trails: ["wugongshan", "yubeng"],
      summary: "英国多雨山地基因，Pertex Shield 带来难得的微弹与超高透气感。",
      pros: ["面料自带微弹，攀爬大跨步动作完全无束缚", "湿热环境下的透气体感优于普通 GTX", "风帽带硬质帽檐，雨天不糊眼镜"],
      cons: ["国内小众，试穿渠道少", "静水压极限略低于 GTX Pro"],
      buyingAdvice: "如果你极度讨厌硬壳的僵硬感和闷热感，常在南方湿热山区徒步，Rab 的动态透气会让你惊喜。",
      buyUrl: "#demo-link"
    },
    {
      id: "norrona-falketind-gtx",
      name: "Falketind Gore-Tex Jacket",
      brand: "Norrøna 老人头",
      category: "shell",
      image: "assets/gears/norrona-falketind-gtx.jpg",
      defaultCarry: "base",
      price: 3800,
      weightG: 416,
      rating: 4.8,
      membrane: "GORE-TEX 3L (30D 再生尼龙)",
      waterproof: "28,000mm+",
      breathability: "高 (超长腋下拉链)",
      scenarios: ["高海拔重装", "四季通用", "色彩辨识度"],
      trails: ["yubeng", "wugongshan"],
      summary: "北欧撞色美学与极致功能细节，胸前大口袋专为背包腰带避让设计。",
      pros: ["高位胸袋在扣上重装包腰带后依然轻松取物", "超长腋下拉链散热效率极高", "色彩鲜明，在雪山和雾天具备极高安全辨识度"],
      cons: ["袖子偏长，身材娇小用户需注意尺码", "价格偏高，国内售后不如始祖鸟方便"],
      buyingAdvice: "看腻了满山始祖鸟、想要更专业的高位口袋与北欧配色，老人头 Falketind 是绝佳替代。",
      buyUrl: "#demo-link"
    },
    {
      id: "tnf-summit-futurelight",
      name: "Summit Papsura FUTURELIGHT",
      brand: "The North Face 北面巅峰",
      category: "shell",
      image: "assets/gears/tnf-summit-futurelight.jpg",
      defaultCarry: "base",
      price: 2998,
      weightG: 224,
      rating: 4.5,
      membrane: "FUTURELIGHT 3L 纳米纺丝",
      waterproof: "20,000mm",
      breathability: "极高 (空气可穿透)",
      scenarios: ["快速轻装", "高强度爬升", "越野跑/速穿"],
      trails: ["hutiaoxia", "wugongshan"],
      summary: "224g 的极致透气硬壳，爬坡时几乎感觉不到穿着雨衣。",
      pros: ["224g 极致轻盈，面料柔软静音", "纳米纺丝膜主动透气性极强，大幅减少汗湿失温", "巅峰系列做工扎实"],
      cons: ["极限强风环境下防风体感略逊于 GTX", "超轻面料耐磨度一般，不适合背 15kg 以上重装"],
      buyingAdvice: "适合武功山一日速穿、虎跳峡轻装或爱出大汗的体能型玩家。",
      buyUrl: "#demo-link"
    },

    // --- 保暖层 ---
    {
      id: "patagonia-r1-air",
      name: "R1 Air Crew / Full-Zip 抓绒",
      brand: "Patagonia 巴塔哥尼亚",
      category: "insulation",
      image: "assets/gears/patagonia-r1-air.jpg",
      defaultCarry: "worn",
      price: 1199,
      weightG: 366,
      rating: 4.9,
      membrane: "中空锯齿抓绒 (100% 再生聚酯)",
      waterproof: "不防水 (动态保暖层)",
      breathability: "极高",
      scenarios: ["行进保暖", "高海拔清晨", "三季百搭"],
      trails: ["wugongshan", "yubeng", "hutiaoxia"],
      summary: "动态保暖神衣：爬坡不闷汗，停下来套上冲锋衣立刻锁温。",
      pros: ["锯齿状中空纤维排汗极快，湿了也很快干", "重量轻、压缩体积小", "贴身穿亲肤，不扎人"],
      cons: ["完全不防风，单穿遇风直接透心凉", "外层较易起球或勾丝"],
      buyingAdvice: "徒步最该买的中层不是排骨羽绒，而是动态抓绒。R1 Air 几乎覆盖全年 80% 的行进场景。",
      buyUrl: "#demo-link"
    },
    {
      id: "montbell-plasma-1000",
      name: "Superior Down 800FP 轻量羽绒",
      brand: "Montbell",
      category: "insulation",
      image: "assets/gears/montbell-plasma-1000.jpg",
      defaultCarry: "base",
      price: 1150,
      weightG: 188,
      rating: 4.8,
      membrane: "800FP 鹅绒 + 10D Ballistic 尼龙",
      waterproof: "DWR 防泼水",
      breathability: "中",
      scenarios: ["营地静态保暖", "垭口防失温", "轻量化"],
      trails: ["wugongshan", "yubeng"],
      summary: "不到 200g 的营地保命神器，塞在包底几乎忘了它的存在。",
      pros: ["188g 极轻，蓬松度高，营地静坐保暖效率极高", "性价比远超同级别欧美品牌", "抗静电处理，穿脱不噼里啪啦"],
      cons: ["10D 面料极薄，严禁靠近炉头火星或灌木", "不能穿着剧烈爬坡，出汗易塌绒"],
      buyingAdvice: "记住原则：抓绒走路穿，羽绒停下穿。武功山夜晚山脊和雨崩冰湖垭口全靠它保命。",
      buyUrl: "#demo-link"
    },

    // --- 登山包 ---
    {
      id: "osprey-talon-33",
      name: "Talon 魔爪 33L 徒步包",
      brand: "Osprey 小鹰",
      category: "pack",
      image: "assets/gears/osprey-talon-33.jpg",
      defaultCarry: "base",
      price: 1399,
      weightG: 1100,
      rating: 4.8,
      membrane: "100D 再生高强尼龙 + AirScape 背负",
      waterproof: "防泼水 (需配防雨罩)",
      breathability: "高 (波浪泡沫背板)",
      scenarios: ["1-2日轻装", "客栈反穿", "虎跳峡/雨崩"],
      trails: ["hutiaoxia", "yubeng", "wugongshan"],
      summary: "轻装客栈徒步的黄金容量，贴合背负让你爬坡时包随人动。",
      pros: ["33L 刚好装下冲锋衣、羽绒、水袋、路餐与换洗衣物", "腰带口袋大，手机和能量胶随手拿", "自带登山杖随行外挂系统，过手脚并用路段超方便"],
      cons: ["无自带防雨罩，需另配", "舒适负重上限约 10kg，不适合背帐篷重装"],
      buyingAdvice: "如果不打算自己背帐篷露营（住武功山客栈、雨崩民宿、虎跳峡 Halfway），30-35L 是最舒服的黄金容量。",
      buyUrl: "#demo-link"
    },
    {
      id: "gregory-zulu-55",
      name: "Zulu 55L 重装徒步包",
      brand: "Gregory 格里高利",
      category: "pack",
      image: "assets/gears/gregory-zulu-55.jpg",
      defaultCarry: "base",
      price: 1899,
      weightG: 1680,
      rating: 4.7,
      membrane: "210D 蜂窝尼龙 + FreeFloat 悬浮背负",
      waterproof: "自带防雨罩",
      breathability: "极高 (镂空网背)",
      scenarios: ["2-4日重装露营", "武功山扎营", "高负重"],
      trails: ["wugongshan"],
      summary: "重装露营的“沙发背负”，背 14kg 走武功山绝望坡肩膀依然不酸。",
      pros: ["腰带承重分散极佳，真正把重量压在胯骨上", "U 型前开大拉链，找包底睡袋不用翻箱倒柜", "悬浮网背夏天排汗一流"],
      cons: ["自重 1.68kg 不算超轻", "弧形网背略微压缩内部空间，打包需要技巧"],
      buyingAdvice: "打算自己背帐篷睡袋在武功山看星空，选 50-55L 的成熟背负包，别贪便宜买无骨架软包。",
      buyUrl: "#demo-link"
    },

    // --- 徒步鞋 ---
    {
      id: "hoka-anacapa-mid",
      name: "Anacapa 2 Mid GTX 中帮徒步鞋",
      brand: "HOKA",
      category: "footwear",
      image: "assets/gears/hoka-anacapa-mid.jpg",
      defaultCarry: "worn",
      price: 1499,
      weightG: 860,
      rating: 4.7,
      membrane: "GORE-TEX + Vibram Megagrip 湿地止滑大底",
      waterproof: "完全防水",
      breathability: "中",
      scenarios: ["长距离下坡护膝", "泥泞碎石", "雨崩/武功山"],
      trails: ["wugongshan", "yubeng", "hutiaoxia"],
      summary: "Vibram 湿地止滑 + 厚底缓震，武功山连续下坡救膝盖神器。",
      pros: ["Vibram Megagrip 在湿滑青苔石板上抓地力极其安心", "厚底缓震大幅缓解下山时的膝盖冲击", "几乎不用磨合，新鞋上脚就能走长线"],
      cons: ["鞋底较宽，走极窄碎石横切路略显笨重", "大底齿纹磨损比传统硬底重装靴快"],
      buyingAdvice: "选徒步鞋认准 Vibram Megagrip 大底。雨崩泥路和武功山雨后草甸，抓地力直接决定摔不摔跤。",
      buyUrl: "#demo-link"
    },

    // --- 睡眠 / 庇护 (补齐重装露营核心三大件) ---
    {
      id: "bigagnes-copper-spur-ul2",
      name: "Copper Spur HV UL2 马刺双人超轻帐",
      brand: "Big Agnes 毕格尼斯",
      category: "sleep",
      image: "assets/gears/bigagnes-copper-spur-ul2.jpg",
      defaultCarry: "base",
      price: 3499,
      weightG: 1420,
      rating: 4.8,
      membrane: "超轻双硅涂格子尼龙 + DAC Featherlite 铝杆",
      waterproof: "1,200mm (涂硅防雨)",
      breathability: "双门双前厅 · 极佳防结露",
      scenarios: ["2-4日重装露营", "轻量化扎营", "武功山观星"],
      trails: ["wugongshan"],
      summary: "自立式超轻帐篷标杆，1.42kg 换来双开门和能坐直的宽敞空间。",
      pros: ["双开门 + 双前厅设计，两人露营互不跨过、背包鞋子有地方放", "全自立结构，山脊草甸和碎石营地 5 分钟快速搭建", "垂直侧壁设计让头部空间非常宽裕"],
      cons: ["超轻面料必须配地布使用，否则易被碎石扎破", "价格偏高，强风垭口需打满全部风绳"],
      buyingAdvice: "打算认真走重装露营线，帐篷是最值得减重的“大件”；单人预算有限也可看国产三峰飘云 2。",
      buyUrl: "#demo-link"
    },
    {
      id: "blackice-g700",
      name: "G700 800FP 鹅绒睡袋",
      brand: "BlackIce 黑冰",
      category: "sleep",
      image: "assets/gears/blackice-g700.jpg",
      defaultCarry: "base",
      price: 1180,
      weightG: 1080,
      rating: 4.7,
      membrane: "700g 800FP 拒水白鹅绒 + 15D 尼龙",
      waterproof: "DWR 拒水绒 + 防泼水表布",
      breathability: "舒适温标 -5°C",
      scenarios: ["春秋高海拔露营", "武功山山脊过夜", "高性价比"],
      trails: ["wugongshan"],
      summary: "国内徒步圈人手一条的性价比神袋，春秋 2000m+ 山脊稳稳睡暖。",
      pros: ["700g 充绒做到约 1kg 总重，压缩体积小", "春秋武功山、鳌太低营地等 0°C 上下环境极其稳妥", "国产大厂品控稳定，千元档几乎没有对手"],
      cons: ["夏季低海拔使用会太热（夏季建议换 G400）", "拉链偶有轻微卡布，拉动时需顺着防夹条"],
      buyingAdvice: "睡袋温标宁低勿高。春秋季在武功山山脊扎营，G700 是不容易被冻醒的安全底线。",
      buyUrl: "#demo-link"
    },
    {
      id: "thermarest-zlite-sol",
      name: "Z Lite Sol 蛋槽防潮垫",
      brand: "Therm-a-Rest",
      category: "sleep",
      image: "assets/gears/thermarest-zlite-sol.jpg",
      defaultCarry: "base",
      price: 429,
      weightG: 410,
      rating: 4.8,
      membrane: "闭孔交联聚乙烯泡沫 + 铝膜热反射 (R值 2.0)",
      waterproof: "完全防水 · 永不漏气",
      breathability: "—",
      scenarios: ["三季露营", "午休坐垫", "可靠耐造"],
      trails: ["wugongshan"],
      summary: "永远不用担心扎破漏气的经典蛋槽垫，直接外挂在包外随时展开休息。",
      pros: ["410g 且彻底免充气，到营地一甩就能躺", "不怕碎石树枝扎破，坏天气可靠性 100%", "路边休息、垭口午饭时折两折就是绝佳坐垫"],
      cons: ["折叠后体积较大，必须外挂在背包上", "侧睡舒适度不如厚充气垫，冬季雪地需叠加充气垫"],
      buyingAdvice: "新手第一张防潮垫强烈建议从蛋槽垫开始，省心耐造，以后进阶买充气垫时它还能当底层防扎垫。",
      buyUrl: "#demo-link"
    },

    // --- 配件 / 炉具 ---
    {
      id: "blackdiamond-distance-z",
      name: "Trail Ergo Cork 碳铝登山杖 (一对)",
      brand: "Black Diamond 黑钻",
      category: "accessories",
      image: "assets/gears/blackdiamond-distance-z.jpg",
      defaultCarry: "worn",
      price: 890,
      weightG: 512,
      rating: 4.8,
      membrane: "7075 铝合金 + 天然软木握把",
      waterproof: "全天候",
      breathability: "吸汗防滑",
      scenarios: ["所有山地徒步", "陡坡护膝", "重装支撑"],
      trails: ["wugongshan", "yubeng", "hutiaoxia"],
      summary: "软木手柄吸汗不滑手，外锁结构在雨雪天戴手套也能单手调节。",
      pros: ["15 度人体工学倾角，下坡撑杖手腕不累", "FlickLock 金属外锁极其可靠，不会突然缩节", "铝合金抗横向折断能力强于碳纤维，新手更耐造"],
      cons: ["重量比纯碳折叠杖重约 150g", "收纳长度 69cm，需外挂在背包侧面"],
      buyingAdvice: "登山杖一定要成对使用！上坡省力 20%，下坡减少膝盖冲击 30%，优先选外锁而非旋转内锁。",
      buyUrl: "#demo-link"
    },
    {
      id: "nitecore-nu25-ul",
      name: "NU25 UL 400 流明超轻头灯",
      brand: "Nitecore 奈特科尔",
      category: "accessories",
      image: "assets/gears/nitecore-nu25-ul.jpg",
      defaultCarry: "base",
      price: 249,
      weightG: 45,
      rating: 4.9,
      membrane: "双主灯 (聚光+泛光+红光) + USB-C 直充",
      waterproof: "IP66 防暴雨",
      breathability: "双弹力绳轻量化头带",
      scenarios: ["夜爬看日出", "营地照明", "强制安全装备"],
      trails: ["wugongshan", "yubeng", "hutiaoxia"],
      summary: "仅 45g 却有 400 流明与红光护眼模式，走任何线路都必须放包里的安全底线。",
      pros: ["45g 毫无存在感，USB-C 与手机共用充电线", "红光模式在客栈/营地起夜不晃队友眼睛", "带电子锁定防误触，不会在包里偷偷耗光电量"],
      cons: ["满档 400 流明续航较短，夜爬建议用 60-200 流明档", "弹力绳头带调节需要一点上手时间"],
      buyingAdvice: "哪怕只走一日轻徒步，包里也必须常备头灯！天黑迷路或下撤拖堂时，手机手电筒根本撑不住。",
      buyUrl: "#demo-link"
    }
  ],

  trails: [
    {
      id: "wugongshan",
      title: "武功山两日反穿（沈子村 — 金顶 — 龙山村）",
      region: "江西萍乡 · 华东高山草甸",
      difficulty: "进阶 · 累计爬升 1800m",
      distance: "约 24 km / 2 天",
      season: "4–6 月（绿草）/ 9–11 月（金草）",
      weatherAlert: "山脊无遮挡、阵风常达 7 级、午后极易突发雷阵雨",
      topo: {
        biome: "meadow",
        waypoints: [
          {
            name: "沈子村起点",
            u: -0.78,
            v: 0.42,
            altM: 680,
            temp: "18–24°C · 潮湿无风",
            wind: "2 级微风",
            gearAction: "速干短袖 + 轻装起步，冲锋衣与羽绒全部收包；展开双杖热身。",
            focusGears: ["blackdiamond-distance-z", "hoka-anacapa-mid"]
          },
          {
            name: "九龙山 · 绝望坡",
            u: -0.28,
            v: -0.06,
            altM: 1620,
            temp: "10–15°C · 爬升暴汗",
            wind: "5 级山谷横风",
            gearAction: "切忌闷穿硬壳！穿 R1 Air 动态抓绒排汗，撑紧登山杖稳住节奏。",
            focusGears: ["patagonia-r1-air", "blackdiamond-distance-z"]
          },
          {
            name: "金顶山脊主峰",
            u: 0.32,
            v: 0.12,
            altM: 1918,
            temp: "2–8°C · 阵风失温区",
            wind: "7 级山脊大风",
            gearAction: "立刻套上 3L 冲锋衣防风锁温！扎营停下第一时间穿上 800FP 羽绒防失温。",
            focusGears: ["montbell-storm-cruiser", "montbell-plasma-1000", "bigagnes-copper-spur-ul2"]
          },
          {
            name: "吊马桩 / 龙山村下撤",
            u: 0.78,
            v: -0.18,
            altM: 1050,
            temp: "12–18°C · 陡坡碎石",
            wind: "3 级阵风",
            gearAction: "连续下坡护膝全靠 Vibram 湿地止滑鞋 + 双杖；赶夜路提前取出顶包头灯。",
            focusGears: ["hoka-anacapa-mid", "nitecore-nu25-ul"]
          }
        ]
      },
      authorNote: "走过两次武功山，最深的体会是：天气预报在山脊上基本失效。山下大太阳，上到绝望坡可能瞬间起雾下雨降温 10°C。核心原则是【可靠 3L 冲锋衣 + 抓绒行进 + 轻量羽绒营地保命 + 湿地止滑鞋】。",
      variants: [
        {
          id: "camp",
          label: "自背露营版（住山脊帐篷）",
          desc: "完整三季重装露营配置，适合想在发云界/吊马桩看星空日出的玩家。",
          gearIds: [
            "montbell-storm-cruiser",
            "patagonia-r1-air",
            "montbell-plasma-1000",
            "gregory-zulu-55",
            "hoka-anacapa-mid",
            "bigagnes-copper-spur-ul2",
            "blackice-g700",
            "thermarest-zlite-sol",
            "blackdiamond-distance-z",
            "nitecore-nu25-ul"
          ]
        },
        {
          id: "inn",
          label: "轻装客栈版（住客栈/星空房）",
          desc: "不背帐篷睡袋，换 33L 轻装包，基础背负直降 3.5kg+，走绝望坡轻松一倍。",
          gearIds: [
            "montbell-storm-cruiser",
            "patagonia-r1-air",
            "montbell-plasma-1000",
            "osprey-talon-33",
            "hoka-anacapa-mid",
            "blackdiamond-distance-z",
            "nitecore-nu25-ul"
          ]
        }
      ],
      gearIds: [
        "montbell-storm-cruiser",
        "patagonia-r1-air",
        "montbell-plasma-1000",
        "gregory-zulu-55",
        "hoka-anacapa-mid",
        "bigagnes-copper-spur-ul2",
        "blackice-g700",
        "thermarest-zlite-sol",
        "blackdiamond-distance-z",
        "nitecore-nu25-ul"
      ],
      tips: [
        "不要穿棉质卫衣或牛仔裤，绝望坡出一身汗遇山脊大风极易失温。",
        "如果住金顶/吊马桩客栈不背帐篷，切换上方「轻装客栈版」一键导入即可。",
        "发云界到金顶段全线暴晒+大风，冲锋衣防风比防雨用得更频繁，务必带头灯以防赶夜路。"
      ]
    },
    {
      id: "hutiaoxia",
      title: "虎跳峡高路两日轻装（纳西雅阁 — 28 道拐 — Halfway）",
      region: "云南香格里拉 · 峡谷经典线",
      difficulty: "入门友好 · 累计爬升 900m",
      distance: "约 26 km / 2 天",
      season: "10 月 – 次年 5 月（旱季视野绝佳）",
      weatherAlert: "紫外线极强、28 道拐暴晒干热、早晚峡谷风冷",
      topo: {
        biome: "gorge",
        waypoints: [
          {
            name: "纳西雅阁",
            u: -0.76,
            v: 0.16,
            altM: 2150,
            temp: "14–22°C · 干爽晴朗",
            wind: "2 级谷风",
            gearAction: "把大件行李寄存山下，仅背 33L 魔爪轻装包出发，带足 1.5L 补水。",
            focusGears: ["osprey-talon-33", "hoka-anacapa-mid"]
          },
          {
            name: "28 道拐最高垭口",
            u: -0.16,
            v: -0.16,
            altM: 2670,
            temp: "16–24°C · 暴晒干热",
            wind: "4 级峡谷穿堂风",
            gearAction: "全程爬升极易出汗，轻壳收包、双杖辅助爬坡；到垭口吹风立刻披抓绒防着凉。",
            focusGears: ["patagonia-r1-air", "blackdiamond-distance-z"]
          },
          {
            name: "Halfway 爽死你阳台",
            u: 0.34,
            v: -0.06,
            altM: 2380,
            temp: "6–16°C · 昼夜温差大",
            wind: "5 级晚风",
            gearAction: "傍晚看玉龙雪山日照金山降温快，套上透气硬壳挡风；无需背帐篷睡袋。",
            focusGears: ["tnf-summit-futurelight", "osprey-talon-33"]
          },
          {
            name: "中虎跳江边",
            u: 0.76,
            v: 0.42,
            altM: 1850,
            temp: "15–23°C · 陡崖天梯",
            wind: "4 级江风",
            gearAction: "碎石陡下切路段抓紧防滑鞋与外挂登山杖，包内常备头灯防返程延误。",
            focusGears: ["hoka-anacapa-mid", "nitecore-nu25-ul"]
          }
        ]
      },
      authorNote: "非常适合作为人生第一条多日徒步线！沿途客栈成熟，完全不需要背帐篷和炉具。装备思路就是【做减法】：轻量化 30L 包 + 透气防风雨壳 + 抓绒，把负重压到 6kg 以内，才能在 Halfway 爽看玉龙雪山。",
      gearIds: [
        "tnf-summit-futurelight",
        "patagonia-r1-air",
        "osprey-talon-33",
        "hoka-anacapa-mid",
        "blackdiamond-distance-z",
        "nitecore-nu25-ul"
      ],
      tips: [
        "28 道拐非常晒且干燥，带足 1.5L 水+电解质粉，轻壳收包里防午后变天即可。",
        "大件行李可以直接寄存在茶马客栈或中虎跳，轻装上阵体验翻倍。",
        "预算有限的新手，把冲锋衣换成迪卡侬 MH500 或土拨鼠 PreCip 完全够用。"
      ]
    },
    {
      id: "yubeng",
      title: "雨崩村四日深度徒步（冰湖 + 神瀑 + 尼农大峡谷）",
      region: "云南梅里雪山 · 藏区高海拔线",
      difficulty: "中高级 · 最高海拔 3900m",
      distance: "约 48 km / 4 天",
      season: "5–6 月 / 9–11 月（避开7-8月雨季塌方）",
      weatherAlert: "3800m+ 垭口风雪突袭、马道泥泞湿滑、昼夜温差超 15°C",
      topo: {
        biome: "snow",
        waypoints: [
          {
            name: "上雨崩村大本营",
            u: -0.14,
            v: 0.34,
            altM: 3150,
            temp: "4–14°C · 晨霜微寒",
            wind: "3 级山谷风",
            gearAction: "重装包放客栈，每日背 33L 小包轻装往返；清晨出发穿抓绒 + GTX 中帮鞋防马道泥坑。",
            focusGears: ["osprey-talon-33", "hoka-anacapa-mid"]
          },
          {
            name: "笑农大本营垭口",
            u: -0.45,
            v: -0.22,
            altM: 3620,
            temp: "-2–6°C · 强风飘雪",
            wind: "6 级雪山寒风",
            gearAction: "高海拔气候突变区！立刻换上 75D 全天候硬壳抵挡风雪，休息时加套 800FP 羽绒。",
            focusGears: ["kailas-mont-x", "montbell-plasma-1000"]
          },
          {
            name: "梅里冰湖终点",
            u: 0.08,
            v: -0.62,
            altM: 3864,
            temp: "-4–4°C · 冰川冷风",
            wind: "7 级冰川下降风",
            gearAction: "三层穿衣全开（速干 + 抓绒 + 羽绒 + 硬壳），切勿久坐失温，14:00 前务必下撤。",
            focusGears: ["kailas-mont-x", "montbell-plasma-1000", "patagonia-r1-air"]
          },
          {
            name: "尼农大峡谷出村",
            u: 0.64,
            v: 0.28,
            altM: 2200,
            temp: "12–20°C · 临崖长下坡",
            wind: "4 级峡谷风",
            gearAction: "全程 12km 下降护膝全靠双杖与缓震徒步鞋，提前备好顶包头灯防日落入夜。",
            focusGears: ["blackdiamond-distance-z", "hoka-anacapa-mid", "nitecore-nu25-ul"]
          }
        ]
      },
      authorNote: "雨崩不是休闲古镇，冰湖线单日往返 14km 且海拔爬升到 3900m，最后一段笑农垭口风雪说来就来。装备不能省在【冲锋衣耐磨防风】和【鞋子防水防滑】上——踩进 10 厘米马粪泥坑时，你会感谢 GTX 中帮鞋。",
      gearIds: [
        "kailas-mont-x",
        "patagonia-r1-air",
        "montbell-plasma-1000",
        "osprey-talon-33",
        "hoka-anacapa-mid",
        "blackdiamond-distance-z",
        "nitecore-nu25-ul"
      ],
      tips: [
        "住上下雨崩村客栈，每天背 33L 轻装包出发即可，重装包留客栈。",
        "冰湖线笑农大本营风极大，羽绒服必须装包带走，停下来拍照立刻套上。",
        "尼农大峡谷出村段全程下坡且临崖，双杖稳住节奏能保住膝盖，带头灯防返程天黑。"
      ]
    }
  ]
};

/**
 * TrailGear v0.3 — Standardized Catalog Schema Enrichment (FR-01 / FR-02)
 * Adds unified weight basis, structured category specs, data sources,
 * verification timestamps, and clear separation between official specs and editorial evaluation.
 */
(function enrichCatalogToV03() {
  const V03_META = {
    "arc-beta-lt": {
      brandEn: "Arc'teryx",
      brandZh: "始祖鸟",
      modelYear: 2024,
      verifiedAt: "2026-12-25",
      weight: { value: 340, unit: "g", basis: "single", size: "男款，官方未注明称重尺码", includesPackaging: false, sourceType: "official" },
      specs: { membraneTech: "GORE-TEX ePE / C-KNIT", layers: 3, denier: "40D", waterproofMm: null, breathabilityNote: "高（带腋下拉链）", pitZips: true, helmetCompatible: true, harnessPackCompatible: true, hoodAdjust: true },
      sources: [
        { type: "official", scope: "model", name: "Arc’teryx 日本 · 2024 春夏 Beta Lightweight 男款", url: "https://arcteryx.jp/pages/s24beta-epe", checkedAt: "2026-12-25", fields: ["weight", "membraneTech", "denier"], note: "男款单件 340 g。官方对照的 395 g 为旧款 Beta LT，不能混用。" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "参考价为国内专柜/市场估算，非实时售价" }
      ]
    },
    "montbell-storm-cruiser": {
      brandEn: "Montbell",
      brandZh: null,
      modelYear: null,
      verifiedAt: "2026-12-25",
      weight: { value: 254, unit: "g", basis: "single", size: "男款平均值，不限于 M 码", includesPackaging: false, sourceType: "official" },
      specs: { membraneTech: "GORE-TEX 3L C-KNIT", layers: 3, denier: "20D Ballistic", waterproofMm: 20000, waterproofMinimum: true, breathabilityNote: "极高（C-KNIT 针织内衬）", pitZips: false, helmetCompatible: false, harnessPackCompatible: true, hoodAdjust: true },
      sources: [
        { type: "official", scope: "model", name: "Montbell 日本 · Storm Cruiser 男款 #1128615", url: "https://webshop.montbell.jp/goods/disp_fo.php?product_id=1128615", checkedAt: "2026-12-25", fields: ["weight", "membraneTech", "layers", "denier", "waterproofMm"], note: "单件平均 254 g。20,000 mm 是品牌选用面料的最低标准，不是该件衣服的实测值。" },
        { type: "official", scope: "model", name: "Montbell 2021 装备目录 · #1128615", url: "https://webshop.montbell.jp/catalog/pdf/allweather2021.pdf#page=3", checkedAt: "2026-12-25", fields: ["weight"], note: "2021 为目录年份，不代表首次上市年。仅对应旧款 GORE-TEX。" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "价格为日代/国内参考区间" }
      ]
    },
    "patagonia-torrentshell-3l": {
      brandEn: "Patagonia",
      brandZh: "巴塔哥尼亚",
      modelYear: 2025,
      verifiedAt: "2026-12-22",
      weight: { value: 400, unit: "g", basis: "single", size: "M", includesPackaging: false, sourceType: "official" },
      specs: { membraneTech: "H2No 3L", layers: 3, denier: "50D 再生尼龙", waterproofMm: 20000, breathabilityNote: "中高（双向腋下拉链）", pitZips: true, helmetCompatible: false, harnessPackCompatible: true, hoodAdjust: true },
      sources: [
        { type: "official", name: "Patagonia 官方产品页", url: "https://www.patagonia.com", checkedAt: "2026-12-22", fields: ["weight", "membraneTech", "denier"], note: "男款 M 码参考重量" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "kailas-mont-x": {
      brandEn: "KAILAS",
      brandZh: "凯乐石",
      modelYear: 2025,
      verifiedAt: "2026-12-22",
      weight: { value: 475, unit: "g", basis: "single", size: "L", includesPackaging: false, sourceType: "official" },
      specs: { membraneTech: "GORE-TEX 3L", layers: 3, denier: "75D", waterproofMm: 28000, breathabilityNote: "中（腋下拉链）", pitZips: true, helmetCompatible: true, harnessPackCompatible: true, hoodAdjust: true },
      sources: [
        { type: "official", name: "KAILAS 官方产品页", url: "https://www.kailasgear.com", checkedAt: "2026-12-22", fields: ["weight", "membraneTech", "denier"], note: "L 码参考重量" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "marmot-precip-eco": {
      brandEn: "Marmot",
      brandZh: "土拨鼠",
      modelYear: 2024,
      verifiedAt: "2026-12-22",
      weight: { value: 286, unit: "g", basis: "single", size: "M", includesPackaging: false, sourceType: "official" },
      specs: { membraneTech: "NanoPro 2.5L", layers: 2.5, denier: "30D 再生尼龙", waterproofMm: 10000, breathabilityNote: "中（腋下拉链）", pitZips: true, helmetCompatible: false, harnessPackCompatible: true, hoodAdjust: true },
      sources: [
        { type: "official", name: "Marmot 官方规格", url: "https://www.marmot.com", checkedAt: "2026-12-22", fields: ["weight", "membraneTech", "waterproofMm"], note: "M 码参考重量" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "decathlon-mh500": {
      brandEn: "Decathlon",
      brandZh: "迪卡侬",
      modelYear: 2025,
      verifiedAt: null,
      weight: { value: 545, unit: "g", basis: "single", size: "L，货号待核实", includesPackaging: false, sourceType: "unverified" },
      specs: { membraneTech: "Quechua 3L 防水膜", layers: 3, denier: null, waterproofMm: 25000, breathabilityNote: "中（RET=6，带腋下拉链）", pitZips: true, helmetCompatible: false, harnessPackCompatible: true, hoodAdjust: true },
      sources: [
        { type: "official", scope: "related", name: "Decathlon 英国 · MH500 男款 #8612171", url: "https://www.decathlon.co.uk/p/mens-waterproof-mountain-hiking-jacket-mh500-black/301681/c382m8612171", checkedAt: "2026-12-25", fields: ["weight", "waterproofMm", "layers"], note: "该货号为 L 码单件 574 g、20,000 mm、三层。库内 2025 年、545 g 和 25,000 mm 未确认同代，仅作参考。" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "mammut-convey-tour": {
      brandEn: "Mammut",
      brandZh: "猛犸象",
      modelYear: 2025,
      verifiedAt: "2026-12-22",
      weight: { value: 336, unit: "g", basis: "single", size: "M", includesPackaging: false, sourceType: "official" },
      specs: { membraneTech: "GORE-TEX 2.5L Paclite", layers: 2.5, denier: "50D", waterproofMm: 28000, breathabilityNote: "中高（腋下拉链）", pitZips: true, helmetCompatible: false, harnessPackCompatible: true, hoodAdjust: true },
      sources: [
        { type: "official", name: "Mammut 官方产品页", url: "https://www.mammut.com", checkedAt: "2026-12-22", fields: ["weight", "membraneTech", "waterproofMm"], note: "男款 M 码参考重量" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "rab-firewall": {
      brandEn: "Rab",
      brandZh: null,
      modelYear: 2025,
      verifiedAt: "2026-12-22",
      weight: { value: 488, unit: "g", basis: "single", size: "M", includesPackaging: false, sourceType: "official" },
      specs: { membraneTech: "Pertex Shield 3L", layers: 3, denier: "30D 微弹尼龙", waterproofMm: 20000, breathabilityNote: "极高（动态透气 + 腋下拉链）", pitZips: true, helmetCompatible: true, harnessPackCompatible: true, hoodAdjust: true },
      sources: [
        { type: "official", name: "Rab 官方规格", url: "https://rab.equipment", checkedAt: "2026-12-22", fields: ["weight", "membraneTech", "waterproofMm"], note: "M 码参考重量" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "norrona-falketind-gtx": {
      brandEn: "Norrøna",
      brandZh: "老人头",
      modelYear: 2025,
      verifiedAt: "2026-12-22",
      weight: { value: 416, unit: "g", basis: "single", size: "L", includesPackaging: false, sourceType: "official" },
      specs: { membraneTech: "GORE-TEX 3L", layers: 3, denier: "30D 再生尼龙", waterproofMm: 28000, breathabilityNote: "高（超长腋下拉链）", pitZips: true, helmetCompatible: true, harnessPackCompatible: true, hoodAdjust: true },
      sources: [
        { type: "official", name: "Norrøna 官方产品页", url: "https://www.norrona.com", checkedAt: "2026-12-22", fields: ["weight", "membraneTech", "denier"], note: "L 码参考重量" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "tnf-summit-futurelight": {
      brandEn: "The North Face",
      brandZh: "北面巅峰",
      modelYear: 2025,
      verifiedAt: "2026-12-22",
      weight: { value: 224, unit: "g", basis: "single", size: "M", includesPackaging: false, sourceType: "official" },
      specs: { membraneTech: "FUTURELIGHT 3L", layers: 3, denier: "7D×15D", waterproofMm: 20000, breathabilityNote: "极高（纳米纺丝主动透气）", pitZips: false, helmetCompatible: true, harnessPackCompatible: true, hoodAdjust: true },
      sources: [
        { type: "official", name: "The North Face 官方规格", url: "https://www.thenorthface.com", checkedAt: "2026-12-22", fields: ["weight", "membraneTech", "denier"], note: "M 码参考重量" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "patagonia-r1-air": {
      brandEn: "Patagonia",
      brandZh: "巴塔哥尼亚",
      modelYear: 2025,
      verifiedAt: "2026-12-22",
      weight: { value: 366, unit: "g", basis: "single", size: "M", includesPackaging: false, sourceType: "official" },
      specs: { insulationType: "中空锯齿抓绒（100% 再生聚酯）", fillPower: null, windproof: false, activityType: "动态行进保暖" },
      sources: [
        { type: "official", name: "Patagonia 官方产品页", url: "https://www.patagonia.com", checkedAt: "2026-12-22", fields: ["weight", "insulationType"], note: "Full-Zip Hoody M 码参考重量" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "montbell-plasma-1000": {
      brandEn: "Montbell",
      brandZh: null,
      modelYear: 2025,
      verifiedAt: "2026-12-22",
      weight: { value: 188, unit: "g", basis: "single", size: "M", includesPackaging: false, sourceType: "official" },
      specs: { insulationType: "800FP EX 鹅绒", fillPower: 800, faceDenier: "10D Ballistic 尼龙", activityType: "营地静态保暖" },
      sources: [
        { type: "official", name: "Montbell 官方产品页", url: "https://www.montbell.com", checkedAt: "2026-12-22", fields: ["weight", "fillPower", "faceDenier"], note: "M 码参考重量" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "osprey-talon-33": {
      brandEn: "Osprey",
      brandZh: "小鹰",
      modelYear: 2024,
      verifiedAt: "2026-12-22",
      weight: { value: 1100, unit: "g", basis: "single", size: "S/M", includesPackaging: false, sourceType: "official" },
      specs: { capacityL: 33, torsoRange: "43–53 cm", torsoAdjustable: true, recommendedLoadKg: "7–11 kg", suspensionSystem: "AirScape 波浪泡沫背负", emptyWeightG: 1100 },
      sources: [
        { type: "official", name: "Osprey 官方规格页", url: "https://www.osprey.com", checkedAt: "2026-12-22", fields: ["weight", "capacityL", "recommendedLoadKg"], note: "空包参考重量（S/M 尺码）" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "gregory-zulu-55": {
      brandEn: "Gregory",
      brandZh: "格里高利",
      modelYear: 2024,
      verifiedAt: "2026-12-22",
      weight: { value: 1680, unit: "g", basis: "single", size: "M/L", includesPackaging: false, sourceType: "official" },
      specs: { capacityL: 55, torsoRange: "46–56 cm", torsoAdjustable: true, recommendedLoadKg: "12–18 kg", suspensionSystem: "FreeFloat 动态悬浮网背", emptyWeightG: 1680 },
      sources: [
        { type: "official", name: "Gregory 官方规格页", url: "https://www.gregory.com", checkedAt: "2026-12-22", fields: ["weight", "capacityL", "recommendedLoadKg"], note: "空包参考重量（M/L 尺码）" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "hoka-anacapa-mid": {
      brandEn: "HOKA",
      brandZh: null,
      modelYear: 2024,
      verifiedAt: "2026-12-22",
      weight: { value: 860, unit: "g", basis: "pair", size: "EU 42", includesPackaging: false, sourceType: "official" },
      specs: { cuffHeight: "中帮 (Mid)", waterproofTech: "GORE-TEX", outsoleTech: "Vibram Megagrip", weightBasisNote: "一双总重（单只约 430g）", referenceSize: "EU 42" },
      sources: [
        { type: "official", name: "HOKA 官方规格", url: "https://www.hoka.com", checkedAt: "2026-12-22", fields: ["weight", "outsoleTech", "waterproofTech"], note: "按一双重量换算（单只官方约 430g）" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "bigagnes-copper-spur-ul2": {
      brandEn: "Big Agnes",
      brandZh: "毕格尼斯",
      modelYear: 2024,
      verifiedAt: "2026-12-22",
      weight: { value: 1420, unit: "g", basis: "complete", size: "2P", includesPackaging: true, sourceType: "official" },
      specs: { capacityPersons: 2, pitchType: "全自立双杆（DAC Featherlite）", minimumWeightG: 1220, packedWeightG: 1420, flyWaterproofMm: 1200, packedSizeCm: "50 × 15 cm" },
      sources: [
        { type: "official", name: "Big Agnes 官方规格页", url: "https://www.bigagnes.com", checkedAt: "2026-12-22", fields: ["weight", "minimumWeightG", "packedWeightG"], note: "1420g 为完整打包重，最小使用重约 1220g" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "blackice-g700": {
      brandEn: "BlackIce",
      brandZh: "黑冰",
      modelYear: null,
      verifiedAt: null,
      weight: { value: 1080, unit: "g", basis: "single", size: "M", includesPackaging: false, sourceType: "unverified" },
      specs: { fillWeightG: 700, fillPower: 800, comfortTempC: -5, limitTempC: -11, tempStandard: "厂家标称（非 EN/ISO 独立测试，请保守评估）", totalWeightG: 1080, packedVolume: null },
      sources: [
        { type: "unverified", name: "电商旗舰店公开参数（待官网复核）", url: null, checkedAt: null, fields: ["weight", "comfortTempC", "fillWeightG"], note: "不同批次重量与温标略有差异，建议以实物称重为准" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "thermarest-zlite-sol": {
      brandEn: "Therm-a-Rest",
      brandZh: null,
      modelYear: 2024,
      verifiedAt: "2026-12-22",
      weight: { value: 410, unit: "g", basis: "single", size: "Regular", includesPackaging: false, sourceType: "official" },
      specs: { rValue: 2.0, thicknessCm: 2.0, dimensionsCm: "183 × 51 cm", padType: "闭孔泡沫蛋槽垫（铝膜反射）" },
      sources: [
        { type: "official", name: "Therm-a-Rest 官方规格页", url: "https://www.thermarest.com", checkedAt: "2026-12-22", fields: ["weight", "rValue", "dimensionsCm"], note: "Regular 常规尺寸参考重量与 ASTM R 值" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "blackdiamond-distance-z": {
      brandEn: "Black Diamond",
      brandZh: "黑钻",
      modelYear: 2024,
      verifiedAt: "2026-12-22",
      weight: { value: 512, unit: "g", basis: "pair", size: "100–140cm", includesPackaging: false, sourceType: "official" },
      specs: { material: "7075 铝合金 + 天然软木握把", lockType: "FlickLock 金属外锁", packedLengthCm: 69, weightBasisNote: "一对总重（单支约 256g）" },
      sources: [
        { type: "official", name: "Black Diamond 官方产品页", url: "https://www.blackdiamondequipment.com", checkedAt: "2026-12-22", fields: ["weight", "material", "packedLengthCm"], note: "重量为一对（两支）总重" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    },
    "nitecore-nu25-ul": {
      brandEn: "Nitecore",
      brandZh: "奈特科尔",
      modelYear: 2024,
      verifiedAt: "2026-12-22",
      weight: { value: 45, unit: "g", basis: "single", size: null, includesPackaging: false, sourceType: "official" },
      specs: { maxLumens: 400, waterproofRating: "IP66", batteryType: "内置 650mAh 锂电（USB-C）", lightModes: "聚光 + 泛光 + 红光 + 电子锁定" },
      sources: [
        { type: "official", name: "Nitecore 官方规格", url: "https://flashlight.nitecore.com", checkedAt: "2026-12-22", fields: ["weight", "maxLumens", "waterproofRating"], note: "含超轻头带实称参考重" },
        { type: "editorial", name: "山径装备志编辑整理", url: null, checkedAt: "2026-12-22", fields: ["referencePrice", "evaluation"], note: "编辑综合选购意见" }
      ]
    }
  };

  window.OUTDOOR_DATA.schemaVersion = "0.3";
  window.OUTDOOR_DATA.gears = window.OUTDOOR_DATA.gears.map((g) => {
    const meta = V03_META[g.id] || {};
    const merged = {
      ...g,
      ...meta,
      referencePrice: g.price,
      currency: "CNY",
      tags: Array.isArray(g.tags) ? g.tags : [...(g.scenarios || [])],
      description: g.summary,
      evaluation: {
        sourceType: "editorial",
        summary: g.summary,
        pros: g.pros || [],
        cons: g.cons || [],
        buyingAdvice: g.buyingAdvice || ""
      },
      testLogs: Array.isArray(g.testLogs) ? g.testLogs : []
    };
    return typeof window.TGValidation?.normalizeCatalogGear === "function"
      ? window.TGValidation.normalizeCatalogGear(merged)
      : merged;
  });
})();
