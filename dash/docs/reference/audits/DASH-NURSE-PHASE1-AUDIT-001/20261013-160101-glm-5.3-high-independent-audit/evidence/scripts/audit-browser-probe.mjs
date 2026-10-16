// DASH-NURSE-PHASE1-AUDIT-001 独立审计浏览器探针
// 独立审计会话 (20261013-160101-glm-5.3-high-independent-audit) 编写。
// usage: node audit-browser-probe.mjs main   -> DASH-NURSE-001~005, 007, 008（需 API+Vite 运行中）
//        node audit-browser-probe.mjs outage -> DASH-NURSE-006（需 API 已停止、Vite 运行中）
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rawDir = resolve(__dirname, '../raw');
const shotDir = resolve(__dirname, '../screenshots');
mkdirSync(rawDir, { recursive: true });
mkdirSync(shotDir, { recursive: true });

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const VITE = 'http://localhost:5173';
const MODE = process.argv[2] ?? 'main';

const results = [];
const consoleErrors = [];
function assert(id, name, condition, detail) {
  results.push({ check: id, assertion: name, pass: Boolean(condition), detail: detail ?? null });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080'],
    defaultViewport: { width: 1920, height: 1080 },
  });
  const page = await browser.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${String(err)}`));
  return { browser, page };
}

async function bodyText(page) {
  return page.evaluate(() => document.body.innerText);
}

async function countBedItems(page) {
  return page.$$eval('.bed-list-item', (els) => els.length);
}

async function open(page, path) {
  await page.goto(`${VITE}${path}`, { waitUntil: 'networkidle0', timeout: 30000 });
  await sleep(700);
}

async function shot(page, name) {
  await page.screenshot({ path: resolve(shotDir, name) });
}

async function main() {
  const { browser, page } = await launch();
  try {
    // ---------- DASH-NURSE-001：床位列表 ----------
    await open(page, '/nurse');
    const items = await countBedItems(page);
    assert('001', '床位列表条目 >= 20', items >= 20, items);
    const bedTexts = await page.$$eval('.bed-list-item', (els) =>
      els.map((el) => ({
        num: el.querySelector('.bed-number')?.textContent?.trim(),
        name: el.querySelector('.patient-name')?.textContent?.trim() ?? null,
        vacant: el.classList.contains('is-vacant'),
        indicator: el.querySelector('.status-indicator')?.className ?? '',
        hasDotGreen: Boolean(el.querySelector('.dot-green')),
        hasDotRed: Boolean(el.querySelector('.dot-red')),
        hasDotYellow: Boolean(el.querySelector('.dot-yellow')),
        hasDotGray: Boolean(el.querySelector('.dot-gray')),
        hasVacantTag: Boolean(el.querySelector('.vacant-tag')),
      }))
    );
    assert('001', '存在空床标签床位', bedTexts.some((b) => b.hasVacantTag), bedTexts.filter((b) => b.hasVacantTag).length);
    assert('001', '存在绿点[有观察]床位', bedTexts.some((b) => b.hasDotGreen));
    assert('001', '存在红点[告警]床位', bedTexts.some((b) => b.hasDotRed));
    assert('001', '存在黄点[无数据]床位', bedTexts.some((b) => b.hasDotYellow));
    assert('001', '存在灰点[离线]床位', bedTexts.some((b) => b.hasDotGray));
    assert('001', '床位号非空且姓名脱敏', bedTexts.every((b) => b.num && (b.name === null || /XX$/.test(b.name))));
    const hasSearch = await page.$('.search-input');
    const hasFilters = await page.$$('.filter-tab');
    assert('001', '存在搜索框', Boolean(hasSearch));
    assert('001', '存在 3 个筛选标签（全部/有告警/无数据）', hasFilters.length === 3, hasFilters.length);

    // 搜索功能验证：输入 205
    await page.type('.search-input', '205');
    await sleep(400);
    const searchCount = await countBedItems(page);
    assert('001', '搜索"205"仅剩 1 条', searchCount === 1, searchCount);
    await page.click('.clear-search-btn');
    await sleep(400);
    // 筛选功能验证：有告警
    await page.evaluate(() => {
      const tabs = document.querySelectorAll('.filter-tab');
      tabs[1].click();
    });
    await sleep(400);
    const alertCount = await countBedItems(page);
    assert('001', '筛选"有告警"剩 3 条', alertCount === 3, alertCount);
    await page.evaluate(() => {
      const tabs = document.querySelectorAll('.filter-tab');
      tabs[0].click();
    });
    await sleep(400);
    await shot(page, 'nurse-001.png');

    // ---------- DASH-NURSE-002：选中床位 201 ----------
    await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('.bed-list-item'));
      const target = items.find((el) => el.querySelector('.bed-number')?.textContent?.trim() === '201');
      target?.click();
    });
    await sleep(900);
    const selectedInfo = await page.evaluate(() => {
      const sel = document.querySelector('.bed-list-item.is-selected');
      return {
        selectedBed: sel?.querySelector('.bed-number')?.textContent?.trim() ?? null,
        url: window.location.href,
        workspaceText: document.querySelector('.patient-profile-card')?.innerText ?? '',
      };
    });
    assert('002', '左侧列表高亮床位 201', selectedInfo.selectedBed === '201', selectedInfo.selectedBed);
    assert('002', 'URL 更新为 ?bed=201', selectedInfo.url.includes('?bed=201') || selectedInfo.url.includes('&bed=201'), selectedInfo.url);
    const ws = selectedInfo.workspaceText;
    assert('002', '工作区展示姓名（脱敏）', /李XX/.test(ws), null);
    assert('002', '工作区展示床位号 201', /201/.test(ws));
    assert('002', '工作区展示性别', /女|男/.test(ws));
    assert('002', '工作区展示年龄', /\d+\s*岁/.test(ws));
    assert('002', '工作区展示入住日期', /入住日期[:：]\s*\d{4}-\d{2}-\d{2}/.test(ws));
    assert('002', '工作区展示护理等级', /一级|二级|三级/.test(ws));
    await shot(page, 'nurse-002.png');

    // ---------- DASH-NURSE-003：当前观察 ----------
    const obsText = await page.evaluate(() => document.querySelector('.obs-card-container')?.innerText ?? '');
    assert('003', '展示心率指标', /心率/.test(obsText) && /72/.test(obsText));
    assert('003', '展示血氧指标', /血氧/.test(obsText) && /98/.test(obsText));
    assert('003', '展示体温指标', /体温/.test(obsText) && /36\.5/.test(obsText));
    assert('003', '展示血压指标', /血压/.test(obsText) && /120\/80/.test(obsText));
    assert('003', '标注采样时间（精确至秒）', /采样时间（精确至秒）：\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(obsText), null);
    assert('003', '展示设备 SIM 卡号', /SIM-DEMO-001/.test(obsText));
    assert('003', '展示设备状态', /有效采样中/.test(obsText));
    assert('003', '时效标签"实时"', /实时/.test(obsText));
    // 延时避免与 nurse-002 同秒截取导致字节级相同
    await sleep(1600);
    await shot(page, 'nurse-003.png');

    // 异常黄色标识：床位 204 心率 105
    await open(page, '/nurse?bed=204');
    const abnormal204 = await page.evaluate(() => {
      const boxes = Array.from(document.querySelectorAll('.metric-box'));
      const hr = boxes[0];
      return {
        hrText: hr?.innerText ?? '',
        hrAbnormal: hr?.classList.contains('is-abnormal') ?? false,
        abnormalTag: Boolean(hr?.querySelector('.abnormal-tag')),
      };
    });
    assert('003', '床位 204 心率 105 显示异常标识（黄色高亮）',
      abnormal204.hrAbnormal && abnormal204.abnormalTag && /105/.test(abnormal204.hrText), abnormal204);
    // 床位 205 血氧 93%
    await open(page, '/nurse?bed=205');
    const abnormal205 = await page.evaluate(() => {
      const boxes = Array.from(document.querySelectorAll('.metric-box'));
      const bo = boxes[1];
      return {
        boText: bo?.innerText ?? '',
        boAbnormal: bo?.classList.contains('is-abnormal') ?? false,
      };
    });
    assert('003', '床位 205 血氧 93% 显示异常标识（黄色高亮）',
      abnormal205.boAbnormal && /93/.test(abnormal205.boText), abnormal205);

    // ---------- DASH-NURSE-004：未绑定设备（床位 202） ----------
    await open(page, '/nurse?bed=202');
    const t004 = await bodyText(page);
    assert('004', '显示"该对象暂未绑定健康守护仪"', /该对象暂未绑定健康守护仪/.test(t004));
    const unboundCard = await page.evaluate(() => {
      const card = document.querySelector('.obs-card-container');
      return {
        hasMetrics: Boolean(card?.querySelector('.metric-box')),
        hasUnboundState: Boolean(card?.querySelector('.unbound-state')),
      };
    });
    assert('004', '未绑定对象不展示观察指标卡片', !unboundCard.hasMetrics && unboundCard.hasUnboundState, unboundCard);
    await shot(page, 'nurse-004.png');

    // ---------- DASH-NURSE-005：数据过期（床位 203） ----------
    await open(page, '/nurse?bed=203');
    const expired = await page.evaluate(() => {
      const card = document.querySelector('.obs-card-container');
      const badge = card?.querySelector('.freshness-badge');
      return {
        expiredClass: card?.classList.contains('is-expired') ?? false,
        badgeText: badge?.textContent?.trim() ?? '',
        cardText: card?.innerText ?? '',
      };
    });
    assert('005', '显示"数据过期（HH:MM）"', /数据过期（\d{2}:\d{2}）/.test(expired.badgeText), expired.badgeText);
    assert('005', '观察卡片背景变灰（is-expired 类）', expired.expiredClass);
    assert('005', '标注数据质量受限', /已缺失\/受限/.test(expired.cardText));
    await shot(page, 'nurse-005.png');

    // ---------- DASH-NURSE-007：真实空间隔离 ----------
    await open(page, '/?board=nurse&space=real');
    const t007 = await bodyText(page);
    assert('007', '显示"数据加载失败"', /数据加载失败/.test(t007));
    assert('007', '显示"真实数据来源未接入"', /真实数据来源未接入/.test(t007));
    assert('007', '标注 REAL_SOURCE_NOT_CONNECTED', /REAL_SOURCE_NOT_CONNECTED/.test(t007));
    assert('007', '未回退到演示床位列表', (await countBedItems(page)) === 0, await countBedItems(page));
    await shot(page, 'nurse-007.png');

    // ---------- DASH-NURSE-008：空床处理（床位 210） ----------
    await open(page, '/nurse?bed=210');
    const t008 = await bodyText(page);
    assert('008', '显示"床位 210 当前空床"', /床位 210 当前空床/.test(t008));
    const vacantState = await page.evaluate(() => ({
      hasProfile: Boolean(document.querySelector('.patient-profile-card')),
      hasMetrics: Boolean(document.querySelector('.metric-box')),
      selectedIsVacant: Boolean(document.querySelector('.bed-list-item.is-selected.is-vacant')),
      regBtnDisabled: Array.from(document.querySelectorAll('button')).some(
        (b) => b.disabled && /入住登记/.test(b.textContent ?? '')
      ),
    }));
    assert('008', '空床不展示对象信息', !vacantState.hasProfile);
    assert('008', '空床不展示观察数据', !vacantState.hasMetrics);
    assert('008', '左侧列表空床项高亮', vacantState.selectedIsVacant);
    assert('008', '入住登记按钮灰色禁用占位', vacantState.regBtnDisabled);
    await shot(page, 'nurse-008.png');
  } finally {
    await browser.close();
  }

  writeFileSync(
    resolve(rawDir, `browser-probe-results-${MODE}.json`),
    JSON.stringify({
      probe: 'independent-browser-audit',
      mode: MODE,
      auditSession: '20261013-160101-glm-5.3-high-independent-audit',
      executedAt: new Date().toISOString(),
      viewport: { width: 1920, height: 1080 },
      total: results.length,
      passed: results.filter((r) => r.pass).length,
      failed: results.filter((r) => !r.pass).length,
      consoleErrors,
      results,
    }, null, 2)
  );
  console.log(`Browser probe [${MODE}]: ${results.filter((r) => r.pass).length}/${results.length} passed, ${results.filter((r) => !r.pass).length} failed`);
  for (const r of results.filter((x) => !x.pass)) {
    console.log('FAILED:', r.check, r.assertion, JSON.stringify(r.detail));
  }
  if (consoleErrors.length) console.log('Console errors:', consoleErrors.length);
}

async function outage() {
  // DASH-NURSE-006：供数故障（API 已停止，Vite 仍在运行）
  const { browser, page } = await launch();
  try {
    await open(page, '/nurse');
    const t = await bodyText(page);
    assert('006', '显示"数据加载失败"', /数据加载失败/.test(t));
    assert('006', '标注 SERVICE_UNAVAILABLE', /SERVICE_UNAVAILABLE/.test(t));
    const retryBtn = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button')).some((b) => /重试连接/.test(b.textContent ?? ''))
    );
    assert('006', '存在"重试连接"按钮', retryBtn);
    const statusText = await page.evaluate(() => document.querySelector('.server-status-text')?.textContent?.trim() ?? '');
    assert('006', '状态栏标注供数服务异常', /异常中断/.test(statusText), statusText);
    assert('006', '未回退到演示数据（无床位列表渲染）', (await countBedItems(page)) === 0, await countBedItems(page));
    await shot(page, 'nurse-006.png');
  } finally {
    await browser.close();
  }
  writeFileSync(
    resolve(rawDir, `browser-probe-results-${MODE}.json`),
    JSON.stringify({
      probe: 'independent-browser-audit',
      mode: MODE,
      auditSession: '20261013-160101-glm-5.3-high-independent-audit',
      executedAt: new Date().toISOString(),
      viewport: { width: 1920, height: 1080 },
      total: results.length,
      passed: results.filter((r) => r.pass).length,
      failed: results.filter((r) => !r.pass).length,
      consoleErrors,
      results,
    }, null, 2)
  );
  console.log(`Browser probe [${MODE}]: ${results.filter((r) => r.pass).length}/${results.length} passed`);
  for (const r of results.filter((x) => !x.pass)) {
    console.log('FAILED:', r.check, r.assertion, JSON.stringify(r.detail));
  }
}

if (MODE === 'outage') {
  await outage();
} else {
  await main();
}
