import {
  coerceStr,
  coerceStrArray,
  getAIClient,
  getAIModel,
  parseJsonSafe,
} from "./client";

/**
 * 标讯简报卡结构：让销售 5 秒判断是否需要点开原始招标/中标公告
 */
export interface TenderAIBrief {
  oneLineConclusion: string;
  matchedProducts: string[]; // 对应安樵产品/场景，如：ZQ-SH100 睡眠守护、ZQ-D100 跌倒监测、健康筛查一体机
  worthOpening: "必看" | "建议看" | "参考";
  buyerAngle: string | null; // 面向甲方（采购方）的切入建议
  integratorAngle: string | null; // 面向乙方（中标集成商/渠道）的切入建议
  keyHighlights: string[]; // 2~4 条关键需求/设备清单要点
  extractedContacts: Array<{
    role: "PURCHASER" | "WINNER" | "OTHER";
    name: string | null;
    phone: string;
  }>;
  extractedPurchaser: string | null;
  extractedWinner: string | null;
  extractedAmount: string | null;
  generatedBy: "AI" | "RULE_FALLBACK";
}

/**
 * 客户画像简报结构：潜在客户→合作切入点；现有客户→二次挖掘潜力
 */
export interface CustomerAIBrief {
  headline: string;
  businessProfile: string; // 客户主营方向与招中标规律
  cooperationOrMiningAngle: string; // 潜在客户给合作切入点；现有客户给二次挖掘/交叉销售潜力
  recentDynamics: string; // 近期标讯动态总结
  recommendedProducts: string[];
  priority: "高" | "中" | "低";
  nextAction: string;
  generatedBy: "AI" | "RULE_FALLBACK";
}

const ANQIAO_CONTEXT = `中科安樵（苏州）科技有限公司专注 B 端健康监测硬件销售（不卖 C 端），核心硬件矩阵：
- 60GHz 毫米波床位/睡眠监测（ZQ-SH100 AI健康守护仪、ZQ-BH100 床下监测、ZQ-KFC100 康复智能床，零摄像头零麦克风保护隐私）
- 毫米波跌倒告警与轨迹监测（ZQ-D100 跌倒监测仪用于卫生间/淋浴间防跌倒、ZQ-GJ100 人体轨迹仪、ZQ-ZH100 照护采集仪）
- 基层医疗与大健康筛查设备（ZQ-A100/ZQ-50 健康筛查一体机、ZQ-W100 白细胞检测仪）
核心两类目标客户：① 终端采购方/甲方（养老机构、民政/社区养老、医院与基层卫生机构、康复/康养中心）；② 中标集成商/潜在渠道乙方（承接智慧养老、适老化改造、家庭养老床位、弱电智能化项目的总包商）。`;

/**
 * 规则兜底生成标讯简报（确保在 AI 不可用或超时时，销售依然有干净可读的简报卡）
 */
export function buildRuleTenderBrief(input: {
  title: string;
  noticeType: string;
  purchaser?: string | null;
  winner?: string | null;
  amount?: string | null;
  region?: string | null;
  matchedKeywords: string[];
  matchStars: number;
  content?: string | null;
  attachmentText?: string | null;
}): TenderAIBrief {
  const text = `${input.title} ${input.content ?? ""} ${(input.attachmentText ?? "").slice(0, 6000)}`;
  const products: string[] = [];
  if (/跌倒|卫生间|防跌/.test(text)) products.push("ZQ-D100 跌倒监测仪");
  if (/睡眠|离床|床位|毫米波|智能床/.test(text)) products.push("ZQ-SH100 AI健康守护仪");
  if (/筛查|一体机|健康小屋|基层卫生|卫生院|白细胞/.test(text)) {
    products.push("ZQ-A100/ZQ-50 健康筛查一体机");
  }
  if (products.length === 0 && input.matchedKeywords.length > 0) {
    products.push("智慧康养监测硬件套件");
  }

  const typeLabel =
    input.noticeType === "AWARD"
      ? "中标公告"
      : input.noticeType === "BIDDING"
        ? "招标采购"
        : input.noticeType === "INTENT"
          ? "采购意向"
          : input.noticeType === "CONTRACT"
            ? "采购合同"
            : "标讯公告";

  const amountPart = input.amount ? `，金额约 ${input.amount}` : "";
  const kwPart =
    input.matchedKeywords.length > 0
      ? `涉及「${input.matchedKeywords.slice(0, 3).join("、")}」`
      : "涉及养老/健康相关采购";

  const oneLineConclusion = `${input.region ? `[${input.region}] ` : ""}${typeLabel}，${kwPart}${amountPart}。`;

  const phones = Array.from(
    new Set(
      (text.match(/(?:1[3-9]\d{9}|0\d{2,3}-\d{7,8})/g) ?? []).slice(0, 4),
    ),
  );

  return {
    oneLineConclusion,
    matchedProducts: products,
    worthOpening:
      input.matchStars >= 4 ? "必看" : input.matchStars >= 3 ? "建议看" : "参考",
    buyerAngle: input.purchaser
      ? `甲方「${input.purchaser}」有明确场景需求，可切入无感毫米波监测与隐私守护方案。`
      : null,
    integratorAngle: input.winner
      ? `乙方「${input.winner}」刚拿下项目，可对接硬件配套供货或发展为区域渠道合伙人。`
      : input.noticeType === "BIDDING" || input.noticeType === "INTENT"
        ? "项目处于招采早期，可联合本地集成商提前介入控标/硬件选型。"
        : null,
    keyHighlights: input.matchedKeywords.slice(0, 4).map((k) => `命中关键需求：${k}`),
    extractedContacts: phones.map((p) => ({
      role: "OTHER" as const,
      name: null,
      phone: p,
    })),
    extractedPurchaser: input.purchaser ?? null,
    extractedWinner: input.winner ?? null,
    extractedAmount: input.amount ?? null,
    generatedBy: "RULE_FALLBACK",
  };
}

