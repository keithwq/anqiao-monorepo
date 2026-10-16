/* DASH-NURSE-BP-TREND-AUDIT-001 独立 HTTP 探针（20261016-113103，deepseek-v4.1-flash / goai）
 * 直接拉取 observation-history 端点，验证三档点数 12/48/144、bloodPressure 字段存在、real 隔离 503。 */
import { createHallApiServer } from '../../../../../../../server/hall-api.mjs';

const server = createHallApiServer({ enableDemoScenarios: true });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const results = [];
try {
  for (const range of ['6h', '24h', '72h']) {
    const res = await fetch(`${base}/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=${range}`);
    const data = await res.json();
    results.push({ range, status: res.status, points: data.points.length, hasBP: typeof data.points[0]?.bloodPressure === 'string' });
  }
  const realRes = await fetch(`${base}/api/nurse/patient/DEMO-P001/observation-history?space=real&range=24h`);
  const realData = await realRes.json();
  results.push({ realStatus: realRes.status, realKind: realData.kind, realCode: realData.code, hasPoints: 'points' in realData });
  console.log(JSON.stringify(results, null, 2));
} finally {
  await new Promise((r) => server.close(() => r()));
}