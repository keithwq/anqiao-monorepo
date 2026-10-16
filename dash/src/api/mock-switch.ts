/**
 * Mock Backend - Phase 1: 维度切换密码流
 *
 * ✅ 符合 SPEC 冻结的所有参数、错误协议、状态机
 * ✅ 可验证所有前端逻辑（UI/状态管理/错误处理）
 * ✅ 可通过全部 SPEC 定义的验收用例
 *
 * ❌ 不连接真实 MySQL
 * ❌ 不持久化密码/权限（浏览器刷新后重置）
 * ❌ 不跨会话保持状态
 * ❌ 不验证真实设备 token
 *
 * 🔄 真实后端就绪后，替换本模块即可（接口契约不变）
 *
 * 真实后端联调在 S2 阶段完成（OPEN-02/03 关闭后）
 *
 * @see docs/spec/perspective-switch.md v1.2
 * @see docs/spec/mock-backend-phase1.md
 */

/* ------------------------------------------------------------------------ *
 * 边界修正与补充声明（实施者，DASH-MOCK-SWITCH-001，2026-10-17）
 *
 * 上述冻结模板逐字保留。以下三点为如实补充，其中第 1 点为**与模板文字的偏差**，
 * 已在交付报告 §声明假设 中登记，请架构方裁决口径：
 *
 * 1. 「不持久化…浏览器刷新后重置」与 localStorage 语义冲突：
 *    SPEC §4.3/§4.4/§4.6 明确要求限流计数与维度上下文写入 localStorage，
 *    而 localStorage 在 F5 刷新后仍存在。因此：
 *      - 会跨刷新存活：限流错误计数（`switch-attempts-*`）与切换上下文（`switch-context-*`）；
 *      - 绝不落盘：密码原文、密码派生材料、业务权限、真实设备 token。
 *    若架构方要求刷新即清空，应改用 sessionStorage 或显式清除调用（本包未自行改动 SPEC）。
 * 2. 演示密码常量 `MOCK_SWITCH_PASSWORD = 'demo123'` 属任务包 §4.1 冻结口径，
 *    该常量会随前端构建产物下发；SPEC line 48 禁止前端保存密码。
 *    仅在 Mock 阶段有效，S2 接入真实后端时必须整体删除本模块引用。
 * 3. 本模块不含定时器、不发起网络请求、不做真实密码加密（任务包 §八）。
 *    限流与上下文的时间判断全部由调用方传入 / `Date.now()` 决定，便于确定性测试。
 * ------------------------------------------------------------------------ */

export type Dimension = 'operations' | 'device';

/** SPEC §默认初始维度（OPEN-12 已关闭）：初次加载、刷新、上下文到期后均恢复此维度。 */
export const DEFAULT_DIMENSION: Dimension = 'operations';

/**
 * Mock 演示密码（任务包 §4.1 冻结）。
 * @deprecated 仅 Mock 阶段有效；S2 真实后端接入后删除，密码校验归后台（SPEC line 48）。
 */
export const MOCK_SWITCH_PASSWORD = 'demo123';

/** SPEC line 54：密码错误限流阈值 5 次 / 5 分钟窗口。 */
export const RATE_LIMIT_MAX_ATTEMPTS = 5;

/** SPEC line 54：限流统计窗口 5 分钟。 */
export const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

/** SPEC line 54/55：限流冷却期 5 分钟（`retryAfterSeconds: 300`）。 */
export const RATE_LIMIT_COOLDOWN_SECONDS = 300;

/** SPEC line 56：访问上下文有效期 120 分钟，无操作不续期。 */
export const CONTEXT_VALIDITY_MINUTES = 120;

/** SPEC line 56：120 分钟对应的毫秒数。 */
export const CONTEXT_VALIDITY_MS = CONTEXT_VALIDITY_MINUTES * 60 * 1000;

/** SPEC line 56/§DASH-SWITCH-006：上下文到期提示。 */
export const SWITCH_CONTEXT_EXPIRED_MESSAGE = '会话已过期，请重新切换';

/** 大厅路由前缀：维度切换入口只存在于大厅（SPEC line 15）。 */
export const HALL_ROUTE_PREFIX = '/hall';

/** 护士台路由前缀：护士台保留传统工作台模式，不提供维度切换（DASH-SWITCH-011）。 */
export const NURSE_ROUTE_PREFIX = '/nurse';

/** DASH-SWITCH-009：前端密码输入框提示文案（SPEC line 46 / 任务包 §4.9）。 */
export const INSTITUTION_SWITCH_PASSWORD_PROMPT = '请输入机构管理员设置的切换密码';

