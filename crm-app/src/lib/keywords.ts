export interface KeywordConfig {
  /** A 组：核心硬件/感知设备词（命中即高相关，且豁免纯服务噪音排除） */
  groupA_hardware: string[];
  /** B 组：软硬一体/系统集成建设词（含软件平台+硬件集成项目） */
  groupB_projects: string[];
  /** C 组：目标行业场景词（禁止单独放行，必须叠加硬件/集成词或设备采购意图才生效） */
  groupC_scenarios: string[];
  /** D 组：客户反查专用扩展词（查特定公司历史时覆盖其智能化/弱电/医疗集成能力） */
  groupD_reverseLookup: string[];
  /** 负向噪音排除词（纯人力服务/托管运营/后勤行政/土建维修） */
  negativeNoise: string[];
  /** 重点关注区域（用于匹配加分与早报优先排序） */
  priorityRegions: string[];
  /** 同业竞品关键词（命中后自动归入「竞品雷达」，绝不混入潜在客户） */
  competitorNames: string[];
}

/**
 * 当标讯仅命中 C 组场景词（如养老院/护理院/社区卫生）时，
 * 必须同时命中下列「硬件采购或系统集成意图词」才算有效商机，彻底挡掉纯运营/护工/托管类标讯。
 */
export const HARDWARE_OR_INTEGRATION_SIGNALS: string[] = [
  "设备采购",
  "设备更新",
  "硬件",
  "传感器",
  "监测设备",
  "检测设备",
  "检测仪",
  "监测仪",
  "一体机",
  "终端",
  "护理床",
  "智能床",
  "报警器",
  "呼叫器",
  "系统集成",
  "信息化",
  "智能化",
  "弱电",
  "物联网",
  "软件平台",
  "管理平台",
  "监护系统",
  "监测系统",
  "医疗设备",
  "康复设备",
  "适老化设备",
  "电子设备",
];

/**
 * 基于工作区安樵全线产品（WEB/src/data/products/*：ZQ-SH100/BH100/D100/GJ100/ZH100/KFC100/A100/50/W100 + 安守护云平台）
 * 及「硬件为主 + 含软件在内的系统集成」定位提炼的精准词表。
 */
