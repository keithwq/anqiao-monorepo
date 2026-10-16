// DASH-MOCK-SWITCH-001 验收用例（实施包新增；覆盖 DASH-SWITCH-002~011 共 10 项验收）。
// 口径源：docs/spec/perspective-switch.md v1.2（参数已冻结）、docs/spec/error-protocol.md v1.0、
//         docs/spec/mock-backend-phase1.md §3.1、docs/engineering/task-packages/DASH-MOCK-SWITCH-001.md
// 说明：本文件 10 个 `it` 一一对应 10 个验收编号（每个用例名以编号开头）。
//       时间全部通过 Mock 的 `now` 注入点固定，避免依赖真实时钟与计时器。
import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildSwitchContextHeaders,
  clearSwitchContext,
  CONTEXT_VALIDITY_MS,
  createResponseSequenceGate,
  createSwitchRequestId,
  DEFAULT_DIMENSION,
  describeInstitutionSwitchPolicy,
  getMockSwitchStorageKind,
  getMockSwitchStorageSnapshot,
  getStoredSwitchContext,
  getSwitchRateLimitState,
  guardDimensionRoute,
  HALL_ROUTE_PREFIX,
  isDimensionSwitchAvailableForRoute,
  MOCK_SWITCH_BOUNDARY,
  MOCK_SWITCH_PASSWORD,
  MOCK_SWITCH_STORAGE_KEYS,
  NURSE_ROUTE_PREFIX,
  presentSwitchFailure,
  RATE_LIMIT_COOLDOWN_SECONDS,
  RATE_LIMIT_MAX_ATTEMPTS,
  RATE_LIMIT_WINDOW_MS,
  readSwitchContext,
  resetMockSwitchState,
  resolveSwitchHttpStatus,
  SWITCH_CONTEXT_EXPIRED_MESSAGE,
  SWITCH_CONTEXT_HEADER,
  switchDimension,
  toErrorProtocolBody,
  type DimensionRouteDecision,
  type DimensionRouteDenial,
  type SwitchDimensionFailure,
  type SwitchDimensionResponse,
  type SwitchDimensionSuccess,
} from './mock-switch.ts';

/** 固定基准时间（+08:00），使所有断言与真实时钟无关。 */
const T0 = Date.parse('2026-10-17T01:00:00.000+08:00');

function expectSuccess(response: SwitchDimensionResponse): SwitchDimensionSuccess {
  expect(response.success).toBe(true);
  if (!response.success) {
    throw new Error(`期望成功响应，实际错误码：${response.error}`);
  }
  return response;
}

function expectFailure(response: SwitchDimensionResponse): SwitchDimensionFailure {
  expect(response.success).toBe(false);
  if (response.success) {
    throw new Error('期望失败响应，实际返回成功');
  }
  return response;
}

function expectDenied(decision: DimensionRouteDecision): DimensionRouteDenial {
  expect(decision.allowed).toBe(false);
  if (decision.allowed) {
    throw new Error('期望拒绝访问，实际放行');
  }
  return decision;
}