/**
 * 使用 LLM 生成面向销售决策的「标讯简报卡」
 */
export async function generateTenderBrief(input: {
  title: string;
  noticeType: string;
  purchaser?: string | null;
  winner?: string | null;
  amount?: string | null;
  region?: string | null;
  matchedKeywords: string[];
  matchStars: number;
  content?: string | null;
  attachmentText?: string | null;
}): Promise<TenderAIBrief> {
  const fallback = buildRuleTenderBrief(input);
  const client = getAIClient();
  if (!client) return fallback;

  const corpus = [
    `标题：${input.title}`,
    `类型：${input.noticeType}`,
    input.region ? `地区：${input.region}` : "",
    input.purchaser ? `已知甲方：${input.purchaser}` : "",
    input.winner ? `已知乙方：${input.winner}` : "",
    input.amount ? `已知金额：${input.amount}` : "",
    `正文：${(input.content ?? "").slice(0, 4000)}`,
    input.attachmentText
      ? `附件摘录：${input.attachmentText.slice(0, 3500)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await client.chat.completions.create({
      model: getAIModel(),
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `你是中科安樵资深商机分析师，帮销售写「5 秒扫读简报卡」，帮助销售判断值不值得打开原始公告。
${ANQIAO_CONTEXT}
严格返回 JSON（禁止编造原文没有的电话/金额/公司名）：
{
  "oneLineConclusion": "一句话结论（45字内，点明谁在买/中标什么、涉及什么硬件场景及金额）",
  "matchedProducts": ["匹配的安樵产品或场景，最多3项"],
  "worthOpening": "必看|建议看|参考",
  "buyerAngle": "面向甲方的切入建议（35字内，不适用填null）",
  "integratorAngle": "面向乙方中标商/集成商的配套或渠道合作建议（35字内，不适用填null）",
  "keyHighlights": ["从正文或附件提炼的2~4条设备/数量/交付关键信息"],
  "extractedPurchaser": "采购方全称或null",
  "extractedWinner": "中标供应商全称（多家用顿号分隔）或null",
  "extractedAmount": "带单位金额如'128.5万元'或null",
  "extractedContacts": [{"role":"PURCHASER|WINNER|OTHER","name":"姓名或null","phone":"电话"}]
}`,
        },
        { role: "user", content: corpus },
      ],
    });

    const parsed = parseJsonSafe(res.choices[0]?.message?.content);
    if (!parsed) return fallback;

    const worthRaw = coerceStr(parsed.worthOpening, 10);
    const worthOpening: TenderAIBrief["worthOpening"] =
      worthRaw === "必看" || worthRaw === "建议看" || worthRaw === "参考"
        ? worthRaw
        : fallback.worthOpening;

    const rawContacts = Array.isArray(parsed.extractedContacts)
      ? parsed.extractedContacts
      : [];
    const extractedContacts = rawContacts
      .map((c) => {
        if (!c || typeof c !== "object") return null;
        const rec = c as Record<string, unknown>;
        const phone = coerceStr(rec.phone, 40);
        if (!phone || !/\d{7,}/.test(phone)) return null;
        const roleRaw = String(rec.role || "OTHER").toUpperCase();
        const role: "PURCHASER" | "WINNER" | "OTHER" =
          roleRaw === "PURCHASER" || roleRaw === "WINNER" ? roleRaw : "OTHER";
        return {
          role,
          name: coerceStr(rec.name, 40),
          phone,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 6);

    return {
      oneLineConclusion:
        coerceStr(parsed.oneLineConclusion, 120) || fallback.oneLineConclusion,
      matchedProducts:
        coerceStrArray(parsed.matchedProducts, 4, 40).length > 0
          ? coerceStrArray(parsed.matchedProducts, 4, 40)
          : fallback.matchedProducts,
      worthOpening,
      buyerAngle: coerceStr(parsed.buyerAngle, 120) ?? fallback.buyerAngle,
      integratorAngle:
        coerceStr(parsed.integratorAngle, 120) ?? fallback.integratorAngle,
      keyHighlights:
        coerceStrArray(parsed.keyHighlights, 4, 100).length > 0
          ? coerceStrArray(parsed.keyHighlights, 4, 100)
          : fallback.keyHighlights,
      extractedPurchaser:
        coerceStr(parsed.extractedPurchaser, 180) ?? fallback.extractedPurchaser,
      extractedWinner:
        coerceStr(parsed.extractedWinner, 180) ?? fallback.extractedWinner,
      extractedAmount:
        coerceStr(parsed.extractedAmount, 80) ?? fallback.extractedAmount,
      extractedContacts:
        extractedContacts.length > 0
          ? extractedContacts
          : fallback.extractedContacts,
      generatedBy: "AI",
    };
  } catch (e) {
    console.warn(`[ai/briefing] 标讯简报生成降级: ${(e as Error).message}`);
    return fallback;
  }
}

/**
 * 为录入/发现的客户生成「客户画像简报」：
 * - 潜在客户：分析合作切入点
 * - 现有客户：分析二次挖掘/扩建/交叉销售潜力
 */
export async function generateCustomerBrief(input: {
  name: string;
  role: string; // BUYER | INTEGRATOR | BOTH
  stage: string; // DISCOVERED | POTENTIAL | EXISTING | IGNORED
  region?: string | null;
  notes?: string | null;
  tenders: Array<{
    title: string;
    noticeType: string;
    relationRole: string;
    publishDate?: string | null;
    amount?: string | null;
    region?: string | null;
    matchedKeywords: string[];
  }>;
}): Promise<CustomerAIBrief> {
  const isCompetitor =
    input.role === "COMPETITOR" || input.stage === "COMPETITOR";
  const isExisting = !isCompetitor && input.stage === "EXISTING";
  const roleLabel = isCompetitor
    ? "同业竞品 / 友商硬件厂家"
    : input.role === "BUYER"
      ? "终端采购方（甲方）"
      : input.role === "BOTH"
        ? "采购兼集成单位"
        : "中标集成商/潜在渠道（乙方）";

  const fallback: CustomerAIBrief = {
    headline: isCompetitor
      ? `竞品「${input.name}」共监测到 ${input.tenders.length} 条招中标动态（请重点反挖其采购甲方）`
      : `${input.name}（${roleLabel}）共关联 ${input.tenders.length} 条招中标记录`,
    businessProfile:
      input.tenders.length > 0
        ? `${isCompetitor ? "该竞品近期活跃区域" : "近阶段参与项目集中在"}「${Array.from(new Set(input.tenders.map((t) => t.region).filter(Boolean))).slice(0, 3).join("、") || input.region || "区域待确认"}」，高频关键词：${Array.from(new Set(input.tenders.flatMap((t) => t.matchedKeywords))).slice(0, 5).join("、") || "康养/健康监测"}。`
        : "暂未在本地标讯库命中历史招中标记录，后台反查任务已排期补全。",
    cooperationOrMiningAngle: isCompetitor
      ? "属于直接硬件竞品，不可作为潜在客户推销！建议：① 顺藤摸瓜重点跟进其近期中标项目背后的「采购甲方」（已验证有毫米波采购预算与意愿）；② 排查其周边区域同类型养老院/集成商，突出安樵完整产品矩阵与本地交付响应优势进行差异化竞争。"
      : isExisting
        ? "现有客户建议核对其新近项目与未覆盖场景（如从床位睡眠扩展至卫生间跌倒监测或基层健康筛查一体机），挖掘二次复购。"
        : input.role === "BUYER"
          ? "甲方有真实采购预算与场景需求，建议围绕隐私零摄像头 60GHz 毫米波优势切入示范床位/楼层方案。"
          : "乙方已承接相关政企项目，建议对接项目负责人提供安樵毫米波硬件配套供货或洽谈区域代理。",
    recentDynamics:
      input.tenders[0]
        ? `最新动态（${input.tenders[0].publishDate || "近期"}）：${input.tenders[0].title}`
        : "近期暂无新标讯异动。",
    recommendedProducts: isCompetitor
      ? ["ZQ-SH100 对比替代方案", "ZQ-D100 跌倒监测组合", "完整产品矩阵差异化"]
      : ["ZQ-SH100 AI健康守护仪", "ZQ-D100 跌倒监测仪"],
    priority:
      input.tenders.length >= 3 ? "高" : input.tenders.length >= 1 ? "中" : "低",
    nextAction: isCompetitor
      ? "打开下方该竞品最近中标的公告，提取「采购甲方」加入甲方客户库并研判二期/扩建替代机会。"
      : input.tenders.length > 0
        ? "查阅最新一条关联标讯原文与联系人，准备针对性硬件配套沟通。"
        : "等待后台反查补全，或补充该客户常用简称/核心项目备注。",
    generatedBy: "RULE_FALLBACK",
  };

  const client = getAIClient();
  if (!client || input.tenders.length === 0) return fallback;

  const tenderLines = input.tenders
    .slice(0, 15)
    .map(
      (t, idx) =>
        `${idx + 1}. [${t.publishDate || "未知日期"}][${t.relationRole}][${t.amount || "金额未披露"}] ${t.title}（区域:${t.region || "-"}，词:${t.matchedKeywords.slice(0, 4).join("/")}）`,
    )
    .join("\n");

  try {
    const res = await client.chat.completions.create({
      model: getAIModel(),
      temperature: 0.15,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `你是中科安樵销售总监助理，基于该单位的招中标历史生成「${isCompetitor ? "竞品态势简报" : "客户画像简报"}」。
${ANQIAO_CONTEXT}
注意严格区分对象类型：
- 若对象为【同业竞品(COMPETITOR)】：绝对不要建议向其推销合作！重点分析该竞品的主力拿单区域、价格区间、暴露出的已验证付费甲方名单，以及安樵的反挖甲方/差异化替代竞争策略；
- 若对象为【现有客户(EXISTING)】：重点挖掘二次采购、新院区/新中标项目延伸、交叉销售其他型号设备的潜力；
- 若对象为【潜在客户/新发现】：重点分析其业务规律与最佳合作切入点（甲方推场景方案，乙方推硬件配套/渠道代理）。
严格返回 JSON：
{
  "headline": "一句话判断（40字内）",
  "businessProfile": "主营方向、采购/中标规律与活跃区域（80字内）",
  "cooperationOrMiningAngle": "${isCompetitor ? "竞品竞争态势与反挖甲方/差异化应对策略（100字内）" : "核心合作切入点或现有客户二次挖掘潜力分析（100字内）"}",
  "recentDynamics": "近期标讯异动或项目节奏提示（70字内）",
  "recommendedProducts": ["推荐切入或对标的安樵产品，最多3项"],
  "priority": "高|中|低",
  "nextAction": "销售下一步最具体的一条动作建议（50字内）"
}`,
        },
        {
          role: "user",
          content: `客户名称：${input.name}\n角色：${roleLabel}\n当前阶段：${input.stage}\n区域：${input.region || "未知"}\n销售备注：${input.notes || "无"}\n\n历史关联标讯（共 ${input.tenders.length} 条，展示前 15 条）：\n${tenderLines}`,
        },
      ],
    });

    const parsed = parseJsonSafe(res.choices[0]?.message?.content);
    if (!parsed) return fallback;

    const prioRaw = coerceStr(parsed.priority, 6);
    const priority: CustomerAIBrief["priority"] =
      prioRaw === "高" || prioRaw === "中" || prioRaw === "低"
        ? prioRaw
        : fallback.priority;

    return {
      headline: coerceStr(parsed.headline, 100) || fallback.headline,
      businessProfile:
        coerceStr(parsed.businessProfile, 220) || fallback.businessProfile,
      cooperationOrMiningAngle:
        coerceStr(parsed.cooperationOrMiningAngle, 260) ||
        fallback.cooperationOrMiningAngle,
      recentDynamics:
        coerceStr(parsed.recentDynamics, 180) || fallback.recentDynamics,
      recommendedProducts:
        coerceStrArray(parsed.recommendedProducts, 4, 40).length > 0
          ? coerceStrArray(parsed.recommendedProducts, 4, 40)
          : fallback.recommendedProducts,
      priority,
      nextAction: coerceStr(parsed.nextAction, 120) || fallback.nextAction,
      generatedBy: "AI",
    };
  } catch (e) {
    console.warn(`[ai/briefing] 客户画像生成降级: ${(e as Error).message}`);
    return fallback;
  }
}