export const DEFAULT_KEYWORD_CONFIG: KeywordConfig = {
  groupA_hardware: [
    "毫米波雷达",
    "毫米波",
    "跌倒监测",
    "跌倒报警",
    "防跌倒",
    "睡眠监测",
    "离床监测",
    "离床告警",
    "离床报警",
    "生命体征监测",
    "体征监测",
    "无感监测",
    "非接触监测",
    "微动传感",
    "智能床垫",
    "床下监测",
    "人体轨迹",
    "滞留告警",
    "健康监测仪",
    "健康守护仪",
    "健康筛查一体机",
    "健康一体机",
    "体检一体机",
    "快速通道一体机",
    "健康小屋",
    "智能护理床",
    "康复智能床",
    "电动护理床",
    "照护采集",
    "照护终端",
    "护理站终端",
    "紧急呼叫",
    "护理呼叫",
    "白细胞检测",
    "监测报警器",
    "智能看护设备",
    "安全监护设备",
    "医疗监测设备",
  ],
  groupB_projects: [
    "智慧养老",
    "家庭养老床位",
    "适老化改造",
    "适老化设备",
    "养老信息化",
    "养老智能化",
    "智慧康养",
    "智慧护理",
    "智慧病房",
    "智慧医养",
    "健康监测系统",
    "安全监护系统",
    "智能看护系统",
    "物联网监测",
    "健康管理平台",
    "智慧健康平台",
    "照护信息系统",
    "养老服务平台",
    "养老监管平台",
    "长护险信息系统",
    "儿少健康监测",
    "健康筛查系统",
    "慢病监测系统",
    "紧急呼叫系统",
  ],
  groupC_scenarios: [
    "养老机构",
    "护理院",
    "敬老院",
    "社会福利院",
    "福利院",
    "康养中心",
    "康复中心",
    "医养结合",
    "社区卫生服务中心",
    "乡镇卫生院",
    "基层卫生",
    "长护险",
    "认知症照护",
    "社区养老服务中心",
  ],
  groupD_reverseLookup: [
    "系统集成",
    "弱电智能化",
    "智能化工程",
    "物联网设备",
    "医疗设备采购",
    "健康管理",
    "康复设备",
    "信息化建设",
    "智慧医疗",
  ],
  negativeNoise: [
    // 纯人力服务 / 托管运营 / 政府购买服务（与硬件及系统集成无关）
    "政府购买服务",
    "社会化托管",
    "运营服务",
    "委托运营",
    "托管运营",
    "公建民营",
    "爱心卡",
    "助餐",
    "老年食堂",
    "送餐服务",
    "上门服务",
    "家政服务",
    "理发",
    "陪伴服务",
    "监管评估",
    "第三方评估",
    "绩效评价",
    "审计服务",
    "法律顾问",
    "资产评估",
    "保险经纪",
    "养老保险基金",
    "培训服务",
    "体检服务",
    // 纯后勤 / 行政 / 土建维修
    "食堂食材",
    "食材配送",
    "物业保洁",
    "物业服务",
    "保洁服务",
    "保安服务",
    "绿化养护",
    "垃圾清运",
    "消防维保",
    "消防安全核查",
    "电梯维保",
    "被服洗涤",
    "工程监理",
    "造价咨询",
    "地基基础",
    "外墙粉刷",
    "维修改造",
    "零星维修",
    "房屋修缮",
    "装饰装修工程",
  ],
  priorityRegions: [
    "苏州",
    "江苏",
    "上海",
    "浙江",
    "广东",
    "北京",
    "山东",
    "四川",
    "重庆",
    "安徽",
  ],
  competitorNames: [
    "清雷科技",
    "北京清雷",
    "清雷",
    "迈动互联",
    "麦乐克",
    "精华隆",
    "云里物里",
    "移族",
    "矽典微",
  ],
};

export function isKnownCompetitorName(
  orgName: string | null | undefined,
  config: KeywordConfig = DEFAULT_KEYWORD_CONFIG,
): boolean {
  if (!orgName) return false;
  const clean = orgName.replace(/\s+/g, "");
  return (config.competitorNames ?? []).some(
    (kw) => kw.length >= 2 && clean.includes(kw),
  );
}

export interface MatchEvaluation {
  matchedKeywords: string[];
  score: number;
  stars: number; // 1..5
  isNoise: boolean;
  hitGroupA: boolean;
}

/**
 * 精准硬件 + 系统集成匹配引擎：
 * 1. 标题命中纯服务/托管/后勤噪音词，且未命中 A 组核心硬件词 -> 直接判为噪音；
 * 2. 强制门槛：仅命中 C 组泛场景词（如养老机构/护理院）而没有任何 A/B 组词或硬件/集成信号词 -> 判为噪音；
 * 3. A 组核心硬件词权重最高，B 组软硬一体/系统集成词次之，C 组+硬件信号为补充。
 */
