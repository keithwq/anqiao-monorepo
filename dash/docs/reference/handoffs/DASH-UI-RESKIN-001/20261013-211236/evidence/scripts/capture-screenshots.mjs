/**
 * DASH-UI-RESKIN-001 截图捕获脚本（证据采集）
 * - 五画面 1920×1080 实现截图（RESKIN-001/002）
 * - 状态画廊逐态截图（RESKIN-004，states.html 脚注允许注入/错误模拟触发）
 * - 设备生命周期面板特写（OPEN-15 定向复核对象）
 * - 1280×720 等比缩放截图（§6.3）
 * 每张截图前执行 DOM 断言，结果写入 capture-assertions.json。
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '..');
const BASE = process.env.RESKIN_BASE_URL || 'http://localhost:5173';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

mkdirSync(OUT_DIR, { recursive: true });

const assertions = [];
let passCount = 0;
let failCount = 0;

function record(label, ok, detail = '') {
  assertions.push({ label, ok, detail });
  if (ok) passCount += 1;
  else failCount += 1;
}

async function assertText(page, text, label) {
  const found = await page.evaluate((t) => document.body.innerText.includes(t), text);
  record(label, found, found ? '' : `未找到文本: ${text}`);
  return found;
}

async function assertSelectorCount(page, selector, min, label) {
  const count = await page.evaluate((s) => document.querySelectorAll(s).length, selector);
  record(label, count >= min, `selector=${selector} count=${count} min=${min}`);
  return count;
}

async function assertComputedStyle(page, selector, prop, expected, label) {
  const actual = await page.evaluate(
    (s, p) => {
      const el = document.querySelector(s);
      return el ? getComputedStyle(el)[p] : null;
    },
    selector,
    prop
  );
  record(label, actual === expected, `selector=${selector} ${prop} expected=${expected} actual=${actual}`);
  return actual;
}

async function shoot(page, name) {
  await page.screenshot({ path: resolve(OUT_DIR, name) });
  console.log(`[shot] ${name}`);
}

let activeHandler = null;

async function withInterception(page, handler) {
  activeHandler = handler;
  await page.setRequestInterception(true);
  page.on('request', handler);
}

async function withoutInterception(page) {
  if (activeHandler) {
    page.off('request', activeHandler);
    activeHandler = null;
  }
  await page.setRequestInterception(false);
}

function safeContinue(req) {
  try {
    req.continue();
  } catch {
    /* 拦截已关闭或请求已被导航销毁 */
  }
}

const browser = await puppeteer.launch({
  executablePath: CHROME_PATH,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1'],
  defaultViewport: { width: 1920, height: 1080 },
});

