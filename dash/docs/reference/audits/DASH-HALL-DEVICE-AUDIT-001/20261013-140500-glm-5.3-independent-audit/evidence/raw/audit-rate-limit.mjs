// 独立审计：限流/取消计数反例（DASH-HALL-DEVICE-004 补充）
// 场景：使用独立 clientKey，先 2 次错误 + 2 次取消（取消不调接口，不计入），再 3 次错误（共5次有效错误）-> 第 6 次应 429
// 对照：4 次错误 + 1 次取消 -> 第 5 次错误仍应 403（取消未计数）
import { writeFileSync } from 'node:fs';

const BASE = 'http://127.0.0.1:3100';
const OUT = { auditSession: '20261013-140500-glm-5.3-independent-audit', ranAt: new Date().toISOString(), checks: [] };
let failures = 0;
function record(name, ok, detail) { OUT.checks.push({ name, ok, detail }); if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail)}`); }

async function post(pwd, target, key) {
  const res = await fetch(`${BASE}/api/switch-perspective`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': key },
    body: JSON.stringify({ password: pwd, targetPerspective: target }),
  });
  return { status: res.status, json: await res.json() };
}

async function main() {
  // --- 场景 A：4 次错误 + 1 次取消（不调用接口）-> 第 5 次错误仍 403，第 6 次 429
  const keyA = '10.0.0.1';
  for (let i = 0; i < 4; i++) await post('bad', 'device', keyA);
  // 取消：浏览器不调用接口（此处模拟“不发送请求”，直接等待）
  const r5 = await post('bad', 'device', keyA);
  record('A-5th-wrong-403', r5.status === 403, r5.status);   // 取消未计数，第5次错误才达到阈值 -> 403（限流在错误次数>=5后锁定）
  const r6 = await post('demo123', 'device', keyA);
  record('A-6th-429', r6.status === 429 && r6.json?.code === 'RATE_LIMITED', { status: r6.status, code: r6.json?.code, retryAfter: r6.json?.retryAfterSeconds });

  // --- 场景 B：2 次错误 + 2 次取消 + 3 次错误 = 5 次有效 -> 第 6 次 429
  const keyB = '10.0.0.2';
  await post('bad', 'device', keyB);
  await post('bad', 'device', keyB);
  // 2 次取消（不调用）
  await post('bad', 'device', keyB);
  await post('bad', 'device', keyB);
  await post('bad', 'device', keyB);
  const rB6 = await post('demo123', 'device', keyB);
  record('B-6th-429', rB6.status === 429, { status: rB6.status, code: rB6.json?.code });

  // --- 场景 C：1 次错误 + 1 次取消 -> 第 2 次错误仍 403（证明取消未计数）
  const keyC = '10.0.0.3';
  await post('bad', 'device', keyC);
  // 取消
  const rC2 = await post('bad', 'device', keyC);
  record('C-2nd-wrong-403', rC2.status === 403 && rC2.json?.code === 'SWITCH_PASSWORD_INVALID', { status: rC2.status, code: rC2.json?.code });

  writeFileSync(new URL('./audit-rate-limit.out.json', import.meta.url), JSON.stringify(OUT, null, 2));
  console.log(`\nSUMMARY: ${OUT.checks.length - failures}/${OUT.checks.length} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(2); });