/** DASH-SWITCH-005：后续请求携带上下文的 header 名（任务包 §4.5 冻结）。 */
export const SWITCH_CONTEXT_HEADER = 'X-Switch-Context-Id';

/** localStorage 键位（任务包 §4.3/§4.4 冻结，不得改名）。 */
export const MOCK_SWITCH_STORAGE_KEYS = {
  contextId: 'switch-context-id',
  contextDimension: 'switch-context-dimension',
  contextExpiresAt: 'switch-context-expires-at',
  contextInstitutionId: 'switch-context-institution-id',
  attemptsPrefix: 'switch-attempts-',
} as const;

/**
 * 机器可读的 Mock 边界声明：供测试、报告与 S2 替换核对使用。
 * 与文件头声明保持一致，不改变任何冻结参数。
 */
export const MOCK_SWITCH_BOUNDARY = {
  kind: 'mock-backend-phase-1',
  taskPackage: 'DASH-MOCK-SWITCH-001',
  spec: 'docs/spec/perspective-switch.md v1.2',
  errorProtocol: 'docs/spec/error-protocol.md v1.0',
  connectsRealMysql: false,
  storesPasswordMaterial: false,
  verifiesDeviceToken: false,
  verifiesInstitutionIsolation: false,
  verifiesContextReplay: false,
  enforcesBackendRouteProtection: false,
  refreshesStateOnReload: false,
  demoPasswordInBundle: true,
  replacementModule: 'src/api/real-switch.ts（S2 阶段，OPEN-02/03 关闭后）',
} as const;

/** error-protocol §三 已注册的切换相关错误码（执行者不新增 code）。 */
export type SwitchErrorCode =
  | 'INVALID_REQUEST'
  | 'SWITCH_PASSWORD_REQUIRED'
  | 'SWITCH_PASSWORD_INVALID'
  | 'RATE_LIMITED'
  | 'SWITCH_CONTEXT_EXPIRED';

/** 切换端点可返回的错误码（任务包 §三 + error-protocol `INVALID_REQUEST`）。 */
export type SwitchDimensionErrorCode =
  | 'INVALID_REQUEST'
  | 'SWITCH_PASSWORD_REQUIRED'
  | 'SWITCH_PASSWORD_INVALID'
  | 'RATE_LIMITED';

/** 前端路由守卫可返回的错误码（DASH-SWITCH-004/006）。 */
export type SwitchContextGuardErrorCode = 'SWITCH_PASSWORD_REQUIRED' | 'SWITCH_CONTEXT_EXPIRED';

/** error-protocol §一：错误码 → HTTP 码（单一口径，避免多处硬编码漂移）。 */
export const SWITCH_ERROR_HTTP_STATUS: Record<SwitchErrorCode, number> = {
  INVALID_REQUEST: 400,
  SWITCH_PASSWORD_REQUIRED: 403,
  SWITCH_PASSWORD_INVALID: 403,
  SWITCH_CONTEXT_EXPIRED: 401,
  RATE_LIMITED: 429,
};

/** 错误文案（任务包 §4.2/§4.3；前端不得解析文案做业务判断，只用 error/code）。 */
export const SWITCH_ERROR_MESSAGES: Record<SwitchErrorCode, string> = {
  INVALID_REQUEST: '请求参数不完整或格式不正确',
  SWITCH_PASSWORD_REQUIRED: '该机构未配置切换密码，请联系管理员',
  SWITCH_PASSWORD_INVALID: '密码错误，请重试',
  SWITCH_CONTEXT_EXPIRED: SWITCH_CONTEXT_EXPIRED_MESSAGE,
  RATE_LIMITED: '密码错误次数过多，请 5 分钟后再试',
};

/* ======================================================================== *
 * 存储层：localStorage 优先；无 localStorage 环境（Node/Vitest、隐私模式）
 * 回落模块内内存实现。两部分都不保存密码原文。
 * ======================================================================== */

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** 存储落点：真实 localStorage 或 Node/受限环境的内存回落。 */
export type StorageKind = 'localStorage' | 'memory-fallback';

let memoryStorage: StorageLike | null = null;
let contextSequence = 0;

/** 本会话写过的限流键（reset 时精确清理，不做 localStorage.clear()）。 */
const attemptKeysTouched = new Set<string>();

function getMemoryStorage(): StorageLike {
  if (memoryStorage === null) {
    const map = new Map<string, string>();
    memoryStorage = {
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, value) => {
        map.set(key, value);
      },
      removeItem: (key) => {
        map.delete(key);
      },
    };
  }
  return memoryStorage;
}

