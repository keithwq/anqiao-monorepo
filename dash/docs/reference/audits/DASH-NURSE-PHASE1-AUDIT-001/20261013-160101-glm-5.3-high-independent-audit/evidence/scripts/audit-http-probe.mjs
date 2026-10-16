// DASH-NURSE-PHASE1-AUDIT-001 独立审计 HTTP 探针
// 由独立审计会话 (20261013-160101-glm-5.3-high-independent-audit) 编写与执行。
// 独立于实施会话；不引用实施者的脚本或证据。
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rawDir = resolve(__dirname, '../raw');
mkdirSync(rawDir, { recursive: true });

const BASE = 'http://127.0.0.1:3100';
const results = [];
const rawCaptures = {};

async function probe(name, path) {
  const startedAt = new Date().toISOString();
  let entry;
  try {
    const res = await fetch(`${BASE}${path}`);
    const text = await res.text();
    let body;
    let parseError = null;
    try {
      body = JSON.parse(text);
    } catch (e) {
      parseError = String(e);
      body = null;
    }
    entry = {
      name,
      request: { method: 'GET', url: `${BASE}${path}`, startedAt },
      response: {
        status: res.status,
        statusText: res.statusText,
        contentType: res.headers.get('content-type'),
        cacheControl: res.headers.get('cache-control'),
        body,
        rawTextLength: text.length,
        parseError,
      },
    };
  } catch (e) {
    entry = {
      name,
      request: { method: 'GET', url: `${BASE}${path}`, startedAt },
      error: String(e),
    };
  }
  rawCaptures[name] = entry;
  return entry;
}

function assert(name, condition, detail) {
  results.push({ assertion: name, pass: Boolean(condition), detail: detail ?? null });
}

// ===== 任务包步骤 2：独立 HTTP 验证 =====
const bedList = await probe('bed-list-demo', '/api/nurse/bed-list?space=demo');
const patientDetail = await probe('patient-detail-DEMO-P001', '/api/nurse/patient/DEMO-P001?space=demo');
const observations = await probe('observations-DEMO-P001', '/api/nurse/patient/DEMO-P001/observations?space=demo');
const bedListReal = await probe('bed-list-real', '/api/nurse/bed-list?space=real');

// ===== 补充探针（覆盖八项验收的供数面） =====
const obsP002 = await probe('observations-DEMO-P002', '/api/nurse/patient/DEMO-P002/observations?space=demo');
const obsP003 = await probe('observations-DEMO-P003', '/api/nurse/patient/DEMO-P003/observations?space=demo');
const obsP004 = await probe('observations-DEMO-P004', '/api/nurse/patient/DEMO-P004/observations?space=demo');
const obsP005 = await probe('observations-DEMO-P005', '/api/nurse/patient/DEMO-P005/observations?space=demo');
const obsError = await probe('observations-error-scenario', '/api/nurse/patient/DEMO-P001/observations?space=demo&scenario=error');
const bedListError = await probe('bed-list-error-scenario', '/api/nurse/bed-list?space=demo&scenario=error');
const patientUnknown = await probe('patient-unknown-404', '/api/nurse/patient/DEMO-NOT-EXIST?space=demo');
const obsP020 = await probe('observations-DEMO-P020-offline', '/api/nurse/patient/DEMO-P020/observations?space=demo');

// ===== DASH-NURSE-001 断言 =====
assert('001: bed-list demo 返回 HTTP 200', bedList.response?.status === 200, bedList.response?.status);
const beds = bedList.response?.body?.beds;
assert('001: beds 为数组', Array.isArray(beds));
assert('001: 床位数量 >= 20', Array.isArray(beds) && beds.length >= 20, beds?.length);
if (Array.isArray(beds)) {
  const occupiedObs = beds.filter((b) => b.status === 'occupied' && b.hasObservation && !b.hasAlert).length;
  const alerts = beds.filter((b) => b.hasAlert).length;
  const noData = beds.filter((b) => b.status === 'occupied' && !b.hasObservation && b.deviceStatus === 'suspended' && !b.hasAlert).length;
  const offline = beds.filter((b) => b.deviceStatus === 'offline').length;
  const vacant = beds.filter((b) => b.status === 'vacant').length;
  assert('001: 在住+有观察 >= 10', occupiedObs >= 10, { occupiedObs });
  assert('001: 告警床位 >= 3', alerts >= 3, { alerts });
  assert('001: 无数据床位 >= 2', noData >= 2, { noData });
  assert('001: 离线床位 >= 1', offline >= 1, { offline });
  assert('001: 空床 >= 2', vacant >= 2, { vacant });
  assert('001: 全部床位 isDemo=true（演示空间隔离）', beds.every((b) => b.isDemo === true));
  assert('001: 床位号字段齐全且唯一', new Set(beds.map((b) => b.bedNumber)).size === beds.length);
  const nameOk = beds.filter((b) => b.status === 'occupied').every((b) => typeof b.patientName === 'string' && /XX$/.test(b.patientName));
  assert('001: 在住床位姓名脱敏（XX 结尾）', nameOk);
  const vacantNoPatient = beds.filter((b) => b.status === 'vacant').every((b) => b.patientId === null);
  assert('001: 空床无对象 ID', vacantNoPatient);
}

// ===== DASH-NURSE-002 断言（对象详情字段） =====
const pd = patientDetail.response?.body;
assert('002: 对象详情 HTTP 200', patientDetail.response?.status === 200);
assert('002: patientId=DEMO-P001', pd?.patientId === 'DEMO-P001');
assert('002: 详情含姓名/性别/年龄/入住日期/护理等级/床位号',
  pd && ['patientName', 'gender', 'age', 'admissionDate', 'nursingLevel', 'bedNumber'].every((k) => k in pd), pd);

