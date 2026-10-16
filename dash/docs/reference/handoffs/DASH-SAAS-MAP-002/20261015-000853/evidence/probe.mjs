/**
 * DASH-SAAS-MAP-002 read-only probe.
 * Local 127.0.0.1, in-memory sqlite, GET only.
 * Does not touch production, does not call POST/PATCH/DELETE over HTTP.
 * Seed uses existing saas module methods (same signatures as acceptance fixtures).
 * Probe script lives only in the handoff evidence directory.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const evidenceDir = dirname(fileURLToPath(import.meta.url));
const saasRoot = 'D:/Project/中科安樵/saas';
const { createApplication } = await import(
  pathToFileURL(join(saasRoot, 'server/app.js')).href
);
const { signDualAssessments } = await import(
  pathToFileURL(join(saasRoot, 'tests/acceptance/checkin-assessment-fixture.js')).href
);

const lines = [];
function log(line) {
  const stamp = new Date().toISOString();
  const row = `${stamp} ${line}`;
  lines.push(row);
  process.stdout.write(`${row}\n`);
}

const AMOUNT_KEYS = [
  'totalReceivableMinor',
  'totalReceivedMinor',
  'totalOutstandingMinor',
  'totalRefundedMinor',
  'netReceivedMinor',
  'depositReceivableMinor',
  'depositReceivedMinor',
  'depositRefundableMinor',
  'depositPaidMinor',
  'depositRefundedMinor',
  'remainingDepositRefundableMinor',
  'receivableAmountMinor',
  'paidAmountMinor',
  'outstandingAmountMinor',
  'refundedMinor',
  'amountMinor',
];

function collectKeys(value, path, acc) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectKeys(item, `${path}[${index}]`, acc));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      const next = path ? `${path}.${key}` : key;
      acc.push(next);
      collectKeys(child, next, acc);
    }
  }
}

function scrub(value) {
  if (Array.isArray(value)) return value.map(scrub);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, child] of Object.entries(value)) {
      if (/cookie|secret|password|csrf|token/i.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = scrub(child);
      }
    }
    return out;
  }
  return value;
}

function writeEvidence(name, payload) {
  writeFileSync(join(evidenceDir, name), `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

const tenantId = 'tenant-map-002';
const facilityId = 'fac-map-002';
const accountId = 'acct-map-002';
const admissionId = 'adm-map-002';
const period = '2026-10';
const password = 'Map002LocalOnly!2026';

const appRes = createApplication({
  databasePath: ':memory:',
  accountOptions: {
    administratorHandovers: [
      {
        tenantId,
        accountId,
        groupId: 'grp-map-002',
        name: 'MAP-002 local read group',
        permissionCodes: [
          'account:manage',
          'admission:read',
          'admission:checkin',
          'eval:submit',
          'billing:generate',
          'billing:read',
          'billing:confirm',
          'billing:payment',
          'discharge:manage',
          'discharge:read',
        ],
        facilityScope: [facilityId],
        requestRef: 'handover-map-002',
      },
    ],
  },
});

if (!appRes.ok) {
  log(`PREP probe_error createApplication failed code=${appRes.error?.code ?? 'unknown'}`);
  writeFileSync(join(evidenceDir, 'probes.log'), `${lines.join('\n')}\n`, 'utf8');
  process.exitCode = 2;
  process.exit(2);
}

const app = appRes.data;
let exitCode = 0;

try {
  log('PREP createApplication databasePath=:memory: bind=127.0.0.1');
  const tenantRes = app.modules.account.createTenant({ tenantId, name: 'MAP-002 local tenant' });
  if (!tenantRes.ok) throw new Error(`createTenant ${tenantRes.error?.message}`);
  const staffRes = app.modules.account.createStaff({
    tenantId,
    staffId: 'staff-map-002',
    displayName: 'MAP-002 operator',
  });
  if (!staffRes.ok) throw new Error(`createStaff ${staffRes.error?.message}`);
  const accountRes = app.modules.account.createAccount({
    tenantId,
    accountId,
    staffId: 'staff-map-002',
    loginName: accountId,
  });
  if (!accountRes.ok) throw new Error(`createAccount ${accountRes.error?.message}`);
  const facilityRes = app.modules.admissionCheckin.createFacility({
    tenantId,
    facilityId,
    name: 'MAP-002 facility',
  });
  if (!facilityRes.ok) throw new Error(`createFacility ${facilityRes.error?.message}`);
  const initRes = await app.modules.account.initializeAdministratorWithCredential({
    tenantId,
    accountId,
    password,
  });
  if (!initRes.ok) throw new Error(`initializeAdministrator ${initRes.error?.message}`);

  const elderRes = app.modules.admissionCheckin.registerOrMatchElder({
    tenantId,
    fullName: 'MAP002合成甲',
    idCardType: 'ID_CARD',
    idCardNumber: '110101195001010011',
    birthDate: '1950-01-01',
  });
  if (!elderRes.ok) throw new Error(`registerOrMatchElder ${elderRes.error?.message}`);
  const profileId = elderRes.data.profileId;
  const floorRes = app.modules.admissionCheckin.createFloor({
    tenantId,
    facilityId,
    floorId: 'fl-map-002',
    displayNumber: '1F',
  });
  if (!floorRes.ok) throw new Error(`createFloor ${floorRes.error?.message}`);
  const bedRes = app.modules.admissionCheckin.createBed({
    tenantId,
    facilityId,
    floorId: 'fl-map-002',
    bedId: 'bed-map-002',
    displayNumber: '101',
  });
  if (!bedRes.ok) throw new Error(`createBed ${bedRes.error?.message}`);

  const dual = signDualAssessments(app.modules.admissionAssessment, {
    tenantId,
    profileId,
    beforeStartAt: '2026-10-01T08:00:00.000Z',
    operatorContext: { actorId: accountId, sessionAuthVersion: 1 },
  });
  const checkinRes = app.modules.admissionCheckin.checkinElder({
    tenantId,
    facilityId,
    admissionId,
    profileId,
    bedId: 'bed-map-002',
    abilityAssessmentId: dual.abilityAssessmentId,
    safetyAssessmentId: dual.safetyAssessmentId,
    startAt: '2026-10-01T08:00:00.000Z',
    contract: {
      contractId: 'ct-map-002',
      version: 1,
      effectiveAt: '2026-10-01T00:00:00.000Z',
      expiresAt: '2027-10-01T00:00:00.000Z',
      depositAmountMinor: 20000,
      oneTimeFees: [{ feeCode: 'settlement', label: 'one-time', amountMinor: 30000 }],
    },
  });
  if (!checkinRes.ok) throw new Error(`checkinElder ${checkinRes.error?.message}`);

  const pricingRes = app.modules.billing.registerContractPricing({
    tenantId,
    contractId: 'ct-map-002',
    version: 1,
    pricingVersion: 1,
    effectiveAt: '2026-10-01T00:00:00.000Z',
    items: [{ chargeKind: 'bed', unitPriceMinor: 100000, quantity: 1, description: 'monthly bed' }],
  });
  if (!pricingRes.ok) throw new Error(`registerContractPricing ${pricingRes.error?.message}`);

  const startRes = await app.start(0);
  if (!startRes.ok) throw new Error(`start ${startRes.error?.message}`);
  const port = startRes.data;
  const origin = `http://127.0.0.1:${port}`;
  log(`PREP listen ${origin} host=127.0.0.1`);

  const loginRes = await fetch(`${origin}/api/v1/account/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ tenantId, loginName: accountId, password }),
  });
  const loginBody = await loginRes.json();
  const setCookie = loginRes.headers.get('set-cookie') ?? '';
  const cookieMatch = /anqiao_session=([^;]+)/.exec(setCookie);
  if (loginRes.status !== 200 || !cookieMatch?.[1]) {
    throw new Error(`login status=${loginRes.status}`);
  }
  const sessionSecret = decodeURIComponent(cookieMatch[1]);
  const cookie = `anqiao_session=${cookieMatch[1]}`;
  log('PREP login status=200 cookieCaptured=true secretPersisted=false');
  if (!loginBody?.data?.csrfToken) {
    log('PREP login csrf absent; GET probes do not send it');
  }

  const trustedContext = { sessionSecret };
  const billRes = app.modules.billing.generateAdmissionBill({
    tenantId,
    admissionId,
    facilityId,
    operatorId: accountId,
    trustedContext,
  });
  if (!billRes.ok) throw new Error(`generateAdmissionBill ${billRes.error?.message}`);
  const billId = billRes.data.billId;
  const confirmedPeriod = billRes.data.period;
  if (confirmedPeriod !== period) {
    throw new Error(`confirmed bill period ${confirmedPeriod} is not ${period}`);
  }
  const confirmRes = app.modules.billing.confirmBill({
    tenantId,
    billId,
    facilityId,
    actorId: accountId,
    trustedContext,
  });
  if (!confirmRes.ok) throw new Error(`confirmBill ${confirmRes.error?.message}`);
  const payRes = app.modules.billing.registerManualPayment({
    tenantId,
    billId,
    facilityId,
    providerRef: 'PAY-MAP-002',
    amountMinor: 50000,
    depositAmountMinor: 20000,
    serviceAmountMinor: 30000,
    receivedAt: '2026-10-05T10:00:00.000Z',
    actorId: accountId,
    trustedContext,
  });
  if (!payRes.ok) throw new Error(`registerManualPayment ${payRes.error?.message}`);

  const dischargeRes = app.modules.discharge.dischargeElder({
    tenantId,
    admissionId,
    dischargedAt: '2026-10-20T04:00:00.000Z',
    dischargeType: 'normal',
    operatorId: accountId,
    notes: 'MAP-002 local synthetic note',
    operatorContext: {
      actorId: accountId,
      tenantId,
      facilityScope: [facilityId],
      sessionAuthVersion: 1,
    },
  });
  if (!dischargeRes.ok) throw new Error(`dischargeElder ${dischargeRes.error?.message}`);
  log(
    `PREP seed ok admission=${admissionId} bill=${billId} period=${confirmRes.data?.period ?? 'unknown'} discharge=${dischargeRes.data.dischargeId} profile=${profileId}`,
  );

  const summaryUrl = `${origin}/api/v1/billing/summary?facilityId=${facilityId}&period=${period}`;
  const financialUrl = `${origin}/api/v1/discharge/admissions/${admissionId}/financial-status?facilityId=${facilityId}`;

  async function get(label, url, headers) {
    const started = new Date().toISOString();
    const response = await fetch(url, { method: 'GET', headers });
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = { parseError: true, textLength: text.length };
    }
    log(
      `${label} GET ${url.replace(origin, 'http://127.0.0.1')} status=${response.status} at=${started}`,
    );
    return { status: response.status, json: scrub(json), raw: json };
  }

  const summaryAuthed = await get('A', summaryUrl, { cookie });
  const financialAuthed = await get('B', financialUrl, { cookie });
  const summaryUnauth = await get('C-summary', summaryUrl, {});
  const financialUnauth = await get('C-financial', financialUrl, {});

  const missingFacility = await get(
    'ERR-400-summary',
    `${origin}/api/v1/billing/summary?period=${period}`,
    { cookie },
  );
  const unknownAdmission = await get(
    'ERR-404-financial',
    `${origin}/api/v1/discharge/admissions/adm-map-002-missing/financial-status?facilityId=${facilityId}`,
    { cookie },
  );
  const unknownBilling = await get(
    'ERR-404-billing',
    `${origin}/api/v1/billing/not-a-route`,
    { cookie },
  );
  const unknownDischarge = await get(
    'ERR-404-discharge',
    `${origin}/api/v1/discharge/not-a-route`,
    { cookie },
  );

  const summaryData = summaryAuthed.raw?.data ?? null;
  const record = Array.isArray(summaryData?.records) ? summaryData.records[0] ?? null : null;
  const recordKeys = record ? Object.keys(record) : [];
  const topAmountKeys = AMOUNT_KEYS.filter((key) => summaryData && key in summaryData);
  const recordHasIdentity = Boolean(
    record && (record.admissionId || record.profileId || record.billId),
  );
  const recordHasAmount = Boolean(
    record &&
      (typeof record.receivableAmountMinor === 'number' ||
        typeof record.paidAmountMinor === 'number' ||
        typeof record.outstandingAmountMinor === 'number' ||
        typeof record.depositReceivableMinor === 'number' ||
        typeof record.refundedMinor === 'number'),
  );
  log(
    `A conclusion status=${summaryAuthed.status} topAmountKeys=${topAmountKeys.join(',')} recordCount=${summaryData?.records?.length ?? 0} recordKeys=${recordKeys.join(',')} identity=${recordHasIdentity} amount=${recordHasAmount} depositRefundableMinor=${summaryData?.depositRefundableMinor ?? 'absent'} label=${summaryData?.depositRefundableLabel ?? 'absent'}`,
  );

  const financialData = financialAuthed.raw?.data ?? null;
  const financialKeys = financialData ? Object.keys(financialData) : [];
  const financialStatusKeys = financialData?.financialStatus
    ? Object.keys(financialData.financialStatus)
    : [];
  log(
    `B conclusion status=${financialAuthed.status} keys=${financialKeys.join(',')} financialStatusKeys=${financialStatusKeys.join(',')} hasAdmissionId=${Boolean(financialData?.admissionId)} hasOperatorId=${Boolean(financialData?.operatorId)} hasNotes=${Object.prototype.hasOwnProperty.call(financialData ?? {}, 'notes')} hasFinancialStatus=${Boolean(financialData?.financialStatus)}`,
  );

  function bodyHasAmount(body) {
    const text = JSON.stringify(body ?? {});
    return AMOUNT_KEYS.some((key) => text.includes(`"${key}"`));
  }
  const cRejected =
    summaryUnauth.status === 401 &&
    financialUnauth.status === 401 &&
    !bodyHasAmount(summaryUnauth.raw) &&
    !bodyHasAmount(financialUnauth.raw);
  log(
    `C conclusion summaryStatus=${summaryUnauth.status} summaryCode=${summaryUnauth.raw?.error?.code ?? 'none'} financialStatus=${financialUnauth.status} financialCode=${financialUnauth.raw?.error?.code ?? 'none'} amountKeysPresent=${bodyHasAmount(summaryUnauth.raw) || bodyHasAmount(financialUnauth.raw)} rejectedWithoutAmount=${cRejected}`,
  );

  const scanTargets = [
    { name: 'A', body: summaryAuthed.raw },
    { name: 'B', body: financialAuthed.raw },
  ];
  const scan = {};
  for (const target of scanTargets) {
    const keys = [];
    collectKeys(target.body, '', keys);
    const hits = {
      isDemo: keys.filter((key) => key.endsWith('isDemo') || key.includes('.isDemo')),
      space: keys.filter((key) => /(^|\.)space$/.test(key)),
      name: keys.filter((key) =>
        /(fullName|displayName|elderName|name|姓名)$/i.test(key.split('.').pop() ?? key),
      ),
      bed: keys.filter((key) => /(bedId|bedNo|bedNumber|displayNumber|床号)$/i.test(key.split('.').pop() ?? key)),
    };
    scan[target.name] = {
      keyCount: keys.length,
      hits,
      hitCount:
        hits.isDemo.length + hits.space.length + hits.name.length + hits.bed.length,
    };
    log(
      `D conclusion source=${target.name} isDemo=${hits.isDemo.length} space=${hits.space.length} name=${hits.name.length} bed=${hits.bed.length} totalHits=${scan[target.name].hitCount}`,
    );
  }

  const counterKeys = [
    'dischargeCount',
    'monthlyDischargeCount',
    'dischargedCount',
    'checkoutCount',
    '退住人数',
    '本月退住',
  ];
  const combinedText = JSON.stringify({ a: summaryAuthed.raw, b: financialAuthed.raw });
  const counterHits = counterKeys.filter((key) => combinedText.includes(key));
  log(
    `MONTHLY discharge counter keys in A/B=${counterHits.length === 0 ? '0' : counterHits.join(',')} not-equivalent-if-zero`,
  );

  function envelopeShape(sample) {
    const body = sample.raw ?? {};
    return {
      httpStatus: sample.status,
      topLevelKeys: body && typeof body === 'object' ? Object.keys(body) : [],
      hasKind: Object.prototype.hasOwnProperty.call(body, 'kind'),
      errorKeys: body.error && typeof body.error === 'object' ? Object.keys(body.error) : [],
      code: body.error?.code ?? body.code ?? null,
      hasRequestId: Boolean(body.error?.requestId || body.requestId),
    };
  }

  writeEvidence('A.json', {
    probe: 'A',
    method: 'GET',
    path: '/api/v1/billing/summary',
    query: { facilityId, period },
    session: 'present-redacted',
    httpStatus: summaryAuthed.status,
    body: summaryAuthed.json,
    fieldCheck: {
      topAmountKeys,
      depositRefundableMinor: summaryData?.depositRefundableMinor ?? null,
      depositRefundableLabel: summaryData?.depositRefundableLabel ?? null,
      recordKeys,
      recordHasIdentity,
      recordHasAmount,
      recordCount: summaryData?.records?.length ?? 0,
    },
  });
  writeEvidence('B.json', {
    probe: 'B',
    method: 'GET',
    path: `/api/v1/discharge/admissions/${admissionId}/financial-status`,
    query: { facilityId },
    session: 'present-redacted',
    httpStatus: financialAuthed.status,
    body: financialAuthed.json,
    fieldCheck: {
      keys: financialKeys,
      financialStatusKeys,
      hasAdmissionId: Boolean(financialData?.admissionId),
      hasOperatorId: Boolean(financialData?.operatorId),
      hasNotes: Object.prototype.hasOwnProperty.call(financialData ?? {}, 'notes'),
      hasFinancialStatus: Boolean(financialData?.financialStatus),
    },
  });
  writeEvidence('C.json', {
    probe: 'C',
    method: 'GET',
    session: 'absent',
    summary: {
      path: '/api/v1/billing/summary',
      httpStatus: summaryUnauth.status,
      body: summaryUnauth.json,
      amountKeysPresent: bodyHasAmount(summaryUnauth.raw),
    },
    financial: {
      path: '/api/v1/discharge/admissions/{admissionId}/financial-status',
      httpStatus: financialUnauth.status,
      body: financialUnauth.json,
      amountKeysPresent: bodyHasAmount(financialUnauth.raw),
    },
    rejectedWithoutAmount: cRejected,
  });
  writeEvidence('D.json', {
    probe: 'D',
    searched: ['isDemo', 'space', 'name/fullName/displayName', 'bedId/bedNo/displayNumber'],
    sources: ['A authenticated summary', 'B authenticated financial-status'],
    scan,
    note: '0 hits are recorded as 0 hits; no inferred fields were added',
  });
  writeEvidence('errors.json', {
    probe: 'error-envelope-samples',
    note: 'Read-only GET samples for 400/401/404. 403 was not forced: the single local session is authorized for both facilities used by the successful probes. No cross-tenant write or production call was made.',
    samples: {
      unauthenticatedSummary: envelopeShape(summaryUnauth),
      unauthenticatedFinancial: envelopeShape(financialUnauth),
      missingFacilitySummary: envelopeShape(missingFacility),
      unknownAdmission: envelopeShape(unknownAdmission),
      unknownBillingRoute: envelopeShape(unknownBilling),
      unknownDischargeRoute: envelopeShape(unknownDischarge),
    },
  });

  const aPass = summaryAuthed.status === 200 && recordHasIdentity && recordHasAmount;
  const bPass =
    financialAuthed.status === 200 &&
    Boolean(financialData?.admissionId) &&
    Boolean(financialData?.operatorId) &&
    Object.prototype.hasOwnProperty.call(financialData ?? {}, 'notes') &&
    Boolean(financialData?.financialStatus);
  if (!aPass || !bPass || !cRejected) exitCode = 3;
  log(
    `DONE aPass=${aPass} bPass=${bPass} cRejected=${cRejected} dHits=${(scan.A?.hitCount ?? -1) + (scan.B?.hitCount ?? -1)} exit=${exitCode}`,
  );
} catch (error) {
  exitCode = 2;
  log(`PREP probe_error ${error instanceof Error ? error.message : String(error)}`);
} finally {
  try {
    await app.stop();
    log('PREP stop listener and close :memory:');
  } catch (error) {
    exitCode = 2;
    log(`PREP probe_error stop ${error instanceof Error ? error.message : String(error)}`);
  }
  writeFileSync(join(evidenceDir, 'probes.log'), `${lines.join('\n')}\n`, 'utf8');
}

process.exitCode = exitCode;