function resolveStorage(): { storage: StorageLike; kind: StorageKind } {
  const candidate = (globalThis as unknown as { localStorage?: Partial<StorageLike> }).localStorage;
  if (
    candidate &&
    typeof candidate.getItem === 'function' &&
    typeof candidate.setItem === 'function' &&
    typeof candidate.removeItem === 'function'
  ) {
    try {
      const probeKey = '__mock-switch-probe__';
      candidate.setItem(probeKey, '1');
      candidate.removeItem(probeKey);
      return { storage: candidate as StorageLike, kind: 'localStorage' };
    } catch {
      // 隐私模式/配额受限：回落内存实现，不抛出，不影响前端可用性
    }
  }
  return { storage: getMemoryStorage(), kind: 'memory-fallback' };
}

/** 当前存储落点（Node/Vitest 环境为 `memory-fallback`，如实暴露边界）。 */
export function getMockSwitchStorageKind(): StorageKind {
  return resolveStorage().kind;
}

function readJson<T>(storage: StorageLike, key: string): T | null {
  const raw = storage.getItem(key);
  if (raw === null) {
    return null;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(storage: StorageLike, key: string, value: unknown): void {
  storage.setItem(key, JSON.stringify(value));
}

/* ======================================================================== *
 * 限流状态机（DASH-SWITCH-003）
 *
 * 计数：同一机构在 5 分钟滑动窗口内的错误次数（键 `switch-attempts-${institutionId}`）。
 * 触发：累计错误达 5 次后，**下一次**请求返回 RATE_LIMITED（任务包验收用例 3 钉死：
 *       前 5 次为 SWITCH_PASSWORD_INVALID，第 6 次为 RATE_LIMITED）。
 * 冷却：lockedUntil = 触发限流那一刻 + 300 秒；冷却期内持续拒绝（含正确密码）。
 * 重置：冷却结束（now >= lockedUntil）或错误超出 5 分钟窗口即归零。
 * ======================================================================== */

/** 限流记录（任务包 §4.3 冻结 `count`/`firstAttemptAt`；其余字段为窗口实现所需）。 */
export interface SwitchAttemptRecord {
  /** 当前窗口内错误次数（= attempts.length）。 */
  count: number;
  /** 首次错误时间戳（任务包 §4.3 冻结字段）。 */
  firstAttemptAt: number;
  /** 最后一次错误时间戳：SPEC line 55「从最后一次错误计时」。 */
  lastAttemptAt: number;
  /** 窗口内错误时间戳列表（滑动窗口判定依据）。 */
  attempts: number[];
  /** 冷却截止时间戳；未锁定为 null。 */
  lockedUntil: number | null;
}

function emptyAttemptRecord(): SwitchAttemptRecord {
  return { count: 0, firstAttemptAt: 0, lastAttemptAt: 0, attempts: [], lockedUntil: null };
}

function normalizeAttemptRecord(value: unknown): SwitchAttemptRecord | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const raw = value as Partial<SwitchAttemptRecord>;
  if (typeof raw.count !== 'number' || typeof raw.firstAttemptAt !== 'number') {
    return null;
  }
  const attempts = Array.isArray(raw.attempts)
    ? raw.attempts.filter((item): item is number => typeof item === 'number')
    : [];
  return {
    count: attempts.length > 0 ? attempts.length : raw.count,
    firstAttemptAt: raw.firstAttemptAt,
    lastAttemptAt: typeof raw.lastAttemptAt === 'number' ? raw.lastAttemptAt : raw.firstAttemptAt,
    attempts,
    lockedUntil: typeof raw.lockedUntil === 'number' ? raw.lockedUntil : null,
  };
}

function attemptKey(institutionId: string): string {
  return `${MOCK_SWITCH_STORAGE_KEYS.attemptsPrefix}${institutionId}`;
}

function loadAttemptRecord(storage: StorageLike, institutionId: string, now: number): SwitchAttemptRecord {
  const stored = normalizeAttemptRecord(readJson<unknown>(storage, attemptKey(institutionId)));
  if (!stored) {
    return emptyAttemptRecord();
  }
  if (stored.lockedUntil !== null && now >= stored.lockedUntil) {
    // 冷却期结束：计数与锁定一并重置（SPEC line 55）
    return emptyAttemptRecord();
  }
  const attempts = stored.attempts.filter((at) => now - at <= RATE_LIMIT_WINDOW_MS);
  if (attempts.length === 0) {
    return emptyAttemptRecord();
  }
  return {
    count: attempts.length,
    firstAttemptAt: attempts[0],
    lastAttemptAt: attempts[attempts.length - 1],
    attempts,
    lockedUntil: stored.lockedUntil,
  };
}

function saveAttemptRecord(storage: StorageLike, institutionId: string, record: SwitchAttemptRecord): void {
  const key = attemptKey(institutionId);
  attemptKeysTouched.add(key);
  writeJson(storage, key, record);
}

/** 记一次密码错误；达到阈值即写入冷却截止时间（本次响应仍为 SWITCH_PASSWORD_INVALID）。 */
function recordFailedAttempt(storage: StorageLike, institutionId: string, now: number): SwitchAttemptRecord {
  const current = loadAttemptRecord(storage, institutionId, now);
  const attempts = [...current.attempts, now];
  const record: SwitchAttemptRecord = {
    count: attempts.length,
    firstAttemptAt: attempts[0],
    lastAttemptAt: now,
    attempts,
    lockedUntil: attempts.length >= RATE_LIMIT_MAX_ATTEMPTS ? now + RATE_LIMIT_COOLDOWN_SECONDS * 1000 : null,
  };
  saveAttemptRecord(storage, institutionId, record);
  return record;
}

/** 限流可读状态：供前端倒计时展示（Mock 不实现倒计时，只提供权威剩余量）。 */
export interface SwitchRateLimitState {
  institutionId: string;
  count: number;
  maxAttempts: number;
  remainingAttempts: number;
  windowSeconds: number;
  lockedUntil: string | null;
  retryAfterSeconds: number | null;
}

/** 读取某机构的限流状态（只读，不改变状态）。 */
export function getSwitchRateLimitState(institutionId: string, now: number = Date.now()): SwitchRateLimitState {
  const { storage } = resolveStorage();
  const record = loadAttemptRecord(storage, institutionId, now);
  const locked = record.lockedUntil !== null && now < record.lockedUntil;
  return {
    institutionId,
    count: record.count,
    maxAttempts: RATE_LIMIT_MAX_ATTEMPTS,
    remainingAttempts: Math.max(0, RATE_LIMIT_MAX_ATTEMPTS - record.count),
    windowSeconds: RATE_LIMIT_WINDOW_MS / 1000,
    lockedUntil: record.lockedUntil === null ? null : new Date(record.lockedUntil).toISOString(),
    retryAfterSeconds: locked && record.lockedUntil !== null ? Math.max(1, Math.ceil((record.lockedUntil - now) / 1000)) : null,
  };
}

/* ======================================================================== *
 * 访问上下文（DASH-SWITCH-005/006）
 * ======================================================================== */

/** 访问上下文记录（Mock 版；真实后端的上下文由后台建立并绑定会话）。 */
export interface SwitchContextRecord {
  contextId: string;
  dimension: Dimension;
  expiresAt: string;
  expiresAtMs: number;
  institutionId: string;
}

/** 上下文快照：到期或缺失时维度回落默认维度（机构运营）。 */
export interface SwitchContextSnapshot {
  active: boolean;
  expired: boolean;
  contextId: string | null;
  dimension: Dimension;
  expiresAt: string | null;
  institutionId: string | null;
  message: string | null;
}

function loadRawContext(storage: StorageLike): SwitchContextRecord | null {
  const contextId = storage.getItem(MOCK_SWITCH_STORAGE_KEYS.contextId);
  const rawDimension = storage.getItem(MOCK_SWITCH_STORAGE_KEYS.contextDimension);
  const expiresAt = storage.getItem(MOCK_SWITCH_STORAGE_KEYS.contextExpiresAt);
  if (!contextId || !expiresAt || (rawDimension !== 'operations' && rawDimension !== 'device')) {
    return null;
  }
  const expiresAtMs = Date.parse(expiresAt);
  if (Number.isNaN(expiresAtMs)) {
    return null;
  }
  return {
    contextId,
    dimension: rawDimension,
    expiresAt,
    expiresAtMs,
    institutionId: storage.getItem(MOCK_SWITCH_STORAGE_KEYS.contextInstitutionId) ?? '',
  };
}

function clearContextFrom(storage: StorageLike): void {
  storage.removeItem(MOCK_SWITCH_STORAGE_KEYS.contextId);
  storage.removeItem(MOCK_SWITCH_STORAGE_KEYS.contextDimension);
  storage.removeItem(MOCK_SWITCH_STORAGE_KEYS.contextExpiresAt);
  storage.removeItem(MOCK_SWITCH_STORAGE_KEYS.contextInstitutionId);
}

function saveContext(storage: StorageLike, record: SwitchContextRecord): void {
  storage.setItem(MOCK_SWITCH_STORAGE_KEYS.contextId, record.contextId);
  storage.setItem(MOCK_SWITCH_STORAGE_KEYS.contextDimension, record.dimension);
  storage.setItem(MOCK_SWITCH_STORAGE_KEYS.contextExpiresAt, record.expiresAt);
  storage.setItem(MOCK_SWITCH_STORAGE_KEYS.contextInstitutionId, record.institutionId);
}

/** 清除切换上下文（退出、到期、密码变更后前端调用；key 与 SPEC §4.4 一致）。 */
export function clearSwitchContext(): void {
  const { storage } = resolveStorage();
  clearContextFrom(storage);
}

/** 读取未到期的上下文；到期或缺失返回 null（不修改存储）。 */
export function getStoredSwitchContext(now: number = Date.now()): SwitchContextRecord | null {
  const { storage } = resolveStorage();
  const record = loadRawContext(storage);
  if (!record || now >= record.expiresAtMs) {
    return null;
  }
  return record;
}

/**
 * 读取上下文快照（DASH-SWITCH-006）：到期即清除存储、维度回落 `DEFAULT_DIMENSION`，
 * 并给出「会话已过期，请重新切换」提示。
 */
export function readSwitchContext(now: number = Date.now()): SwitchContextSnapshot {
  const { storage } = resolveStorage();
  const record = loadRawContext(storage);
  if (!record) {
    return {
      active: false,
      expired: false,
      contextId: null,
      dimension: DEFAULT_DIMENSION,
      expiresAt: null,
      institutionId: null,
      message: null,
    };
  }
  if (now >= record.expiresAtMs) {
    clearContextFrom(storage);
    return {
      active: false,
      expired: true,
      contextId: null,
      dimension: DEFAULT_DIMENSION,
      expiresAt: record.expiresAt,
      institutionId: record.institutionId,
      message: SWITCH_CONTEXT_EXPIRED_MESSAGE,
    };
  }
  return {
    active: true,
    expired: false,
    contextId: record.contextId,
    dimension: record.dimension,
    expiresAt: record.expiresAt,
    institutionId: record.institutionId,
    message: null,
  };
}

/* ======================================================================== *
 * 切换端点（POST /api/mock/hall/switch-dimension）
 * ======================================================================== */

export interface SwitchDimensionRequest {
  targetDimension: Dimension;
  password: string;
  deviceToken: string;
  institutionId: string;
  /** Mock 扩展（任务包 §4.7）：前端请求标识，响应原样回传，用于「旧响应不覆盖」。 */
  requestId?: string;
  /** Mock 扩展：注入当前时间，便于确定性验收；缺省 `Date.now()`。 */
  now?: number;
}

export interface SwitchDimensionSuccess {
  success: true;
  contextId: string;
  /** ISO 8601：成功时刻 + 120 分钟（SPEC line 56）。 */
  expiresAt: string;
  dimension: Dimension;
  /** Mock 扩展（附加字段，不改变冻结契约）：机构回显，供 DASH-SWITCH-009 前端核对范围。 */
  institutionId: string;
  /** 任务包 §4.7：响应回传 requestId。 */
  requestId: string;
}

/** 统一拒绝结构（切换端点与路由守卫共用，便于 error-protocol 映射）。 */
export interface SwitchRejection {
  success: false;
  error: SwitchErrorCode;
  message: string;
  requestId: string;
  /** 仅 RATE_LIMITED 填充（任务包 §三）。 */
  retryAfterSeconds?: number;
}

export type SwitchDimensionFailure = SwitchRejection & { error: SwitchDimensionErrorCode };
export type SwitchDimensionResponse = SwitchDimensionSuccess | SwitchDimensionFailure;

export type DimensionRouteDenial = SwitchRejection & {
  error: SwitchContextGuardErrorCode;
  allowed: false;
  httpStatus: 401 | 403;
  defaultDimension: Dimension;
  contextId: null;
};

function generateSuffix(): string {
  const random = Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, '');
  const sequence = contextSequence.toString(36);
  const suffix = `${random}${sequence}`.replace(/[^a-z0-9]/g, '');
  return suffix.length > 0 ? suffix : 'x';
}