// ===== DASH-NURSE-003 断言 =====
const obs = observations.response?.body;
assert('003: 观察 HTTP 200', observations.response?.status === 200);
assert('003: 四项指标字段存在',
  obs && ['heartRate', 'bloodOxygen', 'temperature', 'bloodPressure'].every((k) => k in obs), obs);
assert('003: 设备 SIM 以 SIM-DEMO- 开头', typeof obs?.deviceSIM === 'string' && obs.deviceSIM.startsWith('SIM-DEMO-'), obs?.deviceSIM);
assert('003: 采样时间存在且为 ISO 时间', typeof obs?.observationTime === 'string' && !Number.isNaN(Date.parse(obs.observationTime)), obs?.observationTime);
assert('003: deviceStatus=sampling', obs?.deviceStatus === 'sampling');
const obs4 = obsP004.response?.body;
const obs5 = obsP005.response?.body;
assert('003: 异常演示对象 DEMO-P004 心率 105', obs4?.heartRate === 105, obs4?.heartRate);
assert('003: 异常演示对象 DEMO-P005 血氧 93', obs5?.bloodOxygen === 93, obs5?.bloodOxygen);

// ===== DASH-NURSE-004 断言（未绑定设备） =====
const o2 = obsP002.response?.body;
assert('004: DEMO-P002 HTTP 200', obsP002.response?.status === 200);
assert('004: bound=false', o2?.bound === false);
assert('004: 不伪造观察值（heartRate/bloodOxygen/temperature 均为 null）',
  o2?.heartRate === null && o2?.bloodOxygen === null && o2?.temperature === null, o2);
assert('004: 提示语为"该对象暂未绑定健康守护仪"', o2?.message === '该对象暂未绑定健康守护仪', o2?.message);

// ===== DASH-NURSE-005 断言（数据过期） =====
const o3 = obsP003.response?.body;
assert('005: DEMO-P003 HTTP 200', obsP003.response?.status === 200);
assert('005: isExpired=true', o3?.isExpired === true);
assert('005: 采样时间距今 >= 30 分钟',
  o3?.observationTime && Date.now() - Date.parse(o3.observationTime) >= 30 * 60 * 1000, o3?.observationTime);

// ===== DASH-NURSE-006 断言（供数故障） =====
assert('006: scenario=error 时 bed-list 返回 503', bedListError.response?.status === 503, bedListError.response?.status);
assert('006: 错误码 SERVICE_UNAVAILABLE', bedListError.response?.body?.code === 'SERVICE_UNAVAILABLE');
assert('006: 提示语"数据加载失败"', bedListError.response?.body?.message === '数据加载失败');
assert('006: observations scenario=error 同样 503', obsError.response?.status === 503, obsError.response?.status);

// ===== DASH-NURSE-007 断言（真实空间隔离） =====
assert('007: space=real 返回 503', bedListReal.response?.status === 503, bedListReal.response?.status);
assert('007: 错误码 REAL_SOURCE_NOT_CONNECTED', bedListReal.response?.body?.code === 'REAL_SOURCE_NOT_CONNECTED');
assert('007: 真实空间不返回任何演示床位', !Array.isArray(bedListReal.response?.body?.beds));
assert('007: 演示空间床位全部 isDemo=true，无真实床位混入',
  Array.isArray(beds) && beds.every((b) => b.isDemo === true));

// ===== DASH-NURSE-008 相关（空床供数面） =====
assert('008: 空床 210 无 patientId（床位台账侧）', Array.isArray(beds) && beds.filter((b) => b.bedNumber === '210').every((b) => b.patientId === null));
assert('008: 不存在的对象返回 404 PATIENT_NOT_FOUND',
  patientUnknown.response?.status === 404 && patientUnknown.response?.body?.code === 'PATIENT_NOT_FOUND');

// ===== 离线设备对象（补充） =====
const o20 = obsP020.response?.body;
assert('补充: DEMO-P020 离线设备无观察值且提示"设备离线或数据缺失"',
  o20?.deviceStatus === 'offline' && o20?.heartRate === null && o20?.message === '设备离线或数据缺失', o20);

// ===== 落盘 =====
const hash = (s) => createHash('sha256').update(s).digest('hex');
const files = {
  'http-bed-list.json': bedList,
  'http-patient-detail.json': patientDetail,
  'http-observations.json': observations,
  'http-bed-list-real.json': bedListReal,
  'http-observations-P002.json': obsP002,
  'http-observations-P003.json': obsP003,
  'http-observations-P004.json': obsP004,
  'http-observations-P005.json': obsP005,
  'http-observations-error.json': obsError,
  'http-bed-list-error.json': bedListError,
  'http-patient-unknown.json': patientUnknown,
  'http-observations-P020.json': obsP020,
};
for (const [fname, capture] of Object.entries(files)) {
  const text = JSON.stringify(capture, null, 2);
  writeFileSync(resolve(rawDir, fname), text);
}

const summary = {
  probe: 'independent-http-audit',
  auditSession: '20261013-160101-glm-5.3-high-independent-audit',
  executedAt: new Date().toISOString(),
  baseUrl: BASE,
  total: results.length,
  passed: results.filter((r) => r.pass).length,
  failed: results.filter((r) => !r.pass).length,
  results,
};
writeFileSync(resolve(rawDir, 'http-probe-results.json'), JSON.stringify(summary, null, 2));
console.log(`HTTP probe: ${summary.passed}/${summary.total} passed, ${summary.failed} failed`);
for (const r of results.filter((x) => !x.pass)) {
  console.log('FAILED:', r.assertion, JSON.stringify(r.detail));
}
