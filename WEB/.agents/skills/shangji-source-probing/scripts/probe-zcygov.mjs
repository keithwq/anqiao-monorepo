#!/usr/bin/env node
/**
 * 政采云（ZCYGov）官方政务采购源头站协议探测工具
 * 用法：node probe-zcygov.mjs https://www.ccgp-guangxi.gov.cn https://www.zfcg.sh.gov.cn
 */

const CATEGORY_CANDIDATES = [
  { code: "ZcyAnnouncement3001", label: "采购公告" },
  { code: "ZcyAnnouncement3004", label: "中标成交" },
  { code: "ZcyAnnouncement3010", label: "采购合同" },
  { code: "ZcyAnnouncement3011", label: "竞争性磋商" },
  { code: "ZcyAnnouncement3002", label: "竞争性谈判" },
  { code: "ZcyAnnouncement10016", label: "采购意向" },
];

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error("用法: node probe-zcygov.mjs <origin1> [origin2 ...]");
  process.exit(1);
}

const keyword = process.env.PROBE_KEYWORD || "养老";

async function probeHost(rawHost) {
  const origin = rawHost.startsWith("http")
    ? rawHost.replace(/\/+$/, "")
    : `https://${rawHost.replace(/\/+$/, "")}`;

  console.log(`\n=== 探测源头站: ${origin} (关键词: ${keyword}) ===`);
  let matched = 0;

  for (const cat of CATEGORY_CANDIDATES) {
    try {
      const res = await fetch(`${origin}/portal/category`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": UA,
        },
        body: JSON.stringify({
          pageNo: 1,
          pageSize: 3,
          categoryCode: cat.code,
          keyword,
          _t: Date.now(),
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const json = await res.json();
      const rows = json?.result?.data?.data;
      const total = json?.result?.data?.total ?? 0;
      if (Array.isArray(rows) && rows.length > 0 && rows[0]?.articleId) {
        matched++;
        const sample = rows[0];
        let attCount = 0;
        try {
          const dRes = await fetch(
            `${origin}/portal/detail?articleId=${encodeURIComponent(sample.articleId)}`,
            { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) },
          );
          const dJson = await dRes.json();
          const voList = dJson?.result?.data?.attachmentVO?.attachments;
          const html = String(dJson?.result?.data?.content || "");
          const pdfLinks = (html.match(/\.pdf|\.docx|\.xlsx/gi) || []).length;
          attCount = (Array.isArray(voList) ? voList.length : 0) + pdfLinks;
        } catch {
          // 忽略详情抽查失败
        }
        console.log(
          `  [OK] ${cat.label} (${cat.code}) | total=${total} | 附件信号=${attCount} | 例: ${String(sample.title || "").slice(0, 36)}`,
        );
        console.log(
          `       配置串: zcygov:${origin}|${cat.code}|养老,长护险,照护,跌倒,适老化,护理院`,
        );
      }
    } catch {
      // 非政采云或超时
    }
  }

  if (matched === 0) {
    console.log("  [INFO] 未命中标准政采云 JSON 接口，可改用官方站定向监控或检查自定义 HTML/JSON 接口。");
  }
}

(async () => {
  for (const h of args) {
    await probeHost(h);
  }
})();