/** 上下文 ID 格式（任务包 §4.1 冻结）：`ctx-{timestamp}-{random}`。 */
function createContextId(now: number): string {
  contextSequence += 1;
  return `ctx-${now}-${generateSuffix()}`;
}

/** 生成请求标识（DASH-SWITCH-007；格式由 Mock 固定，非业务 ID）。 */
export function createSwitchRequestId(now: number = Date.now()): string {
  return `switch-req-${now}-${generateSuffix()}`;
}

function rejectWith(
  error: SwitchErrorCode,
  requestId: string,
  retryAfterSeconds?: number
): SwitchRejection {
  const rejection: SwitchRejection = {
    success: false,
    error,
    message: SWITCH_ERROR_MESSAGES[error],
    requestId,
  };
  if (error === 'RATE_LIMITED') {
    rejection.retryAfterSeconds = retryAfterSeconds ?? RATE_LIMIT_COOLDOWN_SECONDS;
  }
  return rejection;
}

function isDimension(value: unknown): value is Dimension {
  return value === 'operations' || value === 'device';
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Mock：机构维度切换校验（POST /api/mock/hall/switch-dimension）。
 *
 * 判定顺序：参数校验（INVALID_REQUEST）→ 冷却期（RATE_LIMITED）→ 未配置密码
 * （SWITCH_PASSWORD_REQUIRED）→ 密码比对（SWITCH_PASSWORD_INVALID / 成功）。
 * 冷却期优先于「未配置密码」，即冷却期内持续拒绝（SPEC §DASH-SWITCH-003）。
 *
 * 成功时：生成唯一 contextId、`expiresAt = now + 120 分钟`、写入上下文 localStorage、
 * 清空该机构的错误计数（与既有演示服务 `server/routes/switch-perspective.mjs` 口径一致）。
 *
 * 不验证 `deviceToken` 与 `institutionId`（任务包 §4.1，真实后端责任）。
 */
export async function switchDimension(input: SwitchDimensionRequest): Promise<SwitchDimensionResponse> {
  const now = typeof input?.now === 'number' ? input.now : Date.now();
  const requestId = isNonEmptyString(input?.requestId) ? input.requestId : createSwitchRequestId(now);

  if (!isDimension(input?.targetDimension)) {
    return rejectWith('INVALID_REQUEST', requestId) as SwitchDimensionFailure;
  }
  if (!isNonEmptyString(input.institutionId)) {
    return rejectWith('INVALID_REQUEST', requestId) as SwitchDimensionFailure;
  }
  if (!isNonEmptyString(input.deviceToken)) {
    // 只校验「形状」；不校验 token 真实性（Mock 边界）
    return rejectWith('INVALID_REQUEST', requestId) as SwitchDimensionFailure;
  }

  const { storage } = resolveStorage();

  // 1) 冷却期：持续拒绝，含正确密码
  const lockedRecord = loadAttemptRecord(storage, input.institutionId, now);
  if (lockedRecord.lockedUntil !== null && now < lockedRecord.lockedUntil) {
    const retryAfterSeconds = Math.max(1, Math.ceil((lockedRecord.lockedUntil - now) / 1000));
    return rejectWith('RATE_LIMITED', requestId, retryAfterSeconds) as SwitchDimensionFailure;
  }

  // 2) 未配置密码（空/全空白）：不计入限流（不是密码错误）
  if (typeof input.password !== 'string' || input.password.trim() === '') {
    return rejectWith('SWITCH_PASSWORD_REQUIRED', requestId) as SwitchDimensionFailure;
  }

  // 3) 密码比对（Mock 明文比较；不加密、不落盘）
  if (input.password !== MOCK_SWITCH_PASSWORD) {
    recordFailedAttempt(storage, input.institutionId, now);
    return rejectWith('SWITCH_PASSWORD_INVALID', requestId) as SwitchDimensionFailure;
  }

  // 4) 成功：清计数 + 建立上下文
  attemptKeysTouched.delete(attemptKey(input.institutionId));
  storage.removeItem(attemptKey(input.institutionId));

  const expiresAtMs = now + CONTEXT_VALIDITY_MS;
  const context: SwitchContextRecord = {
    contextId: createContextId(now),
    dimension: input.targetDimension,
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresAtMs,
    institutionId: input.institutionId,
  };
  saveContext(storage, context);

  return {
    success: true,
    contextId: context.contextId,
    expiresAt: context.expiresAt,
    dimension: context.dimension,
    institutionId: context.institutionId,
    requestId,
  };
}

/* ======================================================================== *
 * 错误协议映射与失败呈现（DASH-SWITCH-008）
 * ======================================================================== */

/** error-protocol §二 响应体结构。 */
export interface ErrorProtocolBody {
  kind: 'error';
  code: SwitchErrorCode;
  message: string;
  requestId: string;
  retryAfterSeconds: number | null;
}

/** error-protocol §一：由错误码解析 HTTP 码（前端须 HTTP 码 + kind/code 两段校验）。 */
export function resolveSwitchHttpStatus(rejection: SwitchRejection): number {
  return SWITCH_ERROR_HTTP_STATUS[rejection.error];
}

/** 把 Mock 拒绝结构映射为 error-protocol §二 响应体。 */
export function toErrorProtocolBody(rejection: SwitchRejection): ErrorProtocolBody {
  return {
    kind: 'error',
    code: rejection.error,
    message: rejection.message,
    requestId: rejection.requestId,
    retryAfterSeconds: rejection.error === 'RATE_LIMITED' ? rejection.retryAfterSeconds ?? RATE_LIMIT_COOLDOWN_SECONDS : null,
  };
}

export type SwitchFailureState =
  | 'invalid-request'
  | 'password-required'
  | 'password-invalid'
  | 'rate-limited'
  | 'context-expired';

export interface SwitchFailurePresentation {
  state: SwitchFailureState;
  message: string;
  httpStatus: number;
  retryAfterSeconds: number | null;
  /** DASH-SWITCH-008：失败响应**不注入**任何演示/真实指标值，恒为 null。 */
  data: null;
  /** 保持原维度（SPEC line 28）；上下文到期时须停止展示当前维度数据（SPEC §DASH-SWITCH-006）。 */
  keepsCurrentDimension: boolean;
}

const FAILURE_STATE_BY_CODE: Record<SwitchErrorCode, SwitchFailureState> = {
  INVALID_REQUEST: 'invalid-request',
  SWITCH_PASSWORD_REQUIRED: 'password-required',
  SWITCH_PASSWORD_INVALID: 'password-invalid',
  RATE_LIMITED: 'rate-limited',
  SWITCH_CONTEXT_EXPIRED: 'context-expired',
};

/** DASH-SWITCH-008：失败态呈现（空数据、不填充演示值）。 */
export function presentSwitchFailure(rejection: SwitchRejection): SwitchFailurePresentation {
  const state = FAILURE_STATE_BY_CODE[rejection.error];
  return {
    state,
    message: rejection.message,
    httpStatus: SWITCH_ERROR_HTTP_STATUS[rejection.error],
    retryAfterSeconds: rejection.error === 'RATE_LIMITED' ? rejection.retryAfterSeconds ?? RATE_LIMIT_COOLDOWN_SECONDS : null,
    data: null,
    keepsCurrentDimension: state !== 'context-expired',
  };
}

/* ======================================================================== *
 * 路由守卫（DASH-SWITCH-004）与护士台入口（DASH-SWITCH-011）
 * ======================================================================== */

export interface DimensionRouteGuardOptions {
  targetDimension: Dimension;
  /** Mock 扩展：请求标识，用于错误协议可追踪。 */
  requestId?: string;
  /** Mock 扩展：注入当前时间。 */
  now?: number;
}

export interface DimensionRouteAllowed {
  allowed: true;
  reason: 'default-dimension' | 'switch-context-active';
  dimension: Dimension;
  contextId: string | null;
  expiresAt: string | null;
  institutionId: string | null;
}

export type DimensionRouteDecision = DimensionRouteAllowed | DimensionRouteDenial;

/**
 * 前端路由守卫：未持有有效切换上下文不得进入**非默认维度**路由（DASH-SWITCH-004），
 * 上下文到期返回 `SWITCH_CONTEXT_EXPIRED` 并要求回到默认维度（DASH-SWITCH-006）。
 *
 * 默认维度（机构运营）属初始/回落状态，无需上下文即可访问；反向切换仍须重新输入密码
 * （由 `switchDimension` 每次都要求密码保证）。Mock 不做后端防护（真实后端责任）。
 */
export function guardDimensionRoute(options: DimensionRouteGuardOptions): DimensionRouteDecision {
  const now = typeof options?.now === 'number' ? options.now : Date.now();
  const requestId = isNonEmptyString(options?.requestId) ? options.requestId : createSwitchRequestId(now);

  const deny = (error: SwitchContextGuardErrorCode): DimensionRouteDenial => ({
    success: false,
    error,
    message: SWITCH_ERROR_MESSAGES[error],
    requestId,
    allowed: false,
    httpStatus: error === 'SWITCH_CONTEXT_EXPIRED' ? 401 : 403,
    defaultDimension: DEFAULT_DIMENSION,
    contextId: null,
  });

  if (!isDimension(options?.targetDimension)) {
    // 未识别维度不是默认维度，同样视为未持有访问上下文
    return deny('SWITCH_PASSWORD_REQUIRED');
  }

  if (options.targetDimension === DEFAULT_DIMENSION) {
    const snapshot = readSwitchContext(now);
    return {
      allowed: true,
      reason: 'default-dimension',
      dimension: DEFAULT_DIMENSION,
      contextId: snapshot.contextId,
      expiresAt: snapshot.expiresAt,
      institutionId: snapshot.institutionId,
    };
  }

  const snapshot = readSwitchContext(now);
  if (snapshot.expired) {
    return deny('SWITCH_CONTEXT_EXPIRED');
  }
  if (!snapshot.active) {
    return deny('SWITCH_PASSWORD_REQUIRED');
  }
  if (snapshot.dimension !== options.targetDimension) {
    // 上下文绑定到另一维度：不能用于打开目标维度（SPEC §推荐校验流程 3）
    return deny('SWITCH_PASSWORD_REQUIRED');
  }

  return {
    allowed: true,
    reason: 'switch-context-active',
    dimension: snapshot.dimension,
    contextId: snapshot.contextId,
    expiresAt: snapshot.expiresAt,
    institutionId: snapshot.institutionId,
  };
}

/**
 * DASH-SWITCH-011：维度切换入口只在大厅路由渲染；护士台路由恒为 false。
 * 未识别路由一律 false（Mock 侧白名单，真实权限仍归后台）。
 */
export function isDimensionSwitchAvailableForRoute(route: string): boolean {
  if (typeof route !== 'string') {
    return false;
  }
  const path = route.split('?')[0].split('#')[0];
  if (path === NURSE_ROUTE_PREFIX || path.startsWith(`${NURSE_ROUTE_PREFIX}/`)) {
    return false;
  }
  return path === HALL_ROUTE_PREFIX || path.startsWith(`${HALL_ROUTE_PREFIX}/`);
}

/* ======================================================================== *
 * DASH-SWITCH-005 防重放（Mock 侧仅保证唯一 contextId + 携带机制）
 * DASH-SWITCH-007 旧响应不覆盖（requestId 序列闸门）
 * DASH-SWITCH-009 机构专用密码策略声明
 * ======================================================================== */

/** DASH-SWITCH-005：后续请求携带上下文的 header。 */
export function buildSwitchContextHeaders(contextId: string): Record<string, string> {
  return { [SWITCH_CONTEXT_HEADER]: contextId };
}

export interface ResponseSequenceGate {
  /** 发起新请求：登记为最新 requestId。 */
  begin(requestId: string): string;
  /** 仅当响应属于最新请求时返回 true（迟到响应不覆盖新视图）。 */
  accept(requestId: string): boolean;
  latestRequestId(): string | null;
}

/** DASH-SWITCH-007：前端「只处理最新请求响应」的最小实现（Mock 提供，非后端责任）。 */
export function createResponseSequenceGate(): ResponseSequenceGate {
  let latest: string | null = null;
  return {
    begin(requestId: string) {
      latest = requestId;
      return requestId;
    },
    accept(requestId: string) {
      return latest !== null && requestId === latest;
    },
    latestRequestId() {
      return latest;
    },
  };
}

/** DASH-SWITCH-009：机构级专用密码策略（Mock 不验证隔离，只声明契约）。 */
export interface InstitutionSwitchPolicy {
  institutionId: string;
  scope: 'institution';
  prompt: string;
  requiresConfiguredPassword: true;
  hasUniversalFallbackPassword: false;
  isolationVerifiedLocally: false;
  isolationVerifiedBy: string;
  passwordMaterialStoredInBrowser: false;
}

export function describeInstitutionSwitchPolicy(institutionId: string): InstitutionSwitchPolicy {
  return {
    institutionId,
    scope: 'institution',
    prompt: INSTITUTION_SWITCH_PASSWORD_PROMPT,
    requiresConfiguredPassword: true,
    hasUniversalFallbackPassword: false,
    isolationVerifiedLocally: false,
    isolationVerifiedBy: 'real-backend（S2；Mock 不验证 A/B 机构隔离）',
    passwordMaterialStoredInBrowser: false,
  };
}

/* ======================================================================== *
 * 测试与演示辅助
 * ======================================================================== */

/**
 * 存储快照（测试/审计用）：本模块写入的全部键值，用于证明**密码原文不落盘**。
 * 只读取本模块拥有的键，不枚举 localStorage 中的其他数据。
 */
export function getMockSwitchStorageSnapshot(): Record<string, string> {
  const { storage } = resolveStorage();
  const snapshot: Record<string, string> = {};
  const contextKeys = [
    MOCK_SWITCH_STORAGE_KEYS.contextId,
    MOCK_SWITCH_STORAGE_KEYS.contextDimension,
    MOCK_SWITCH_STORAGE_KEYS.contextExpiresAt,
    MOCK_SWITCH_STORAGE_KEYS.contextInstitutionId,
  ];
  for (const key of [...contextKeys, ...attemptKeysTouched]) {
    const value = storage.getItem(key);
    if (value !== null) {
      snapshot[key] = value;
    }
  }
  return snapshot;
}

/**
 * 复位 Mock 状态（限流计数 + 上下文 + 上下文序号）。
 * 只清理本模块写过的键，不做 localStorage.clear()，不触碰其他模块数据。
 */
export function resetMockSwitchState(): void {
  const { storage } = resolveStorage();
  clearContextFrom(storage);
  for (const key of attemptKeysTouched) {
    storage.removeItem(key);
  }
  attemptKeysTouched.clear();
  contextSequence = 0;
}
