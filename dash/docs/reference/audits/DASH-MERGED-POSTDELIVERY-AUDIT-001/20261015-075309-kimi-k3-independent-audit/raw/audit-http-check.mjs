/**
 * DASH-MERGED-POSTDELIVERY-AUDIT-001 独立 HTTP 证据脚本（审计会话 20261015-075309-kimi-k3-independent-audit）
 * 独立复现 ADMISSION 与 DEVICE-TREND 的 HTTP 层契约；不读实施报告，不依赖实施日志。
 * 前置：DASH_LOCAL_API_PORT=3117 node server/start.mjs --demo-scenarios 已运行。
 * 输出：audit-http-check.out.json
 */
const BASE = 'http://127.0.0.1:3117';
const results = { meta: { executedAt: new Date().toISOString(), baseUrl: BASE }, checks: [], http: {} };

function record(id, description, passed, details) {
  results.checks.push({ id, description, passed: Boolean(passed), details: details ?? null });
  console.log(`${passed ? 'PASS' : 'FAIL'} [${id}] ${description}`);
  if (!passed) process.exitCode = 1;
}

async function get(path) {
  const res = await fetch(BASE + path, { cache: 'no-store' });
  let body = null;
  try { body = await res.json(); } catch { body = null; }
  return { status: res.status, body };
}

