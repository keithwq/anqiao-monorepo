/**
 * DASH-SAAS-MAP-001 只读探针。
 * 只调用 saas 已装配的 createApplication（:memory:）与公共模块方法。
 * 不写 saas 仓库，不连 1.94.51.126，不读生产库。
 * 进程退出时 close 内存库。Cookie / CSRF 不写入证据。
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const saasRoot = 'D:/Project/中科安樵/saas';
const { signDualAssessments } = await import(
  pathToFileURL(join(saasRoot, 'tests/acceptance/checkin-assessment-fixture.js')).href
);
const { createApplication } = await import(pathToFileURL(join(saasRoot, 'server/app.js')).href);

const lines = [];
function log(line) {
  const stamped = `${new Date().toISOString()} ${line}`;
  lines.push(stamped);
  console.log(stamped);
}

const TENANT = 'SIM-map-001';
const FACILITY = 'fac-map-001';
const PASSWORD = 'MapProbe2026!Pass';
const START_AT = '2026-10-14T02:00:00.000Z';

/** @type {Record<string, unknown>} */
const out = { A: null, B: null, C: null, D: null };
let exitCode = 0;

function assertOk(label, result) {
  if (!result || result.ok !== true) {
    const detail = result?.error ? `${result.error.code} ${result.error.message}` : JSON.stringify(result);
    throw new Error(`${label} failed: ${detail}`);
  }
  return result.data;
}

function redact(value) {
  return JSON.parse(
    JSON.stringify(value, (key, current) => {
      if (/cookie|csrf|password|secret|token|session/i.test(key)) return '[redacted]';
      return current;
    }),
  );
}

const appRes = createApplication({
  databasePath: ':memory:',
  accountOptions: {
    administratorHandovers: [
      {
        tenantId: TENANT,
        accountId: 'admin-map',
        groupId: 'group-map-001',
        name: '映射探针管理组',
        permissionCodes: [
          'account:manage',
          'admission:read',
          'admission:reserve',
          'admission:checkin',
          'eval:submit',
        ],
        facilityScope: [FACILITY, 'fac-map-empty'],
        requestRef: 'SIM-handover-map-001',
      },
    ],
  },
});
if (!appRes.ok) {
  log(`PROBE_ERROR createApplication ${appRes.error?.code} ${appRes.error?.message}`);
  writeFileSync(join(here, 'probes.log'), `${lines.join('\n')}\n`, 'utf8');
  process.exit(1);
}
const app = appRes.data;
const checkin = app.modules.admissionCheckin;
const account = app.modules.account;