try {
  const page = await browser.newPage();

  // ============ 1. hall-operations 标准演示态 ============
  await page.goto(`${BASE}/?perspective=operations`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.hall-stage', { timeout: 15000 });
  await assertText(page, '机构运营概览', 'ops: 标题「机构运营概览」');
  await assertText(page, '【演示模式】', 'ops: 演示模式徽标');
  await assertText(page, '总床位', 'ops: KPI 总床位');
  await assertText(page, '60.0', 'ops: 入住率 60.0%');
  await assertText(page, '床位构成', 'ops: 床位构成面板');
  await assertText(page, '近 7 日入住趋势', 'ops: 趋势占位面板');
  await assertText(page, '今日照护服务与事件', 'ops: 照护服务面板');
  await assertText(page, '数据来源与口径', 'ops: 来源口径面板');
  await assertText(page, '标准演示 (40/24/12/4)', 'ops: 验证场景按钮保留');
  await assertComputedStyle(page, '.hall-stage', 'backgroundColor', 'rgb(7, 13, 28)', 'ops: 令牌命中 --dk-bg #070D1C');
  await assertComputedStyle(page, '.kpi-value.is-brand', 'color', 'rgb(56, 225, 255)', 'ops: 令牌命中 --dk-brand #38E1FF');
  await shoot(page, 'screenshot-01-hall-operations-1920x1080.png');

  // ============ 2. hall-device 标准演示态 ============
  await page.goto(`${BASE}/?perspective=device`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.hall-stage', { timeout: 15000 });
  await assertText(page, '核心设备维度', 'device: 标题');
  await assertText(page, '90.0', 'device: 覆盖率 90.0%');
  await assertText(page, '83.3', 'device: 在线率 83.3%');
  await assertText(page, '324', 'device: 当日采样 324');
  await assertText(page, '设备生命周期状态', 'device: 生命周期面板');
  await assertText(page, '已赠送', 'device: 新枚举 gifted 已赠送');
  await assertText(page, '待安装', 'device: 新枚举 pending_install 待安装');
  await assertText(page, '已安装待核验', 'device: 新枚举 installed_unverified');
  await assertText(page, '已核验接入', 'device: 新枚举 verified');
  await assertText(page, '有效采样中', 'device: 新枚举 sampling');
  await assertText(page, '暂停采集（suspended）', 'device: suspended 弱化区');
  await assertText(page, '已退役/调出（decommissioned）', 'device: decommissioned 弱化区');
  await assertText(page, '合计台账', 'device: 合计台账 13');
  await assertText(page, '运行与数据质量', 'device: 运行质量面板');
  await assertText(page, '今日告警与处置', 'device: 告警处置面板');
  await assertText(page, '处置闭环率', 'device: 处置闭环率环形');
  await assertText(page, '设备健康速览', 'device: 健康速览面板');
  const deviceOldNames = await page.evaluate(() => {
    const t = document.body.innerText;
    return ['planned', 'registered', 'paused', 'unbound', 'retired'].filter((n) => t.includes(n));
  });
  record('device: 界面无旧命名（planned/registered/paused/unbound/retired）', deviceOldNames.length === 0, JSON.stringify(deviceOldNames));
  await assertComputedStyle(page, '.hall-stage', 'backgroundColor', 'rgb(7, 13, 28)', 'device: 令牌命中 --dk-bg');
  await shoot(page, 'screenshot-02-hall-device-1920x1080.png');

  // ============ 3. 生命周期面板特写（OPEN-15 定向复核） ============
  const funnelCard = await page.$('.funnel');
  if (funnelCard) {
    const panel = await page.evaluateHandle(() => {
      const el = document.querySelector('.funnel').closest('.card');
      return el;
    });
    const box = await panel.boundingBox();
    if (box) {
      await page.screenshot({
        path: resolve(OUT_DIR, 'screenshot-20-lifecycle-panel.png'),
        clip: { x: box.x, y: box.y, width: box.width, height: box.height },
      });
      console.log('[shot] screenshot-20-lifecycle-panel.png');
      record('device: 生命周期面板特写已截取', true);
    } else {
      record('device: 生命周期面板特写已截取', false, 'boundingBox 为空');
    }
  } else {
    record('device: 生命周期面板特写已截取', false, '.funnel 未找到');
  }

  // ============ 4. hall-switch 切换弹层（默认态） ============
  await page.goto(`${BASE}/?perspective=operations`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.switch-btn', { timeout: 15000 });
  await page.click('.switch-btn');
  await page.waitForSelector('.modal-card', { timeout: 5000 });
  await assertText(page, '切换数据维度', 'switch: 弹层标题');
  await assertText(page, '请输入机构专用切换密码', 'switch: 目标维度与密码提示');
  await assertText(page, '密码不回显明文 · 提交前不请求目标维度数据', 'switch: 不预取提示');
  await assertText(page, '剩余尝试', 'switch: 剩余尝试展示');
  await assertSelectorCount(page, '.slot', 6, 'switch: 密码槽 >= 6');
  await assertSelectorCount(page, '.keypad .key', 12, 'switch: 虚拟键盘 12 键（0-9+清除+删除）');
  await assertText(page, '错误 5 次锁定 5 分钟', 'switch: 限流规则脚注');
  await shoot(page, 'screenshot-03-hall-switch-1920x1080.png');

  // 切换弹层密码错误态（403 → 剩余尝试递减）
  await page.click('.keypad .key:nth-child(1)');
  await page.click('.btn.ok');
  await page.waitForFunction(() => document.body.innerText.includes('切换密码错误'), { timeout: 8000 });
  await assertText(page, '切换密码错误', 'switch: 403 密码错误态文案');
  await shoot(page, 'screenshot-03b-hall-switch-invalid-1920x1080.png');
  await page.click('.btn.cancel');

  // ============ 5. nurse-station 标准态 ============
  await page.goto(`${BASE}/?board=nurse`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.bed-list-sidebar', { timeout: 15000 });
  await assertText(page, '护士台', 'nurse: 顶栏标题「护士台」');
  await assertText(page, '演示模式', 'nurse: 演示模式徽标');
  await assertText(page, '床位列表', 'nurse: 床位列表');
  await assertText(page, '当前健康守护仪观察', 'nurse: 观察卡标题');
  await assertText(page, '护理工作流动作', 'nurse: 工作流动作行');
  await assertText(page, '本班待办队列', 'nurse: Phase2 预告卡');
  await assertSelectorCount(page, '.bed-row', 20, 'nurse: 床位列表 >= 20 行');
  await assertSelectorCount(page, '.vital-card', 4, 'nurse: 观察四卡');
  await assertComputedStyle(page, '.nurse-station-viewport', 'backgroundColor', 'rgb(238, 242, 247)', 'nurse: 令牌命中 --lt-bg #EEF2F7');
  await assertComputedStyle(page, '.dot-ok', 'backgroundColor', 'rgb(22, 163, 74)', 'nurse: 令牌命中 --lt-ok #16A34A');
  await shoot(page, 'screenshot-04-nurse-station-1920x1080.png');

  // ============ 6. 状态画廊（RESKIN-004） ============
  // 6.1 ops loading（拦截延迟注入）
  await withInterception(page, (req) => {
    if (req.url().includes('/api/dash/hall-overview')) {
      setTimeout(() => safeContinue(req), 12000);
    } else {
      safeContinue(req);
    }
  });
  await page.goto(`${BASE}/?perspective=operations`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.body.innerText.includes('正在加载大厅运营快照'), { timeout: 8000 });
  await assertText(page, '已清除上一来源数字，正在拉取最新快照', 'states: loading 骨架态文案');
  await assertSelectorCount(page, '.skeleton i', 3, 'states: loading 骨架条');
  await shoot(page, 'screenshot-05-states-ops-loading.png');
  await withoutInterception(page);

  // 6.2 ops empty（footer 场景按钮）
  await page.goto(`${BASE}/?perspective=operations`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.test-btn'));
    const target = btns.find((b) => b.innerText.includes('零床位空态'));
    if (target) target.click();
  });
  await page.waitForFunction(() => document.body.innerText.includes('当前机构床位总数为 0'), { timeout: 15000 });
  await assertText(page, '当前机构床位总数为 0', 'states: empty 空态横幅');
  await shoot(page, 'screenshot-06-states-ops-empty.png');

  // 6.3 ops invalid-data
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.test-btn'));
    const target = btns.find((b) => b.innerText.includes('校验失败'));
    if (target) target.click();
  });
  await page.waitForFunction(() => document.body.innerText.includes('已执行熔断清理'), { timeout: 15000 });
  await assertText(page, '数据校验未通过 (invalid-data)', 'states: invalid-data 面板标题');
  await shoot(page, 'screenshot-07-states-ops-invalid-data.png');

  // 6.4 ops error
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.test-btn'));
    const target = btns.find((b) => b.innerText.includes('网络错误'));
    if (target) target.click();
  });
  await page.waitForFunction(() => document.body.innerText.includes('快照获取异常'), { timeout: 8000 });
  await shoot(page, 'screenshot-08-states-ops-error.png');

  // 6.5 ops expired
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.test-btn'));
    const target = btns.find((b) => b.innerText.includes('过期快照'));
    if (target) target.click();
  });
  await page.waitForFunction(() => document.body.innerText.includes('快照已超过有效期'), { timeout: 8000 });
  await assertText(page, '已过期', 'states: expired 过期角标');
  await shoot(page, 'screenshot-09-states-ops-expired.png');

  // 6.6 ops not-connected(real)
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.toggle-btn'));
    const target = btns.find((b) => b.innerText.includes('真实数据'));
    if (target) target.click();
  });
  await page.waitForFunction(() => document.body.innerText.includes('真实数据未接入'), { timeout: 8000 });
  await assertText(page, '前端绝不以演示数据兜底', 'states: not-connected 不兜底提示');
  await shoot(page, 'screenshot-10-states-ops-not-connected.png');

  // 6.7 device error(503)
  await page.goto(`${BASE}/?perspective=device`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.test-btn'));
    const target = btns.find((b) => b.innerText.includes('模拟供数故障'));
    if (target) target.click();
  });
  await page.waitForFunction(() => document.body.innerText.includes('数据加载失败'), { timeout: 8000 });
  await assertText(page, '不回退至旧快照伪装当前值', 'states: device error 不回退提示');
  await shoot(page, 'screenshot-11-states-device-error.png');

  // 6.8 device not-connected(real)
  await page.goto(`${BASE}/?perspective=device&space=real`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.body.innerText.includes('真实数据未接入'), { timeout: 8000 });
  await shoot(page, 'screenshot-12-states-device-not-connected.png');

  // 6.9 device 小样本保护占位（验证场景触发）
  await page.goto(`${BASE}/?perspective=device`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.test-btn'));
    const target = btns.find((b) => b.innerText.includes('小样本保护示例'));
    if (target) target.click();
  });
  await page.waitForSelector('.small-sample-state', { timeout: 15000 });
  await assertText(page, '人数不足，按机构策略不展示', 'states: 小样本保护占位卡文案');
  await assertSelectorCount(page, '.small-sample-icon svg', 1, 'states: 小样本锁形图标（形状+颜色+文字同现）');
  await shoot(page, 'screenshot-13-states-device-small-sample.png');

  // 6.10 nurse loading（拦截延迟）
  await withInterception(page, (req) => {
    if (req.url().includes('/api/nurse/bed-list')) {
      setTimeout(() => safeContinue(req), 12000);
    } else {
      safeContinue(req);
    }
  });
  await page.goto(`${BASE}/?board=nurse`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.list-skeleton', { timeout: 8000 });
  await assertSelectorCount(page, '.list-skeleton i', 3, 'states: nurse loading 骨架条');
  await shoot(page, 'screenshot-14-states-nurse-loading.png');
  await withoutInterception(page);

  // 6.11 nurse 空床工作区（点击空床 210）
  await page.goto(`${BASE}/?board=nurse`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.bed-row', { timeout: 15000 });
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.bed-row'));
    const target = rows.find((r) => r.innerText.includes('空床') && r.innerText.includes('210'));
    if (target) target.click();
  });
  await page.waitForFunction(() => document.body.innerText.includes('床位 210 当前空床'), { timeout: 8000 });
  await assertText(page, '入住登记（后续版本）', 'states: 空床入住登记占位');
  await shoot(page, 'screenshot-15-states-nurse-vacant.png');

  // 6.12 nurse 观察数据过期（DEMO-P003 -> 床位 203）
  await page.goto(`${BASE}/?board=nurse&bed=203`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.body.innerText.includes('数据过期'), { timeout: 8000 });
  await assertText(page, '数据过期', 'states: nurse 观察过期标记');
  await shoot(page, 'screenshot-16-states-nurse-expired.png');

  // 6.13 nurse 未绑定（DEMO-P002 -> 床位 202）
  await page.goto(`${BASE}/?board=nurse&bed=202`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.body.innerText.includes('该对象暂未绑定健康守护仪'), { timeout: 8000 });
  await shoot(page, 'screenshot-17-states-nurse-unbound.png');

  // 6.14 nurse 告警横幅（床位 204）
  await page.goto(`${BASE}/?board=nurse&bed=204`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.body.innerText.includes('起未处置告警'), { timeout: 8000 });
  await shoot(page, 'screenshot-18-states-nurse-alert.png');

  // 6.15 nurse 供数故障 503
  await page.goto(`${BASE}/?board=nurse&scenario=error`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.body.innerText.includes('数据加载失败'), { timeout: 8000 });
  await assertText(page, 'npm run dev:api', 'states: nurse 503 排障提示');
  await shoot(page, 'screenshot-19-states-nurse-error-503.png');

  // 6.16 nurse not-connected(real)
  await page.goto(`${BASE}/?board=nurse&space=real`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.body.innerText.includes('数据加载失败'), { timeout: 8000 });
  await assertText(page, '真实数据来源未接入', 'states: nurse real 未接入横幅');
  await shoot(page, 'screenshot-21-states-nurse-not-connected.png');

  // 6.17 F-02：URL bed 参数不存在 → 空态，不静默回退
  await page.goto(`${BASE}/?board=nurse&bed=999`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.body.innerText.includes('床位 999 不存在或已移除'), { timeout: 8000 });
  const selectedCount = await page.evaluate(() => document.querySelectorAll('.bed-row.is-selected').length);
  record('F-02: ?bed=999 不静默选中其他床位', selectedCount === 0, `is-selected 行数=${selectedCount}`);
  await shoot(page, 'screenshot-22-f02-bed-not-found.png');

  // 6.18 F-01：空台账注入 → 「暂无床位数据」
  await withInterception(page, (req) => {
    if (req.url().includes('/api/nurse/bed-list')) {
      req.respond({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ schemaVersion: 'nurse/1', space: 'demo', isDemo: true, beds: [] }),
      });
    } else {
      safeContinue(req);
    }
  });
  await page.goto(`${BASE}/?board=nurse`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.body.innerText.includes('暂无床位数据'), { timeout: 8000 });
  await shoot(page, 'screenshot-23-f01-empty-bed-list.png');
  await withoutInterception(page);

  // ============ 7. 1280×720 等比缩放 ============
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto(`${BASE}/?perspective=operations`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.hall-stage', { timeout: 15000 });
  const opsScale = await page.evaluate(() => document.querySelector('.hall-stage').style.transform);
  record('720p: ops 舞台等比缩放（§6.3 transform scale ≈ 2/3）', opsScale.includes('0.666'), `transform=${opsScale}`);
  await assertText(page, '机构运营概览', '720p: ops 关键标签可读（标题）');
  await assertText(page, '60.0', '720p: ops 关键数字可读（60.0%）');
  await shoot(page, 'screenshot-24-hall-operations-1280x720.png');

  await page.goto(`${BASE}/?perspective=device`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.hall-stage', { timeout: 15000 });
  await assertText(page, '核心设备维度', '720p: device 关键标签可读');
  await assertText(page, '90.0', '720p: device 关键数字可读（90.0%）');
  await shoot(page, 'screenshot-25-hall-device-1280x720.png');

  // ============ 输出断言结果 ============
  const result = {
    capturedAt: new Date().toISOString(),
    viewportBase: '1920x1080',
    pass: passCount,
    fail: failCount,
    assertions,
  };
  writeFileSync(resolve(OUT_DIR, 'capture-assertions.json'), JSON.stringify(result, null, 2), 'utf-8');
  console.log(`\n[capture] 断言 ${passCount} 通过 / ${failCount} 失败`);
  console.log('[capture] 断言明细已写入 capture-assertions.json');
  if (failCount > 0) {
    console.log('[capture] FAILED 项:');
    for (const a of assertions.filter((x) => !x.ok)) {
      console.log(`  - ${a.label} ${a.detail}`);
    }
  }
  process.exitCode = failCount > 0 ? 1 : 0;
} finally {
  await browser.close();
}
