/**
 * Independent browser probe for DASH-UI-RESKIN-AUDIT-001.
 * Captures screenshots and DOM text assertions. Does not judge image content.
 * Visual sign-off remains with the human reviewer.
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const BASE = process.env.AUDIT_WEB_BASE || 'http://127.0.0.1:5191';
const CHROME = process.env.AUDIT_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SHOTS = resolve(process.argv[2] || 'evidence/screenshots');
const OUT = resolve(process.argv[3] || 'evidence/raw/browser-probe.json');
mkdirSync(SHOTS, { recursive: true });
mkdirSync(dirname(OUT), { recursive: true });

const OLD_LABELS = ['计划安装', '已注册未绑定', '已绑定未采样', '解绑'];
const NEW_LABELS = ['已赠送', '待安装', '已安装待核验', '已核验接入', '有效采样中', '暂停采集', '已退役'];
const shots = [];
const checks = [];

function record(id, ok, detail) {
  checks.push({ id, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id}`);
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});

async function open(path, viewport) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  const consoleErrors = [];
  page.on('pageerror', (err) => consoleErrors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  const response = await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle0', timeout: 30000 });
  return { page, status: response?.status() ?? null, consoleErrors };
}

async function shot(page, name) {
  const file = resolve(SHOTS, name);
  await page.screenshot({ path: file, fullPage: false });
  shots.push(name);
  return file;
}

async function textOf(page) {
  return page.evaluate(() => document.body.innerText);
}

async function selectedCount(page) {
  return page.evaluate(() => document.querySelectorAll('.bed-row.is-selected, .is-selected').length);
}

try {
  // 001 hall operations 1920
  {
    const { page, status, consoleErrors } = await open('/?perspective=operations', { width: 1920, height: 1080 });
    await shot(page, 'screenshot-01-hall-operations-1920x1080.png');
    const text = await textOf(page);
    const bg = await page.evaluate(() => {
      const el = document.querySelector('.hall-stage') || document.body;
      return getComputedStyle(el).backgroundColor;
    });
    record('RESKIN-001.ops-rendered', status === 200 && /入住|在住|演示/.test(text), { status, bg, consoleErrors });
    record('RESKIN-001.ops-token-bg', bg === 'rgb(7, 13, 28)', { bg });
    await page.close();
  }

  // 001 hall device + OPEN-15 lifecycle panel
  {
    const { page, status, consoleErrors } = await open('/?perspective=device', { width: 1920, height: 1080 });
    await shot(page, 'screenshot-02-hall-device-1920x1080.png');
    const panel = await page.$('.funnel');
    if (panel) {
      await panel.screenshot({ path: resolve(SHOTS, 'screenshot-20-lifecycle-panel.png') });
      shots.push('screenshot-20-lifecycle-panel.png');
    }
    const text = await textOf(page);
    const missingNew = NEW_LABELS.filter((label) => !text.includes(label));
    const oldHits = OLD_LABELS.filter((label) => text.includes(label));
    const enumHits = ['planned', 'registered', 'paused', 'retired', 'unbound'].filter((name) =>
      new RegExp(`\\b${name}\\b`).test(text),
    );
    record('OPEN-15.panel-present', Boolean(panel) && text.includes('设备生命周期状态'), { status, consoleErrors });
    record('OPEN-15.new-labels', missingNew.length === 0, { missingNew });
    record('OPEN-15.no-old-labels', oldHits.length === 0 && enumHits.length === 0, { oldHits, enumHits });
    record(
      'OPEN-15.numbers',
      /90\.0/.test(text) && /83\.3/.test(text) && text.includes('324') && text.includes('9') && text.includes('10') && text.includes('12'),
      { has90: /90\.0/.test(text), has833: /83\.3/.test(text), has324: text.includes('324') },
    );
    record('RESKIN-001.device-rendered', status === 200 && text.includes('核心设备'), { status });
    await page.close();
  }

  // switch modal
  {
    const { page } = await open('/?perspective=operations', { width: 1920, height: 1080 });
    await page.click('.switch-btn');
    await page.waitForSelector('#switch-modal-title', { timeout: 5000 });
    await shot(page, 'screenshot-03-hall-switch-1920x1080.png');
    const title = await page.$eval('#switch-modal-title', (el) => el.textContent || '');
    record('RESKIN-001.switch-modal', title.length > 0, { title });
    await page.close();
  }

  // switch invalid
  {
    const { page } = await open('/?perspective=operations', { width: 1920, height: 1080 });
    await page.click('.switch-btn');
    await page.waitForSelector('#switch-pwd-input');
    await page.type('#switch-pwd-input', 'wrong-password');
    const clicked = await page.evaluate(() => {
      const buttons = [...document.querySelectorAll('button')];
      const submit = buttons.find((b) => /确认|切换|提交/.test(b.textContent || ''));
      if (!submit) return false;
      submit.click();
      return true;
    });
    await new Promise((r) => setTimeout(r, 600));
    await shot(page, 'screenshot-03b-hall-switch-invalid-1920x1080.png');
    const text = await textOf(page);
    record('REGRESSION.switch-invalid-ui', clicked && /密码错误|剩余/.test(text), { clicked, snippet: text.slice(0, 400) });
    await page.close();
  }

  // 002 nurse
  {
    const { page, status, consoleErrors } = await open('/?board=nurse', { width: 1920, height: 1080 });
    await shot(page, 'screenshot-04-nurse-station-1920x1080.png');
    const metrics = await page.evaluate(() => {
      const row = document.querySelector('.bed-row');
      const rowStyle = row ? getComputedStyle(row) : null;
      const stage = document.querySelector('.nurse-stage, .nurse-root, body');
      return {
        rowHeight: rowStyle ? rowStyle.height : null,
        minHeight: rowStyle ? rowStyle.minHeight : null,
        bg: stage ? getComputedStyle(stage).backgroundColor : null,
      };
    });
    const text = await textOf(page);
    record('RESKIN-002.nurse-rendered', status === 200 && /床位|演示模式/.test(text), { status, consoleErrors, metrics });
    record('RESKIN-002.row-height-60', metrics.rowHeight === '60px' || metrics.minHeight === '60px', metrics);
    await page.close();
  }

  async function shotDelayed(path, file, urlPart, pattern) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (req.url().includes(urlPart)) return;
    req.continue();
  });
  const nav = page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 400));
  await shot(page, file);
  const text = await textOf(page);
  const skeleton = await page.evaluate(
    () => document.querySelectorAll('.skeleton, .skeleton i, [class*="skeleton"]').length,
  );
  record(`RESKIN-004.loading.${file}`, skeleton > 0 || new RegExp(pattern).test(text), {
    skeleton,
    head: text.replace(/\s+/g, ' ').slice(0, 180),
  });
  await page.close({ runBeforeUnload: false }).catch(() => {});
  nav.catch(() => {});
}

await shotDelayed('/?perspective=operations', 'screenshot-05-states-ops-loading.png', '/api/dash/hall-overview', '加载|骨架');
await shotDelayed('/?board=nurse', 'screenshot-14-states-nurse-loading.png', '/api/nurse/bed-list', '加载|骨架');

// 004 states
  const stateShots = [
    ['/?perspective=operations', 'button', '零床位空态', 'screenshot-06-states-ops-empty.png', '暂无|0'],
    ['/?perspective=operations', 'button', '校验失败', 'screenshot-07-states-ops-invalid-data.png', '校验|不一致|失败'],
    ['/?perspective=operations', 'button', '网络错误', 'screenshot-08-states-ops-error.png', '失败|错误|不可用'],
    ['/?perspective=operations', 'button', '过期快照', 'screenshot-09-states-ops-expired.png', '过期'],
    ['/?perspective=device', 'button', '模拟供数故障', 'screenshot-11-states-device-error.png', '失败|503|错误'],
    ['/?perspective=device', 'button', '小样本保护示例', 'screenshot-13-states-device-small-sample.png', '人数不足'],
    ['/?perspective=device&space=real', null, null, 'screenshot-12-states-device-not-connected.png', '真实数据未接入|未接入'],
    ['/?board=nurse&space=real', null, null, 'screenshot-21-states-nurse-not-connected.png', '未接入|503|失败'],
    ['/?board=nurse&scenario=error', null, null, 'screenshot-19-states-nurse-error-503.png', '失败|503|不可用'],
    ['/?board=nurse&bed=210', null, null, 'screenshot-15-states-nurse-vacant.png', '空床'],
    ['/?board=nurse&bed=202', null, null, 'screenshot-17-states-nurse-unbound.png', '未绑定'],
    ['/?board=nurse&bed=203', null, null, 'screenshot-16-states-nurse-expired.png', '过期|暂停'],
    ['/?board=nurse&bed=204', null, null, 'screenshot-18-states-nurse-alert.png', '心率|告警|偏高'],
  ];

  for (const [path, kind, label, file, pattern] of stateShots) {
    const { page, consoleErrors } = await open(path, { width: 1920, height: 1080 });
    if (kind === 'button' && label) {
      const clicked = await page.evaluate((wanted) => {
        const button = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes(wanted));
        if (!button) return false;
        button.click();
        return true;
      }, label);
      await new Promise((r) => setTimeout(r, 700));
      record(`RESKIN-004.click.${file}`, clicked, { label, consoleErrors });
    }
    await shot(page, file);
    const text = await textOf(page);
    record(`RESKIN-004.text.${file}`, new RegExp(pattern).test(text), {
      pattern,
      consoleErrors: consoleErrors.slice(0, 4),
      head: text.replace(/\s+/g, ' ').slice(0, 280),
    });
    await page.close();
  }

  // real toggle on operations (button path, not only URL)
  {
    const { page } = await open('/?perspective=operations', { width: 1920, height: 1080 });
    const clicked = await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '真实数据');
      if (!button) return false;
      button.click();
      return true;
    });
    await new Promise((r) => setTimeout(r, 500));
    await shot(page, 'screenshot-10-states-ops-not-connected.png');
    const text = await textOf(page);
    record('RESKIN-004.ops-real-toggle', clicked && /真实数据未接入|未接入/.test(text), { clicked });
    await page.close();
  }

  // 005 F-02
  {
    const { page, consoleErrors } = await open('/?board=nurse&bed=999', { width: 1920, height: 1080 });
    await shot(page, 'screenshot-22-f02-bed-not-found.png');
    const text = await textOf(page);
    const selected = await selectedCount(page);
    record(
      'RESKIN-005.F02',
      text.includes('床位 999 不存在或已移除') && selected === 0,
      { selected, consoleErrors, hasCopy: text.includes('床位 999 不存在或已移除') },
    );
    await page.close();
  }

  // 720p
  for (const [path, file] of [
    ['/?perspective=operations', 'screenshot-24-hall-operations-1280x720.png'],
    ['/?perspective=device', 'screenshot-25-hall-device-1280x720.png'],
  ]) {
    const { page } = await open(path, { width: 1280, height: 720 });
    await new Promise((r) => setTimeout(r, 300));
    const scale = await page.evaluate(() => {
      const el = document.querySelector('.hall-stage');
      return el ? getComputedStyle(el).transform : null;
    });
    await shot(page, file);
    const text = await textOf(page);
    record(`RESKIN-001.scale.${file}`, Boolean(scale) && scale !== 'none' && /60\.0|90\.0/.test(text), { scale });
    await page.close();
  }
} finally {
  await browser.close();
}

const result = {
  base: BASE,
  chrome: CHROME,
  generatedAt: new Date().toISOString(),
  visualReview: 'not-performed; screenshots captured for human review only',
  summary: {
    total: checks.length,
    pass: checks.filter((c) => c.ok).length,
    fail: checks.filter((c) => !c.ok).length,
  },
  shots,
  checks,
};
writeFileSync(OUT, `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result.summary));
if (result.summary.fail > 0) process.exitCode = 1;