describe('DASH-MOCK-SWITCH-001 维度切换 Mock 验收（DASH-SWITCH-002~011）', () => {
  beforeEach(() => {
    resetMockSwitchState();
  });

  it('DASH-SWITCH-002 正确密码切换到目标维度，双向切换均须再次输入密码', async () => {
    // 用例 1（任务包 §五）：成功切换到设备维度
    const toDevice = expectSuccess(
      await switchDimension({
        targetDimension: 'device',
        password: 'demo123',
        deviceToken: 'device-token-001',
        institutionId: 'inst-001',
        now: T0,
      })
    );

    expect(toDevice.contextId).toMatch(/^ctx-\d+-[a-z0-9]+$/);
    expect(toDevice.contextId.startsWith(`ctx-${T0}-`)).toBe(true);
    expect(toDevice.dimension).toBe('device');
    expect(toDevice.expiresAt).toBe(new Date(T0 + CONTEXT_VALIDITY_MS).toISOString());
    expect(new Date(toDevice.expiresAt).getTime()).toBeGreaterThan(Date.now());

    // 成功后才建立上下文，且上下文绑定目标维度
    const context = readSwitchContext(T0);
    expect(context.active).toBe(true);
    expect(context.dimension).toBe('device');
    expect(context.contextId).toBe(toDevice.contextId);

    // 用例 5（任务包 §五）：切回机构运营维度同样必须再次提交密码
    const toOperations = expectSuccess(
      await switchDimension({
        targetDimension: 'operations',
        password: 'demo123',
        deviceToken: 'device-token-001',
        institutionId: 'inst-001',
        now: T0 + 1_000,
      })
    );
    expect(toOperations.dimension).toBe('operations');
    expect(toOperations.contextId).not.toBe(toDevice.contextId);
    expect(readSwitchContext(T0 + 1_000).dimension).toBe('operations');
  });

  it('DASH-SWITCH-003 密码错误返回 SWITCH_PASSWORD_INVALID，保持原维度且不泄漏密码', async () => {
    // 先建立设备维度上下文（原维度）
    const device = expectSuccess(
      await switchDimension({
        targetDimension: 'device',
        password: MOCK_SWITCH_PASSWORD,
        deviceToken: 'device-token-001',
        institutionId: 'inst-002',
        now: T0,
      })
    );

    // 用例 2（任务包 §五）：错误密码
    const invalid = expectFailure(
      await switchDimension({
        targetDimension: 'operations',
        password: 'wrong-password',
        deviceToken: 'device-token-001',
        institutionId: 'inst-002',
        now: T0 + 1_000,
      })
    );

    expect(invalid.error).toBe('SWITCH_PASSWORD_INVALID');
    expect(invalid.message).toContain('密码错误');
    expect(resolveSwitchHttpStatus(invalid)).toBe(403);
    expect(invalid.retryAfterSeconds).toBeUndefined();
    expect(invalid).not.toHaveProperty('contextId');

    // error-protocol §二：错误体结构（code 与 error 同源，requestId 可追踪）
    expect(toErrorProtocolBody(invalid)).toEqual({
      kind: 'error',
      code: 'SWITCH_PASSWORD_INVALID',
      message: invalid.message,
      requestId: invalid.requestId,
      retryAfterSeconds: null,
    });

    // 密码不出现在响应中（SPEC line 48：密码不进日志/响应）
    expect(JSON.stringify(invalid)).not.toContain('wrong-password');
    expect(JSON.stringify(invalid)).not.toContain(MOCK_SWITCH_PASSWORD);

    // 当前维度不变：原设备维度上下文仍在，目标投影不返回
    const contextAfterFailure = readSwitchContext(T0 + 1_000);
    expect(contextAfterFailure.dimension).toBe('device');
    expect(contextAfterFailure.contextId).toBe(device.contextId);
    expect(guardDimensionRoute({ targetDimension: 'device', now: T0 + 1_000 }).allowed).toBe(true);
    // 反向切换（回机构运营）每次都要密码，由 switchDimension 校验保证；
    // 默认维度属初始/回落状态，守卫无需上下文即可放行（SPEC line 59）。
    expect(DEFAULT_DIMENSION).toBe('operations');
    expect(guardDimensionRoute({ targetDimension: DEFAULT_DIMENSION, now: T0 + 1_000 }).allowed).toBe(true);
  });

  it('DASH-SWITCH-003 5 次错误触发限流：第 6 次起 429 RATE_LIMITED，retryAfterSeconds 300，冷却期持续拒绝', async () => {
    const institutionId = 'inst-003-limit';
    const base = T0;
    const params = {
      targetDimension: 'device' as const,
      password: 'wrong-password',
      deviceToken: 'device-token-001',
      institutionId,
    };

    // 用例 3（任务包 §五）：前 5 次为密码错误
    for (let i = 0; i < RATE_LIMIT_MAX_ATTEMPTS; i += 1) {
      const response = await switchDimension({ ...params, now: base + i });
      expect(expectFailure(response).error).toBe('SWITCH_PASSWORD_INVALID');
    }
    expect(getSwitchRateLimitState(institutionId, base + 4).count).toBe(RATE_LIMIT_MAX_ATTEMPTS);

    // 第 6 次触发限流
    const limited = expectFailure(await switchDimension({ ...params, now: base + 10 }));
    expect(limited.error).toBe('RATE_LIMITED');
    expect(limited.retryAfterSeconds).toBe(RATE_LIMIT_COOLDOWN_SECONDS);
    expect(limited.message).toContain('5 分钟');
    expect(resolveSwitchHttpStatus(limited)).toBe(429);
    expect(toErrorProtocolBody(limited).retryAfterSeconds).toBe(RATE_LIMIT_COOLDOWN_SECONDS);

    // 冷却起点＝最后一次错误 + 300 秒（SPEC line 55）
    const lockedState = getSwitchRateLimitState(institutionId, base + 10);
    expect(lockedState.lockedUntil).toBe(new Date(base + 4 + RATE_LIMIT_COOLDOWN_SECONDS * 1000).toISOString());

    // 冷却期内持续拒绝：正确密码也被拒绝，且剩余时间递减
    const duringCooldown = expectFailure(
      await switchDimension({ ...params, password: MOCK_SWITCH_PASSWORD, now: base + 60_000 })
    );
    expect(duringCooldown.error).toBe('RATE_LIMITED');
    expect(duringCooldown.retryAfterSeconds).toBe(
      getSwitchRateLimitState(institutionId, base + 60_000).retryAfterSeconds
    );
    expect(duringCooldown.retryAfterSeconds).toBeGreaterThan(0);
    expect(duringCooldown.retryAfterSeconds).toBeLessThan(RATE_LIMIT_COOLDOWN_SECONDS);

    // 冷却期结束：计数与锁定重置（SPEC line 55「5 分钟后重置计数」）
    const cooldownEnd = base + 4 + RATE_LIMIT_COOLDOWN_SECONDS * 1000;
    expect(getSwitchRateLimitState(institutionId, cooldownEnd).count).toBe(0);
    expect(getSwitchRateLimitState(institutionId, cooldownEnd).lockedUntil).toBeNull();
    const afterCooldown = expectSuccess(
      await switchDimension({ ...params, password: MOCK_SWITCH_PASSWORD, now: cooldownEnd })
    );
    expect(afterCooldown.dimension).toBe('device');

    // 5 分钟窗口外的错误不再累计（滑动窗口从最后一次错误计时）
    const windowInstitutionId = 'inst-003-window';
    for (let i = 0; i < RATE_LIMIT_MAX_ATTEMPTS - 1; i += 1) {
      await switchDimension({ ...params, institutionId: windowInstitutionId, now: base + i });
    }
    expect(getSwitchRateLimitState(windowInstitutionId, base + 3).count).toBe(RATE_LIMIT_MAX_ATTEMPTS - 1);
    const afterWindow = base + 3 + RATE_LIMIT_WINDOW_MS + 1;
    const outsideWindow = expectFailure(
      await switchDimension({ ...params, institutionId: windowInstitutionId, now: afterWindow })
    );
    expect(outsideWindow.error).toBe('SWITCH_PASSWORD_INVALID');
    expect(getSwitchRateLimitState(windowInstitutionId, afterWindow).count).toBe(1);
  });

  it('DASH-SWITCH-004 未完成密码校验不得访问目标维度（守卫检查持久化上下文）', async () => {
    // 直接改 URL/客户端状态请求目标维度：403 SWITCH_PASSWORD_REQUIRED
    const denied = expectDenied(
      guardDimensionRoute({ targetDimension: 'device', now: T0, requestId: 'req-guard-1' })
    );
    expect(denied.error).toBe('SWITCH_PASSWORD_REQUIRED');
    expect(denied.httpStatus).toBe(403);
    expect(denied.defaultDimension).toBe(DEFAULT_DIMENSION);
    expect(denied.contextId).toBeNull();
    expect(denied.requestId).toBe('req-guard-1');
    expect(resolveSwitchHttpStatus(denied)).toBe(403);
    expect(toErrorProtocolBody(denied).code).toBe('SWITCH_PASSWORD_REQUIRED');

    // 校验通过后放行
    expectSuccess(
      await switchDimension({
        targetDimension: 'device',
        password: MOCK_SWITCH_PASSWORD,
        deviceToken: 'device-token-001',
        institutionId: 'inst-004',
        now: T0,
      })
    );
    const allowed = guardDimensionRoute({ targetDimension: 'device', now: T0 + 1 });
    expect(allowed.allowed).toBe(true);
    if (!allowed.allowed) {
      throw new Error('期望放行');
    }
    expect(allowed.reason).toBe('switch-context-active');
    expect(allowed.dimension).toBe('device');

    // 守卫读取的是持久化上下文：清除后立即回到未授权（不是「只隐藏按钮」）
    clearSwitchContext();
    expect(expectDenied(guardDimensionRoute({ targetDimension: 'device', now: T0 + 2 })).error).toBe(
      'SWITCH_PASSWORD_REQUIRED'
    );

    // 上下文绑定单一维度：机构运营上下文不能打开设备维度
    expectSuccess(
      await switchDimension({
        targetDimension: 'operations',
        password: MOCK_SWITCH_PASSWORD,
        deviceToken: 'device-token-001',
        institutionId: 'inst-004',
        now: T0 + 3,
      })
    );
    expect(expectDenied(guardDimensionRoute({ targetDimension: 'device', now: T0 + 4 })).error).toBe(
      'SWITCH_PASSWORD_REQUIRED'
    );

    // 默认维度（机构运营）属初始/回落状态，无需切换上下文即可访问（SPEC line 59）
    expect(guardDimensionRoute({ targetDimension: DEFAULT_DIMENSION, now: T0 + 5 }).allowed).toBe(true);

    // Mock 边界：本守卫不构成后端防护（路由与接口防护真实后端责任）
    expect(MOCK_SWITCH_BOUNDARY.enforcesBackendRouteProtection).toBe(false);
  });

  it('DASH-SWITCH-005 每次成功返回唯一 contextId，并由 X-Switch-Context-Id 携带', async () => {
    const first = expectSuccess(
      await switchDimension({
        targetDimension: 'device',
        password: MOCK_SWITCH_PASSWORD,
        deviceToken: 'device-token-001',
        institutionId: 'inst-005',
        requestId: 'req-a',
        now: T0,
      })
    );
    const second = expectSuccess(
      await switchDimension({
        targetDimension: 'operations',
        password: MOCK_SWITCH_PASSWORD,
        deviceToken: 'device-token-001',
        institutionId: 'inst-005',
        requestId: 'req-b',
        now: T0 + 1,
      })
    );

    // 唯一性（防重放基础）
    expect(first.contextId).not.toBe(second.contextId);
    expect(first.contextId).toMatch(/^ctx-\d+-[a-z0-9]+$/);
    expect(second.contextId).toMatch(/^ctx-\d+-[a-z0-9]+$/);

    // 后续请求携带上下文（任务包 §4.5 冻结 header 名）
    expect(buildSwitchContextHeaders(second.contextId)).toEqual({
      [SWITCH_CONTEXT_HEADER]: second.contextId,
    });
    expect(SWITCH_CONTEXT_HEADER).toBe('X-Switch-Context-Id');

    // 仅有最新上下文生效；requestId 原样回传（可追踪）
    expect(getStoredSwitchContext(T0 + 1)?.contextId).toBe(second.contextId);
    expect(first.requestId).toBe('req-a');
    expect(second.requestId).toBe('req-b');

    // 未传 requestId 时 Mock 生成唯一请求标识
    const generated = expectSuccess(
      await switchDimension({
        targetDimension: 'device',
        password: MOCK_SWITCH_PASSWORD,
        deviceToken: 'device-token-001',
        institutionId: 'inst-005',
        now: T0 + 2,
      })
    );
    expect(generated.requestId).toMatch(/^switch-req-\d+-[a-z0-9]+$/);
    expect(createSwitchRequestId(T0)).toMatch(/^switch-req-\d+-[a-z0-9]+$/);

    // Mock 边界：不验证上下文真实性/跨会话重放（真实后端责任）
    expect(MOCK_SWITCH_BOUNDARY.verifiesContextReplay).toBe(false);
  });

  it('DASH-SWITCH-006 上下文 120 分钟到期：清除存储、回落机构运营并提示重新切换', async () => {
    const institutionId = 'inst-006-expire';
    const success = expectSuccess(
      await switchDimension({
        targetDimension: 'device',
        password: MOCK_SWITCH_PASSWORD,
        deviceToken: 'device-token-001',
        institutionId,
        now: T0,
      })
    );
    expect(success.expiresAt).toBe(new Date(T0 + CONTEXT_VALIDITY_MS).toISOString());

    // 到期前 1ms 仍有效
    expect(guardDimensionRoute({ targetDimension: 'device', now: T0 + CONTEXT_VALIDITY_MS - 1 }).allowed).toBe(true);

    // 到期：快照清除上下文并回落默认维度
    const snapshot = readSwitchContext(T0 + CONTEXT_VALIDITY_MS);
    expect(snapshot.active).toBe(false);
    expect(snapshot.expired).toBe(true);
    expect(snapshot.contextId).toBeNull();
    expect(snapshot.dimension).toBe(DEFAULT_DIMENSION);
    expect(snapshot.message).toBe(SWITCH_CONTEXT_EXPIRED_MESSAGE);
    expect(getStoredSwitchContext(T0 + CONTEXT_VALIDITY_MS)).toBeNull();
    expect(getMockSwitchStorageSnapshot()).not.toHaveProperty(MOCK_SWITCH_STORAGE_KEYS.contextId);

    // 到期后默认维度仍可用（大厅回落机构运营，设备数据不再展示）
    expect(guardDimensionRoute({ targetDimension: DEFAULT_DIMENSION, now: T0 + CONTEXT_VALIDITY_MS }).allowed).toBe(
      true
    );

    // 另一机构：守卫在到期时返回 401 SWITCH_CONTEXT_EXPIRED
    expectSuccess(
      await switchDimension({
        targetDimension: 'device',
        password: MOCK_SWITCH_PASSWORD,
        deviceToken: 'device-token-001',
        institutionId: 'inst-006-guard',
        now: T0,
      })
    );
    const expiredDenial = expectDenied(
      guardDimensionRoute({ targetDimension: 'device', now: T0 + CONTEXT_VALIDITY_MS, requestId: 'req-expired' })
    );
    expect(expiredDenial.error).toBe('SWITCH_CONTEXT_EXPIRED');
    expect(expiredDenial.httpStatus).toBe(401);
    expect(expiredDenial.message).toBe(SWITCH_CONTEXT_EXPIRED_MESSAGE);
    expect(expiredDenial.defaultDimension).toBe(DEFAULT_DIMENSION);
    expect(resolveSwitchHttpStatus(expiredDenial)).toBe(401);
    expect(toErrorProtocolBody(expiredDenial)).toEqual({
      kind: 'error',
      code: 'SWITCH_CONTEXT_EXPIRED',
      message: SWITCH_CONTEXT_EXPIRED_MESSAGE,
      requestId: 'req-expired',
      retryAfterSeconds: null,
    });
    expect(presentSwitchFailure(expiredDenial).keepsCurrentDimension).toBe(false);
  });

  it('DASH-SWITCH-007 迟到的旧响应不得覆盖新维度（requestId 序列闸门）', async () => {
    const gate = createResponseSequenceGate();
    const staleRequestId = createSwitchRequestId(T0);
    const freshRequestId = createSwitchRequestId(T0 + 1);
    gate.begin(staleRequestId);
    gate.begin(freshRequestId);

    expect(gate.latestRequestId()).toBe(freshRequestId);
    expect(gate.accept(staleRequestId)).toBe(false);
    expect(gate.accept(freshRequestId)).toBe(true);

    // 端点原样回传 requestId，前端据此丢弃迟到响应
    const staleResponse = expectSuccess(
      await switchDimension({
        targetDimension: 'device',
        password: MOCK_SWITCH_PASSWORD,
        deviceToken: 'device-token-001',
        institutionId: 'inst-007',
        requestId: staleRequestId,
        now: T0,
      })
    );
    const freshResponse = expectSuccess(
      await switchDimension({
        targetDimension: 'operations',
        password: MOCK_SWITCH_PASSWORD,
        deviceToken: 'device-token-001',
        institutionId: 'inst-007',
        requestId: freshRequestId,
        now: T0 + 1,
      })
    );

    expect(staleResponse.requestId).toBe(staleRequestId);
    expect(freshResponse.requestId).toBe(freshRequestId);
    expect(gate.accept(staleResponse.requestId)).toBe(false);
    expect(gate.accept(freshResponse.requestId)).toBe(true);

    // 视图维度与来源保持最新（旧指标不得冒充目标指标）
    const latest = readSwitchContext(T0 + 1);
    expect(latest.dimension).toBe('operations');
    expect(latest.contextId).toBe(freshResponse.contextId);
    expect(latest.institutionId).toBe('inst-007');

    // 未发起任何请求时闸门不放行
    expect(createResponseSequenceGate().accept(freshRequestId)).toBe(false);
  });

  it('DASH-SWITCH-008 失败响应不注入任何模拟值（空数据 + 失败态呈现）', async () => {
    // 真实空间切换失败（密码错误）：不得填充演示指标
    const invalid = expectFailure(
      await switchDimension({
        targetDimension: 'device',
        password: 'wrong-password',
        deviceToken: 'device-token-001',
        institutionId: 'inst-008',
        now: T0,
      })
    );
    const invalidPresentation = presentSwitchFailure(invalid);
    expect(invalidPresentation.data).toBeNull();
    expect(invalidPresentation.state).toBe('password-invalid');
    expect(invalidPresentation.message).toContain('密码错误');
    expect(invalidPresentation.keepsCurrentDimension).toBe(true);
    expect(invalid).not.toHaveProperty('data');
    expect(invalid).not.toHaveProperty('metrics');
    expect(invalid).not.toHaveProperty('series');

    // 未配置密码同为空数据
    const required = expectFailure(
      await switchDimension({
        targetDimension: 'device',
        password: '',
        deviceToken: 'device-token-001',
        institutionId: 'inst-008-required',
        now: T0,
      })
    );
    expect(presentSwitchFailure(required).data).toBeNull();
    expect(presentSwitchFailure(required).state).toBe('password-required');

    // 限流同为空数据，并携带冷却提示
    const rateLimited: SwitchDimensionFailure = await (async () => {
      for (let i = 0; i < RATE_LIMIT_MAX_ATTEMPTS; i += 1) {
        await switchDimension({
          targetDimension: 'device',
          password: 'wrong-password',
          deviceToken: 'device-token-001',
          institutionId: 'inst-008-limited',
          now: T0 + i,
        });
      }
      return expectFailure(
        await switchDimension({
          targetDimension: 'device',
          password: 'wrong-password',
          deviceToken: 'device-token-001',
          institutionId: 'inst-008-limited',
          now: T0 + 10,
        })
      );
    })();

    const limitedPresentation = presentSwitchFailure(rateLimited);
    expect(limitedPresentation.state).toBe('rate-limited');
    expect(limitedPresentation.data).toBeNull();
    expect(limitedPresentation.retryAfterSeconds).toBe(RATE_LIMIT_COOLDOWN_SECONDS);
    expect(limitedPresentation.keepsCurrentDimension).toBe(true);

    // Mock 边界：不连真实库、不持久化密码材料、不冒充真实来源
    expect(MOCK_SWITCH_BOUNDARY.connectsRealMysql).toBe(false);
    expect(MOCK_SWITCH_BOUNDARY.storesPasswordMaterial).toBe(false);
    expect(MOCK_SWITCH_BOUNDARY.kind).toBe('mock-backend-phase-1');
  });

  it('DASH-SWITCH-009 机构级专用密码与范围回显（Mock 不验证机构隔离）', async () => {
    const policyA = describeInstitutionSwitchPolicy('inst-A');
    const policyB = describeInstitutionSwitchPolicy('inst-B');

    // 前端提示文案（任务包 §4.9）
    expect(policyA.prompt).toBe('请输入机构管理员设置的切换密码');
    expect(policyA.scope).toBe('institution');
    expect(policyA.requiresConfiguredPassword).toBe(true);
    expect(policyA.hasUniversalFallbackPassword).toBe(false);
    expect(policyA.passwordMaterialStoredInBrowser).toBe(false);
    expect(policyB.institutionId).toBe('inst-B');
    expect(policyA.institutionId).not.toBe(policyB.institutionId);

    // 上下文与成功响应绑定提交机构（Mock 只回显，不做 A/B 隔离校验）
    const success = expectSuccess(
      await switchDimension({
        targetDimension: 'device',
        password: MOCK_SWITCH_PASSWORD,
        deviceToken: 'device-token-A',
        institutionId: 'inst-A',
        now: T0,
      })
    );
    expect(success.institutionId).toBe('inst-A');
    expect(readSwitchContext(T0).institutionId).toBe('inst-A');
    expect(policyA.isolationVerifiedLocally).toBe(false);
    expect(policyA.isolationVerifiedBy).toContain('real-backend');
    expect(MOCK_SWITCH_BOUNDARY.verifiesInstitutionIsolation).toBe(false);
    expect(MOCK_SWITCH_BOUNDARY.verifiesDeviceToken).toBe(false);

    // 密码材料绝不落盘：存储快照仅含上下文与限流计数
    const snapshot = getMockSwitchStorageSnapshot();
    expect(snapshot[MOCK_SWITCH_STORAGE_KEYS.contextId]).toBe(success.contextId);
    expect(snapshot[MOCK_SWITCH_STORAGE_KEYS.contextInstitutionId]).toBe('inst-A');
    expect(JSON.stringify(snapshot)).not.toContain(MOCK_SWITCH_PASSWORD);
    expect(JSON.stringify(snapshot)).not.toContain('wrong-password');
    expect(JSON.stringify(success)).not.toContain(MOCK_SWITCH_PASSWORD);
    expect(['localStorage', 'memory-fallback']).toContain(getMockSwitchStorageKind());

    // 如实声明：演示密码常量会进入构建产物（SPEC line 48 的例外，S2 必须移除）
    expect(MOCK_SWITCH_BOUNDARY.demoPasswordInBundle).toBe(true);
    expect(MOCK_SWITCH_PASSWORD).toBe('demo123');
  });

  it('DASH-SWITCH-010 未配置切换密码阻止切换，不存在通用兜底密码', async () => {
    const institutionId = 'inst-010';
    // 用例 4（任务包 §五）：空密码
    const empty = expectFailure(
      await switchDimension({
        targetDimension: 'device',
        password: '',
        deviceToken: 'device-token-001',
        institutionId,
        now: T0,
      })
    );
    expect(empty.error).toBe('SWITCH_PASSWORD_REQUIRED');
    expect(empty.message).toContain('未配置切换密码');
    expect(resolveSwitchHttpStatus(empty)).toBe(403);
    expect(toErrorProtocolBody(empty)).toEqual({
      kind: 'error',
      code: 'SWITCH_PASSWORD_REQUIRED',
      message: empty.message,
      requestId: empty.requestId,
      retryAfterSeconds: null,
    });

    // 全空白视为未配置；且不计入限流（不是密码错误）
    const blank = expectFailure(
      await switchDimension({
        targetDimension: 'device',
        password: '   ',
        deviceToken: 'device-token-001',
        institutionId,
        now: T0,
      })
    );
    expect(blank.error).toBe('SWITCH_PASSWORD_REQUIRED');
    expect(getSwitchRateLimitState(institutionId, T0).count).toBe(0);

    // 不进入目标维度，且无上下文可放行
    expect(guardDimensionRoute({ targetDimension: 'device', now: T0 }).allowed).toBe(false);
    expect(readSwitchContext(T0).active).toBe(false);

    // 无通用兜底密码：常见默认值一律拒绝
    const guessInstitutionId = 'inst-010-guess';
    for (const guess of ['000000', '123456', 'admin', 'operations', 'device']) {
      const guessed = expectFailure(
        await switchDimension({
          targetDimension: 'device',
          password: guess,
          deviceToken: 'device-token-001',
          institutionId: guessInstitutionId,
          now: T0,
        })
      );
      expect(guessed.error).toBe('SWITCH_PASSWORD_INVALID');
    }
    expect(presentSwitchFailure(empty).data).toBeNull();
  });

  it('DASH-SWITCH-011 护士台不提供维度切换入口，也不要求大厅专用密码', async () => {
    // 护士台路由：无切换入口
    expect(NURSE_ROUTE_PREFIX).toBe('/nurse');
    expect(isDimensionSwitchAvailableForRoute('/nurse')).toBe(false);
    expect(isDimensionSwitchAvailableForRoute('/nurse/station')).toBe(false);
    expect(isDimensionSwitchAvailableForRoute('/nurse/station?bed=1')).toBe(false);
    expect(isDimensionSwitchAvailableForRoute('/nurse/beds#top')).toBe(false);

    // 大厅路由：提供切换入口
    expect(HALL_ROUTE_PREFIX).toBe('/hall');
    expect(isDimensionSwitchAvailableForRoute('/hall')).toBe(true);
    expect(isDimensionSwitchAvailableForRoute('/hall/device')).toBe(true);
    expect(isDimensionSwitchAvailableForRoute('/hall/operations?space=demo')).toBe(true);

    // 未识别路由默认不提供入口（白名单）
    expect(isDimensionSwitchAvailableForRoute('/')).toBe(false);
    expect(isDimensionSwitchAvailableForRoute('/login')).toBe(false);

    // 护士台不依赖大厅切换上下文：无上下文时护士台路由判定不受影响
    clearSwitchContext();
    expect(readSwitchContext(T0).contextId).toBeNull();
    expect(isDimensionSwitchAvailableForRoute('/nurse/station')).toBe(false);
    expect(isDimensionSwitchAvailableForRoute('/hall/device')).toBe(true);

    // Mock 边界：护士台权限校验归后端/前端路由，本模块不做身份判定
    expect(MOCK_SWITCH_BOUNDARY.enforcesBackendRouteProtection).toBe(false);
    expect(NURSE_ROUTE_PREFIX).not.toBe(HALL_ROUTE_PREFIX);
  });

  // 非验收编号内的边界回归：本仓库 vitest 为 node 环境（无 localStorage），
  // 上面的验收断言实际落在内存回落实现上；此用例注入 localStorage 替身，
  // 证明 SPEC §4.3/§4.4/§4.6 要求的浏览器落点与键位确实生效。
  it('（存储落点边界）localStorage 可用时按 SPEC 键位写入上下文与限流计数，且不含密码原文', async () => {
    const map = new Map<string, string>();
    const stub = {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => {
        map.set(key, value);
      },
      removeItem: (key: string) => {
        map.delete(key);
      },
    };
    (globalThis as unknown as { localStorage?: unknown }).localStorage = stub;
    try {
      expect(getMockSwitchStorageKind()).toBe('localStorage');

      const success = expectSuccess(
        await switchDimension({
          targetDimension: 'device',
          password: MOCK_SWITCH_PASSWORD,
          deviceToken: 'device-token-001',
          institutionId: 'inst-storage',
          now: T0,
        })
      );
      expect(map.get(MOCK_SWITCH_STORAGE_KEYS.contextId)).toBe(success.contextId);
      expect(map.get(MOCK_SWITCH_STORAGE_KEYS.contextDimension)).toBe('device');
      expect(map.get(MOCK_SWITCH_STORAGE_KEYS.contextExpiresAt)).toBe(success.expiresAt);
      expect(map.get(MOCK_SWITCH_STORAGE_KEYS.contextInstitutionId)).toBe('inst-storage');

      // 限流计数按机构键位落盘，只有时间戳与计数（无密码材料）
      expectFailure(
        await switchDimension({
          targetDimension: 'device',
          password: 'wrong-password',
          deviceToken: 'device-token-001',
          institutionId: 'inst-storage',
          now: T0 + 1,
        })
      );
      const attemptsRaw = map.get(`${MOCK_SWITCH_STORAGE_KEYS.attemptsPrefix}inst-storage`);
      expect(attemptsRaw).toBeTruthy();
      expect(attemptsRaw).not.toContain('wrong-password');
      expect(attemptsRaw).not.toContain(MOCK_SWITCH_PASSWORD);
      expect(JSON.parse(attemptsRaw ?? '{}')).toMatchObject({ count: 1, firstAttemptAt: T0 + 1 });

      // 路由守卫读取同一落点
      expect(guardDimensionRoute({ targetDimension: 'device', now: T0 + 2 }).allowed).toBe(true);

      // 复位只清本模块键，不误删其他模块数据
      map.set('other-module-key', 'keep');
      resetMockSwitchState();
      expect(map.get(MOCK_SWITCH_STORAGE_KEYS.contextId)).toBeUndefined();
      expect(map.get(`${MOCK_SWITCH_STORAGE_KEYS.attemptsPrefix}inst-storage`)).toBeUndefined();
      expect(map.get('other-module-key')).toBe('keep');
    } finally {
      delete (globalThis as unknown as { localStorage?: unknown }).localStorage;
    }
  });
});
