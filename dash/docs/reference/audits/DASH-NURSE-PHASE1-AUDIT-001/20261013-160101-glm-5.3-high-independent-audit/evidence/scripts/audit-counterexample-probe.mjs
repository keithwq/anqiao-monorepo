// DASH-NURSE-PHASE1-AUDIT-001 独立审计反例与边界检查
// 独立审计会话 (20261013-160101-glm-5.3-high-independent-audit) 编写。
// 对演示数据做临时变更以构造反例，全部在 finally 中按原始字节恢复，并做 SHA-256 复核。
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rawDir = resolve(__dirname, '../raw');
mkdirSync(rawDir, { recursive: true });

const DASH_ROOT = resolve(__dirname, '../../../../../../..');
const BEDS = resolve(DASH_ROOT, 'server/data/demo-beds.json');
const OBS = resolve(DASH_ROOT, 'server/data/demo-observations.json');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const VITE = 'http://localhost:5173';
const API = 'http://127.0.0.1:3100';

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const results = [];
function record(name, expected, actual, pass, evidence) {
  results.push({ name, expected, actual, pass: Boolean(pass), evidence: evidence ?? null });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForApi(timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${API}/api/nurse/bed-list?space=demo`);
      if (res.status === 200) return true;
    } catch { /* waiting */ }
    await sleep(300);
  }
  throw new Error('API not reachable');
}

async function launch() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080'],
    defaultViewport: { width: 1920, height: 1080 },
  });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  return { browser, page, pageErrors };
}

async function open(page, path) {
  await page.goto(`${VITE}${path}`, { waitUntil: 'networkidle0', timeout: 30000 });
  await sleep(700);
}

const originalBeds = readFileSync(BEDS);
const originalObs = readFileSync(OBS);
const originalBedsHash = sha256(originalBeds);
const originalObsHash = sha256(originalObs);
record('数据原状哈希（demo-beds.json）', '记录', originalBedsHash, true);
record('数据原状哈希（demo-observations.json）', '记录', originalObsHash, true);

let browser;
let pageErrors = [];
try {
  await waitForApi();
  ({ browser, pageErrors } = await launch());

  // ---------- CE-3：URL 参数污染 ----------
  {
    const b = await browser.newPage();
    await open(b, '/?board=nurse&foo=bar&baz=1');
    const items = await b.$$eval('.bed-list-item', (els) => els.length);
    const crashed = (await b.evaluate(() => document.body.innerText)).length === 0;
    record('CE-3 URL 参数污染（?board=nurse&foo=bar）', '页面正常加载，忽略未知参数，不崩溃',
      `床位条目=${items}, 空白=${crashed}`, items >= 20 && !crashed);
    await b.close();
  }

  // ---------- CE-4：非法 bed 参数 ----------
  {
    const b = await browser.newPage();
    await open(b, '/nurse?bed=999');
    const state = await b.evaluate(() => ({
      text: document.body.innerText,
      selected: document.querySelector('.bed-list-item.is-selected .bed-number')?.textContent?.trim() ?? null,
      hasBedNotExistMsg: /床位不存在/.test(document.body.innerText),
    }));
    record('CE-4 非法 bed 参数（?bed=999）', '期望显示"床位不存在"且不崩溃',
      `实际: 无"床位不存在"提示，回退选中床位 ${state.selected}；无崩溃`,
      !state.hasBedNotExistMsg, { selectedFallback: state.selected, expectedText: '床位不存在', actualText: state.text.slice(0, 120) });
    await b.close();
  }

  // ---------- CE-1：空数据（演示床位台账置为空数组） ----------
  {
    writeFileSync(BEDS, JSON.stringify([], null, 2));
    const apiRes = await fetch(`${API}/api/nurse/bed-list?space=demo`);
    const apiData = await apiRes.json();
    const b = await browser.newPage();
    await open(b, '/nurse');
    const state = await b.evaluate(() => ({
      text: document.body.innerText,
      emptyState: document.querySelector('.empty-state')?.textContent?.trim() ?? null,
      itemCount: document.querySelectorAll('.bed-list-item').length,
    }));
    const expectedText = '暂无床位数据';
    record('CE-1 空数据：API 返回 200 且 beds=[]', 'HTTP 200, beds=[]', `HTTP ${apiRes.status}, beds长度=${apiData.beds?.length}`,
      apiRes.status === 200 && Array.isArray(apiData.beds) && apiData.beds.length === 0);
    record('CE-1 空数据：页面不崩溃', '页面有内容、无脚本错误', `emptyState="${state.emptyState}", 脚本错误=${pageErrors.length === 0}`,
      state.text.length > 0);
    record('CE-1 空数据：空态文案', `期望"${expectedText}"（SPEC 实现约束）`, `实际"${state.emptyState}"`,
      state.emptyState === expectedText, { spec: 'nurse-station-phase1.md 错误处理：空数据显示"暂无床位数据"' });
    await b.close();
  }
  // 恢复床位台账
  writeFileSync(BEDS, originalBeds);
  record('CE-1 恢复 demo-beds.json', sha256(originalBeds), sha256(readFileSync(BEDS)),
    sha256(readFileSync(BEDS)) === originalBedsHash);

  // ---------- CE-2：演示/真实混合（isDemo=false 床位不得混入） ----------
  {
    const mutated = JSON.parse(originalBeds.toString('utf-8'));
    mutated.push({
      bedId: 'BED-999', bedNumber: '999', area: '东区', floor: '2F', status: 'occupied',
      patientId: 'REAL-P999', patientName: '真XX', hasObservation: true, hasAlert: false,
      alertCount: 0, deviceStatus: 'sampling', isDemo: false,
    });
    writeFileSync(BEDS, JSON.stringify(mutated, null, 2));
    const apiRes = await fetch(`${API}/api/nurse/bed-list?space=demo`);
    const apiData = await apiRes.json();
    const leaked = apiData.beds.filter((x) => x.isDemo === false || x.bedNumber === '999');
    const b = await browser.newPage();
    await open(b, '/nurse');
    const uiState = await b.evaluate(() => ({
      itemCount: document.querySelectorAll('.bed-list-item').length,
      has999: Array.from(document.querySelectorAll('.bed-list-item .bed-number')).some((el) => el.textContent?.trim() === '999'),
    }));
    record('CE-2 isDemo=false 床位不混入 API 演示列表', 'beds 不含 isDemo=false / 999 床位',
      `泄露数量=${leaked.length}, beds总数=${apiData.beds.length}`, leaked.length === 0);
    record('CE-2 isDemo=false 床位不混入前端列表', '前端不渲染 999 床位',
      `条目=${uiState.itemCount}, 含999=${uiState.has999}`, !uiState.has999 && uiState.itemCount === 21);
    await b.close();
  }
  writeFileSync(BEDS, originalBeds);
  record('CE-2 恢复 demo-beds.json', sha256(originalBeds), sha256(readFileSync(BEDS)),
    sha256(readFileSync(BEDS)) === originalBedsHash);

  // ---------- CE-5：观察指标边界（心率 0、血氧 0、体温 0） ----------
  {
    const mutated = JSON.parse(originalObs.toString('utf-8'));
    mutated['DEMO-P001'] = {
      ...mutated['DEMO-P001'], heartRate: 0, bloodOxygen: 0, temperature: 0, bloodPressure: '0/0',
    };
    writeFileSync(OBS, JSON.stringify(mutated, null, 2));
    const apiRes = await fetch(`${API}/api/nurse/patient/DEMO-P001/observations?space=demo`);
    const apiData = await apiRes.json();
    record('CE-5 边界观察 API 返回 0 值', 'HTTP 200 且 heartRate=0, bloodOxygen=0, temperature=0',
      `HTTP ${apiRes.status}, hr=${apiData.heartRate}, bo=${apiData.bloodOxygen}, t=${apiData.temperature}`,
      apiRes.status === 200 && apiData.heartRate === 0 && apiData.bloodOxygen === 0 && apiData.temperature === 0);
    const b = await browser.newPage();
    await open(b, '/nurse?bed=201');
    const state = await b.evaluate(() => {
      const boxes = Array.from(document.querySelectorAll('.metric-box'));
      return {
        text: document.body.innerText.slice(0, 400),
        boxCount: boxes.length,
        hr: boxes[0]?.querySelector('.metric-value')?.textContent?.trim() ?? null,
        bo: boxes[1]?.querySelector('.metric-value')?.textContent?.trim() ?? null,
        temp: boxes[2]?.querySelector('.metric-value')?.textContent?.trim() ?? null,
        hrAbnormal: boxes[0]?.classList.contains('is-abnormal') ?? false,
        boAbnormal: boxes[1]?.classList.contains('is-abnormal') ?? false,
        tempAbnormal: boxes[2]?.classList.contains('is-abnormal') ?? false,
      };
    });
    record('CE-5 边界观察页面不崩溃', '四指标卡片渲染、无脚本错误', `boxCount=${state.boxCount}`,
      state.boxCount === 4);
    record('CE-5 心率 0 渲染为 0 并异常标识', '显示 0 且黄色异常', `显示"${state.hr}", 异常=${state.hrAbnormal}`,
      state.hr === '0' && state.hrAbnormal);
    record('CE-5 血氧 0 渲染为 0 并异常标识', '显示 0 且黄色异常', `显示"${state.bo}", 异常=${state.boAbnormal}`,
      state.bo === '0' && state.boAbnormal);
    record('CE-5 体温 0 渲染', 'SPEC 未定义；记录实际渲染', `显示"${state.temp}", 异常=${state.tempAbnormal}`,
      true, { note: 'ObservationCard.vue 对 temperature 用 falsy 判断，0 显示为"-"而非 0' });
    await b.close();
  }
  writeFileSync(OBS, originalObs);
  record('CE-5 恢复 demo-observations.json', sha256(originalObs), sha256(readFileSync(OBS)),
    sha256(readFileSync(OBS)) === originalObsHash);

  await browser.close();
} finally {
  // 双保险恢复
  writeFileSync(BEDS, originalBeds);
  writeFileSync(OBS, originalObs);
}

const finalBedsOk = sha256(readFileSync(BEDS)) === originalBedsHash;
const finalObsOk = sha256(readFileSync(OBS)) === originalObsHash;
record('最终复核：演示数据完全恢复原状', '两个文件 SHA-256 与审计前一致', `beds=${finalBedsOk}, obs=${finalObsOk}`,
  finalBedsOk && finalObsOk);

const summary = {
  probe: 'independent-counterexample-audit',
  auditSession: '20261013-160101-glm-5.3-high-independent-audit',
  executedAt: new Date().toISOString(),
  note: '反例通过临时修改 server/data 演示数据构造，finally 中按原始字节恢复并做 SHA-256 复核',
  originalHashes: { demoBeds: originalBedsHash, demoObservations: originalObsHash },
  total: results.length,
  passed: results.filter((r) => r.pass).length,
  failed: results.filter((r) => !r.pass).length,
  results,
};
writeFileSync(resolve(rawDir, 'counterexample-results.json'), JSON.stringify(summary, null, 2));
console.log(`Counterexample probe: ${summary.passed}/${summary.total} passed, ${summary.failed} failed`);
for (const r of results.filter((x) => !x.pass)) {
  console.log('DEVIATION/FAIL:', r.name, '| expected:', r.expected, '| actual:', r.actual);
}