try {
  log('setup createApplication databasePath=:memory: bind=127.0.0.1');
  assertOk('createTenant', account.createTenant({ tenantId: TENANT, name: '映射探针合成机构' }));
  assertOk(
    'createStaff',
    account.createStaff({ tenantId: TENANT, staffId: 'staff-map', displayName: '探针管理员' }),
  );
  assertOk(
    'createAccount',
    account.createAccount({
      tenantId: TENANT,
      accountId: 'admin-map',
      staffId: 'staff-map',
      loginName: 'admin-map',
    }),
  );
  assertOk(
    'initializeAdministrator',
    await account.initializeAdministratorWithCredential({
      tenantId: TENANT,
      accountId: 'admin-map',
      password: PASSWORD,
    }),
  );
  assertOk('createFacility', checkin.createFacility({ tenantId: TENANT, facilityId: FACILITY, name: '探针院区' }));
  assertOk(
    'createFloor',
    checkin.createFloor({
      tenantId: TENANT,
      facilityId: FACILITY,
      floorId: 'floor-1',
      displayNumber: '1',
    }),
  );

  const beds = [
    ['bed-occ', '01', 'vacant'],
    ['bed-vac', '02', 'vacant'],
    ['bed-res', '03', 'vacant'],
    ['bed-dis', '04', 'disabled'],
  ];
  for (const [bedId, displayNumber, availability] of beds) {
    assertOk(
      `createBed ${bedId}`,
      checkin.createBed({
        tenantId: TENANT,
        facilityId: FACILITY,
        floorId: 'floor-1',
        bedId,
        displayNumber,
        availability,
      }),
    );
  }
  log('setup beds created occupied-source=bed-occ vacant=bed-vac reserved=bed-res disabled=bed-dis');

  const elder = assertOk(
    'registerOrMatchElder',
    checkin.registerOrMatchElder({
      tenantId: TENANT,
      fullName: '探针长者甲',
      idCardType: 'ID_CARD',
      idCardNumber: '110101195001011234',
      birthDate: '1950-01-01',
    }),
  );
  const dual = signDualAssessments(app.modules.admissionAssessment, {
    tenantId: TENANT,
    profileId: elder.profileId,
    beforeStartAt: START_AT,
    operatorContext: { actorId: 'admin-map', sessionAuthVersion: 1 },
  });
  assertOk(
    'checkinElder',
    checkin.checkinElder({
      tenantId: TENANT,
      facilityId: FACILITY,
      admissionId: 'adm-map-001',
      profileId: elder.profileId,
      bedId: 'bed-occ',
      abilityAssessmentId: dual.abilityAssessmentId,
      safetyAssessmentId: dual.safetyAssessmentId,
      startAt: START_AT,
    }),
  );
  log('setup checkinElder admission=adm-map-001 bed=bed-occ status expected active');

  const reservation = assertOk(
    'createReservation',
    checkin.createReservation({
      tenantId: TENANT,
      facilityId: FACILITY,
      reservationId: 'res-map-001',
      profileId: elder.profileId,
      plannedAt: '2026-11-01T00:00:00.000Z',
    }),
  );
  assertOk(
    'reserveBed',
    checkin.reserveBed({
      tenantId: TENANT,
      reservationId: reservation.reservationId,
      bedId: 'bed-res',
      operatorId: 'admin-map',
    }),
  );
  log('setup reserveBed reservation=res-map-001 bed=bed-res availability=reserved');

  const started = await app.start(0);
  if (!started.ok) throw new Error(`start failed ${started.error?.code}`);
  const origin = `http://127.0.0.1:${started.data}`;
  log(`listen ${origin} database=:memory:`);

  const loginRes = await fetch(`${origin}/api/v1/account/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ tenantId: TENANT, loginName: 'admin-map', password: PASSWORD }),
  });
  const loginBody = await loginRes.json();
  const cookieMatch = /anqiao_session=([^;]+)/.exec(loginRes.headers.get('set-cookie') ?? '');
  if (loginRes.status !== 200 || !cookieMatch?.[1]) {
    throw new Error(`login failed status=${loginRes.status}`);
  }
  const cookie = `anqiao_session=${cookieMatch[1]}`;
  log(`login status=${loginRes.status} cookie=redacted csrf=redacted`);

  async function get(path) {
    const res = await fetch(`${origin}${path}`, { headers: { cookie } });
    const text = await res.text();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      body = { raw: text };
    }
    return {
      status: res.status,
      cacheControl: res.headers.get('cache-control'),
      requestId: res.headers.get('x-request-id'),
      body,
    };
  }

  const calls = {
    roomState: '/api/v1/admission/room-state?facilityId=' + FACILITY,
    beds: '/api/v1/admission/beds?facilityId=' + FACILITY,
    admissions: '/api/v1/admissions?facilityId=' + FACILITY,
  };

  function summarize(prefix, room, bedsRes, admissionsRes) {
    const data = room.body?.data ?? {};
    const bedRows = Array.isArray(bedsRes.body?.data) ? bedsRes.body.data : [];
    const admissionRows = Array.isArray(admissionsRes.body?.data) ? admissionsRes.body.data : [];
    const byAvailability = {};
    for (const row of bedRows) {
      byAvailability[row.availability] = (byAvailability[row.availability] ?? 0) + 1;
    }
    const activeAdmissions = admissionRows.filter((row) => row.status === 'active').length;
    const keys = data && typeof data === 'object' ? Object.keys(data) : [];
    log(
      `${prefix} room-state status=${room.status} total=${data.totalBeds} occupied=${data.occupied} vacant=${data.vacant} reserved=${data.reserved} rate=${data.occupancyRate} keys=${keys.join(',')}`,
    );
    log(
      `${prefix} beds status=${bedsRes.status} count=${bedRows.length} byAvailability=${JSON.stringify(byAvailability)}`,
    );
    log(
      `${prefix} admissions status=${admissionsRes.status} count=${admissionRows.length} active=${activeAdmissions}`,
    );
    return { byAvailability, activeAdmissions, admissionCount: admissionRows.length, bedCount: bedRows.length };
  }

  function sensitiveScan(payload) {
    const text = JSON.stringify(payload);
    const hits = [];
    for (const needle of ['探针长者甲', '110101195001011234', 'displayName', 'profileId', 'occupiedByProfileId', 'occupiedByAdmissionId', 'displayNumber']) {
      if (text.includes(needle)) hits.push(needle);
    }
    return hits;
  }

  // A: disabled 床不在分母。期望 1/1/1/3，rate=1/3。
  const roomA = await get(calls.roomState);
  const bedsA = await get(calls.beds);
  const admissionsA = await get(calls.admissions);
  const sumA = summarize('A', roomA, bedsA, admissionsA);
  out.A = redact({
    scenario: 'A normal: occupied/vacant/reserved > 0, disabled excluded from denominator',
    expected: { totalBeds: 3, occupied: 1, vacant: 1, reserved: 1, occupancyRate: 1 / 3, disabledExcluded: 1 },
    calls,
    roomState: roomA,
    beds: bedsA,
    admissions: admissionsA,
    bedAvailabilityCounts: sumA.byAvailability,
    activeAdmissionCount: sumA.activeAdmissions,
    sensitiveFieldHits: {
      roomState: sensitiveScan(roomA.body),
      beds: sensitiveScan(bedsA.body),
      admissions: sensitiveScan(admissionsA.body),
    },
  });

  // B: 把禁用床改成 vacant 后四数必须涨 1，再改回 disabled 后回到 A。
  assertOk('enable disabled bed', checkin.updateBedStatus({
    tenantId: TENANT,
    facilityId: FACILITY,
    bedId: 'bed-dis',
    availability: 'vacant',
  }));
  const roomBOn = await get(calls.roomState);
  const bedsBOn = await get(calls.beds);
  log(
    `B-control disabled->vacant room-state status=${roomBOn.status} total=${roomBOn.body?.data?.totalBeds} occupied=${roomBOn.body?.data?.occupied} vacant=${roomBOn.body?.data?.vacant} reserved=${roomBOn.body?.data?.reserved}`,
  );
  assertOk('restore disabled bed', checkin.updateBedStatus({
    tenantId: TENANT,
    facilityId: FACILITY,
    bedId: 'bed-dis',
    availability: 'disabled',
  }));
  const roomB = await get(calls.roomState);
  const bedsB = await get(calls.beds);
  const admissionsB = await get(calls.admissions);
  const sumB = summarize('B', roomB, bedsB, admissionsB);
  out.B = redact({
    scenario: 'B disabled bed excluded from totalBeds/occupied/vacant/reserved',
    controlWhenDisabledBedSetVacant: roomBOn,
    roomState: roomB,
    beds: bedsB,
    admissions: admissionsB,
    bedAvailabilityCounts: sumB.byAvailability,
    activeAdmissionCount: sumB.activeAdmissions,
  });

  // C: 零床位。另建无床院区，不改 A/B 的床。
  assertOk('create empty facility', checkin.createFacility({
    tenantId: TENANT,
    facilityId: 'fac-map-empty',
    name: '零床院区',
  }));
  assertOk('create empty floor', checkin.createFloor({
    tenantId: TENANT,
    facilityId: 'fac-map-empty',
    floorId: 'floor-empty',
    displayNumber: '0',
  }));
  const emptyCalls = {
    roomState: '/api/v1/admission/room-state?facilityId=fac-map-empty',
    beds: '/api/v1/admission/beds?facilityId=fac-map-empty',
    admissions: '/api/v1/admissions?facilityId=fac-map-empty',
  };
  const roomC = await get(emptyCalls.roomState);
  const bedsC = await get(emptyCalls.beds);
  const admissionsC = await get(emptyCalls.admissions);
  summarize('C', roomC, bedsC, admissionsC);
  out.C = redact({
    scenario: 'C zero beds: totalBeds=0 occupancyRate=null conservation holds',
    calls: emptyCalls,
    roomState: roomC,
    beds: bedsC,
    admissions: admissionsC,
  });

  // D: 无 Cookie。
  const noSession = await fetch(`${origin}/api/v1/admission/room-state?facilityId=${FACILITY}`);
  const noSessionText = await noSession.text();
  let noSessionBody;
  try {
    noSessionBody = JSON.parse(noSessionText);
  } catch {
    noSessionBody = { raw: noSessionText };
  }
  const noSessionSerialized = JSON.stringify(noSessionBody);
  const countLeak = ['totalBeds', 'occupied', 'vacant', 'reserved', 'occupancyRate'].filter((key) =>
    noSessionSerialized.includes(key),
  );
  log(
    `D no-session status=${noSession.status} code=${noSessionBody?.error?.code ?? 'none'} countKeys=${countLeak.join(',') || '0-hit'} cache=${noSession.headers.get('cache-control')}`,
  );
  out.D = redact({
    scenario: 'D no anqiao_session cookie',
    request: {
      method: 'GET',
      path: `/api/v1/admission/room-state?facilityId=${FACILITY}`,
      cookieSent: false,
    },
    status: noSession.status,
    cacheControl: noSession.headers.get('cache-control'),
    requestIdHeader: noSession.headers.get('x-request-id'),
    body: noSessionBody,
    bedCountKeysPresent: countLeak,
  });

  log('probe process exit pending after app.stop');
} catch (error) {
  exitCode = 1;
  const message = error instanceof Error ? `${error.message}\n${error.stack}` : String(error);
  log(`PROBE_ERROR ${message}`);
  out.error = message;
} finally {
  const stopped = await app.stop();
  log(`stop ok=${stopped.ok} exitCode=${exitCode}`);
  writeFileSync(join(here, 'A.json'), `${JSON.stringify(out.A, null, 2)}\n`, 'utf8');
  writeFileSync(join(here, 'B.json'), `${JSON.stringify(out.B, null, 2)}\n`, 'utf8');
  writeFileSync(join(here, 'C.json'), `${JSON.stringify(out.C, null, 2)}\n`, 'utf8');
  writeFileSync(join(here, 'D.json'), `${JSON.stringify(out.D, null, 2)}\n`, 'utf8');
  writeFileSync(join(here, 'probes.log'), `${lines.join('\n')}\n`, 'utf8');
  if (out.error) writeFileSync(join(here, 'probe-error.txt'), `${out.error}\n`, 'utf8');
}

process.exit(exitCode);