export function evaluateTenderMatch(
  input: {
    title: string;
    content?: string | null;
    attachmentText?: string | null;
    region?: string | null;
    amountWan?: number | null;
  },
  config: KeywordConfig = DEFAULT_KEYWORD_CONFIG,
): MatchEvaluation {
  const title = input.title || "";
  const corpus = `${title}\n${input.content ?? ""}\n${(input.attachmentText ?? "").slice(0, 12000)}`;

  const hitA = config.groupA_hardware.filter((kw) => corpus.includes(kw));
  const hitB = config.groupB_projects.filter((kw) => corpus.includes(kw));
  const hitC = config.groupC_scenarios.filter((kw) => corpus.includes(kw));
  const hitTitleA = config.groupA_hardware.filter((kw) => title.includes(kw));
  const hitTitleB = config.groupB_projects.filter((kw) => title.includes(kw));
  const hitSignals = HARDWARE_OR_INTEGRATION_SIGNALS.filter((kw) =>
    corpus.includes(kw),
  );
  const hitTitleSignals = HARDWARE_OR_INTEGRATION_SIGNALS.filter((kw) =>
    title.includes(kw),
  );

  const hitNoiseInTitle = config.negativeNoise.some((kw) => title.includes(kw));

  // 硬门槛 1：标题明确是纯运营/政府购买服务/托管/维修/后勤，且正文无 A 组核心硬件词 -> 噪音
  const isPureServiceOrLogistics = hitNoiseInTitle && hitA.length === 0;

  // 硬门槛 2：既没命中 A 组硬件词，也没命中 B 组软硬集成词，也没同时命中「C 组场景 + 硬件/集成信号」-> 噪音
  const hasHardwareOrIntegrationIntent =
    hitA.length > 0 ||
    hitB.length > 0 ||
    (hitC.length > 0 && hitSignals.length > 0) ||
    hitTitleSignals.length > 0;

  // 若 B 组仅靠“智慧养老/适老化改造”在正文顺带提及，但标题完全是纯服务/运营，前面已拦截；
  // 额外检查：如果只命中 B 组 1 个词且标题既无 A/B 词也无硬件/集成信号词且有“服务/托管/运营”字样，压低为噪音
  const titleIsServiceOnly =
    /服务项目|购买服务|运营|托管|照料服务|助餐|评估/.test(title) &&
    hitTitleA.length === 0 &&
    hitTitleB.length === 0 &&
    hitTitleSignals.length === 0 &&
    hitA.length === 0;

  const isNoise =
    isPureServiceOrLogistics || !hasHardwareOrIntegrationIntent || titleIsServiceOnly;

  let score = 0;
  score += Math.min(hitA.length * 30, 60);
  score += Math.min(hitTitleA.length * 22, 32);
  score += Math.min(hitB.length * 20, 40);
  score += Math.min(hitTitleB.length * 14, 24);
  if (hitC.length > 0 && (hitA.length > 0 || hitB.length > 0 || hitSignals.length > 0)) {
    score += Math.min(hitC.length * 5, 12);
    score += Math.min(hitSignals.length * 6, 15);
  }

  if (typeof input.amountWan === "number") {
    if (input.amountWan >= 100) score += 10;
    else if (input.amountWan >= 20) score += 5;
  }
  const regionStr = `${input.region ?? ""} ${title}`;
  if (config.priorityRegions.slice(0, 4).some((r) => regionStr.includes(r))) {
    score += 8;
  } else if (config.priorityRegions.some((r) => regionStr.includes(r))) {
    score += 4;
  }

  if (isNoise) score = 0;
  score = Math.min(100, Math.max(0, score));

  let stars = 1;
  if (score >= 70) stars = 5;
  else if (score >= 50) stars = 4;
  else if (score >= 30) stars = 3;
  else if (score >= 16) stars = 2;

  // 展示给销售的命中词标签：优先展示硬件词与集成词，不再展示无意义的泛词
  const matchedKeywords = Array.from(
    new Set([...hitA, ...hitB, ...hitTitleSignals, ...hitC.slice(0, 2)]),
  ).slice(0, 10);

  return {
    matchedKeywords,
    score,
    stars,
    isNoise,
    hitGroupA: hitA.length > 0,
  };
}

/**
 * 官方政务接口检索词：
 * 彻底移除「养老」「居家养老」「照护」等泛词，只用高精度硬件词 + 软硬系统集成词去拉取高信噪比标讯。
 */
export function buildOfficialQueryTerms(
  config: KeywordConfig = DEFAULT_KEYWORD_CONFIG,
): string[] {
  const highPrecisionTerms = [
    "智慧养老",
    "家庭养老床位",
    "适老化改造",
    "毫米波",
    "跌倒监测",
    "睡眠监测",
    "健康监测",
    "健康一体机",
    "健康小屋",
    "智能护理床",
    "智慧康养",
    "智慧护理",
    "养老信息化",
    "紧急呼叫",
    "体征监测",
    ...config.groupA_hardware.slice(0, 6),
    ...config.groupB_projects.slice(0, 6),
  ];
  return Array.from(new Set(highPrecisionTerms)).slice(0, 18);
}