function shanghaiDayOf(iso) {
  const ms = new Date(iso).getTime() + 8 * 3600 * 1000;
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

const FORBIDDEN = ['R-10', 'B-10', 'W-0', 'residentId', 'bedId', 'wardId', 'simId', '姓名', '床号', '金额', '费用'];

async function main() {
  // ---------- ADMISSION HTTP 层 ----------
  const demo = await get('/api/dash/hall-overview?space=demo');
  results.http.hallDemo = { status: demo.status, snapshotKeys: demo.body?.snapshot ? Object.keys(demo.body.snapshot) : null, beds: demo.body?.snapshot?.beds };
  record('ADM-http-demo-200', 'hall-overview?space=demo → 200 且演示 40/24/12/4 不回退', demo.status === 200 && demo.body?.kind === 'snapshot' && demo.body.snapshot?.beds?.totalBeds === 40 && demo.body.snapshot?.beds?.occupied === 24 && demo.body.snapshot?.beds?.vacant === 12 && demo.body.snapshot?.beds?.reserved === 4, demo.body?.snapshot?.beds);
  // 注：demo 快照携带 trend 属 DASH-HALL-TREND-001（ADMISSION 派发前既有字段，hall-api.mjs 哈希=派发基线，
  // 未被 ADMISSION 修改）；ADMISSION 契约是投影返回不含 occupancyRate/floors/床号/档案/姓名。
  record('ADM-http-demo-no-occupancyRate', 'hall-overview demo 快照键不含 occupancyRate（百分比由 controller 计算）', demo.status === 200 && !('occupancyRate' in (demo.body?.snapshot ?? {})) && !('floors' in (demo.body?.snapshot ?? {})), demo.body?.snapshot ? Object.keys(demo.body.snapshot) : null);

  const real = await get('/api/dash/hall-overview?space=real');
  results.http.hallReal = real;
  record('ADM-http-real-503', 'hall-overview?space=real → 503 REAL_SOURCE_NOT_CONNECTED 且无 snapshot', real.status === 503 && real.body?.kind === 'not-connected' && real.body?.code === 'REAL_SOURCE_NOT_CONNECTED' && !('snapshot' in real.body), real.body);

  const hallBad = await get('/api/dash/hall-overview?space=bogus');
  record('ADM-http-invalid-400', 'hall-overview?space=bogus → 400 INVALID_REQUEST', hallBad.status === 400 && hallBad.body?.code === 'INVALID_REQUEST', hallBad.body);

  // ---------- DEVICE-TREND HTTP 层 ----------
  const dev = await get('/api/device-perspective?demo=true');
  results.http.deviceDemo = dev;
  const t = dev.body?.trend;
  record('TREND-http-200-trend', 'device-perspective?demo=true → 200 且携带 trend', dev.status === 200 && t !== undefined && t?.window === '7d', { window: t?.window });
  record('TREND-http-7points', 'trend.points 恰 7 个且逐点键集 {date,onlineRate,samplingCount}', Array.isArray(t?.points) && t.points.length === 7 && t.points.every((p) => Object.keys(p).sort().join(',') === 'date,onlineRate,samplingCount'), t?.points);
  const dates = t?.points?.map((p) => p.date) ?? [];
  const ascending = dates.every((d, i) => i === 0 || new Date(`${d}T00:00:00Z`) - new Date(`${dates[i - 1]}T00:00:00Z`) === 24 * 3600 * 1000);
  record('TREND-http-dates', '日期升序逐日连续且 D-0=快照所在 Asia/Shanghai 自然日', ascending && dates.length === 7 && dates[6] === shanghaiDayOf(dev.body.generatedAt), { dates, d0Snapshot: shanghaiDayOf(dev.body.generatedAt) });
  const genMs = new Date(dev.body.generatedAt).getTime();
  const valMs = new Date(dev.body.validUntil).getTime();
  const tGen = new Date(t?.generatedAt).getTime();
  const tVal = new Date(t?.validUntil).getTime();
  record('TREND-http-validity-300s', '快照与趋势各自 validUntil-generatedAt=300s 且趋势 generatedAt 与快照一致', valMs - genMs === 300000 && tVal - tGen === 300000 && tGen === genMs, { snapshotValidity: valMs - genMs, trendValidity: tVal - tGen });
  const expectedRates = [9 / 12, 11 / 12, 10 / 12, 8 / 12, 10 / 12, 11 / 12, 10 / 12];
  const expectedCounts = [292, 275, 340, 0, 324, 308, 324];
  record('TREND-http-dt2-dt3', 'DT2/DT3 公式正确（在线率序列与采样量序列匹配冻结表，D-0 与当日 KPI 对齐）', t.points.every((p, i) => Math.abs(p.onlineRate - expectedRates[i]) < 1e-9 && p.samplingCount === expectedCounts[i]) && t.points[6].samplingCount === dev.body.quality.todaySamplingCount, { rates: t.points.map((p) => p.onlineRate), counts: t.points.map((p) => p.samplingCount) });
  const devText = JSON.stringify(dev.body);
  record('TREND-http-no-leak', '演示快照与趋势不泄漏个体/床号/姓名/财务字段', FORBIDDEN.every((f) => !devText.includes(f)), FORBIDDEN.filter((f) => devText.includes(f)));

  const devReal = await get('/api/device-perspective?space=real');
  record('TREND-http-real-503', 'device-perspective?space=real → 503 REAL_SOURCE_NOT_CONNECTED 且无趋势', devReal.status === 503 && devReal.body?.code === 'REAL_SOURCE_NOT_CONNECTED' && !JSON.stringify(devReal.body).includes('trend') && !JSON.stringify(devReal.body).includes('points'), devReal.body);

  const devErr = await get('/api/device-perspective?demo=true&scenario=error');
  record('TREND-http-error-503', '供数故障 → 503 SERVICE_UNAVAILABLE 且无趋势', devErr.status === 503 && devErr.body?.code === 'SERVICE_UNAVAILABLE' && !JSON.stringify(devErr.body).includes('trend'), devErr.body);

  const devExp = await get('/api/device-perspective?demo=true&scenario=expired');
  const expT = devExp.body?.trend;
  record('TREND-http-expired', '过期快照：validUntil 在过去、趋势保留 7 点', devExp.status === 200 && new Date(devExp.body.validUntil).getTime() < Date.now() && Array.isArray(expT?.points) && expT.points.length === 7 && expT.points[6].samplingCount === 324, { validUntil: devExp.body.validUntil, point6: expT?.points?.[6] });

  const devEmpty = await get('/api/device-perspective?demo=true&scenario=trend-empty');
  record('TREND-http-empty', '空系集 → 200 且 7 点全部 onlineRate/samplingCount 为 null', devEmpty.status === 200 && devEmpty.body?.trend?.points?.length === 7 && devEmpty.body.trend.points.every((p) => p.onlineRate === null && p.samplingCount === null), devEmpty.body?.trend?.points);

  const devBad = await get('/api/device-perspective?space=bogus');
  record('TREND-http-invalid-400', '非法 space → 400 INVALID_REQUEST（沿用 error-protocol 语义）', devBad.status === 400 && devBad.body?.code === 'INVALID_REQUEST', devBad.body);

  const failed = results.checks.filter((c) => !c.passed);
  results.meta.summary = `${results.checks.length - failed.length}/${results.checks.length} 通过`;
  console.log(`\n${results.meta.summary}`);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(new URL('audit-http-check.out.json', import.meta.url), JSON.stringify(results, null, 2), 'utf8');
}

main().catch((err) => { console.error('HTTP check failed:', err); process.exitCode = 1; });
