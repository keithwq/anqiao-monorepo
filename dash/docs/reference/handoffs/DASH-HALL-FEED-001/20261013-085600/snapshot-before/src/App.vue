<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue';
import {
  createHallOverviewController,
  createDemoHallOverviewProvider,
  createRealHallOverviewProvider,
  type HallOverviewState,
  type HallOverviewSpace,
  type HallOverviewProvider,
} from './features/hall-overview/index.ts';

type TestScenario = 'standard' | 'empty' | 'expired' | 'invalid' | 'error';

const activeScenario = ref<TestScenario>('standard');
const state = ref<HallOverviewState>({
  space: 'demo',
  status: 'loading',
  snapshot: null,
  occupancyRate: null,
});

const clockOffsetMs = ref(0);
const getNow = () => Date.now() + clockOffsetMs.value;

// Custom scenario provider implementation for comprehensive browser verification
const customProvider: HallOverviewProvider = async (space, ctx) => {
  if (space === 'real') {
    const realProvider = createRealHallOverviewProvider();
    return realProvider(space, ctx);
  }

  // Demo space handling based on selected scenario
  const currentNow = getNow();
  if (activeScenario.value === 'error') {
    throw new Error('Simulated upstream network error');
  }

  if (activeScenario.value === 'invalid') {
    return {
      kind: 'snapshot',
      snapshot: {
        schemaVersion: 'hall-ops/1',
        space: 'demo',
        institutionLabel: '示例养老机构',
        snapshotId: `SIM-INVALID-${currentNow}`,
        generatedAt: new Date(currentNow).toISOString(),
        validUntil: new Date(currentNow + 300000).toISOString(),
        beds: { totalBeds: 40, occupied: 24, vacant: 12, reserved: 5 }, // Invariant broken: sum is 41 != 40
      },
    };
  }

  if (activeScenario.value === 'empty') {
    return {
      kind: 'snapshot',
      snapshot: {
        schemaVersion: 'hall-ops/1',
        space: 'demo',
        institutionLabel: '示例养老机构',
        snapshotId: `SIM-EMPTY-${currentNow}`,
        generatedAt: new Date(currentNow).toISOString(),
        validUntil: new Date(currentNow + 300000).toISOString(),
        beds: { totalBeds: 0, occupied: 0, vacant: 0, reserved: 0 },
      },
    };
  }

  if (activeScenario.value === 'expired') {
    return {
      kind: 'snapshot',
      snapshot: {
        schemaVersion: 'hall-ops/1',
        space: 'demo',
        institutionLabel: '示例养老机构',
        snapshotId: `SIM-EXPIRED-${currentNow}`,
        generatedAt: new Date(currentNow - 600000).toISOString(),
        validUntil: new Date(currentNow - 60000).toISOString(), // expired 1 minute ago
        beds: { totalBeds: 40, occupied: 24, vacant: 12, reserved: 4 },
      },
    };
  }

  // Standard scenario
  const demoProvider = createDemoHallOverviewProvider({ now: getNow });
  return demoProvider(space, ctx);
};

let controller: ReturnType<typeof createHallOverviewController> | null = null;

onMounted(() => {
  controller = createHallOverviewController({
    loadOverview: customProvider,
    now: getNow,
  });

  controller.subscribe((newState) => {
    state.value = newState;
  });

  // Load initial demo
  controller.load('demo');
});

onUnmounted(() => {
  if (controller) {
    controller.dispose();
  }
});

async function switchSpace(newSpace: HallOverviewSpace) {
  if (controller) {
    await controller.load(newSpace);
  }
}

async function refreshData() {
  if (controller) {
    await controller.load(state.value.space);
  }
}

async function setScenario(scenario: TestScenario) {
  activeScenario.value = scenario;
  if (controller) {
    await controller.load('demo');
  }
}

const formattedOccupancyRate = computed(() => {
  if (state.value.occupancyRate === null) return '—';
  return `${(state.value.occupancyRate * 100).toFixed(1)}%`;
});

const statusLabel = computed(() => {
  switch (state.value.status) {
    case 'ready':
      return '正常供数';
    case 'loading':
      return '加载中';
    case 'empty':
      return '零床位空态';
    case 'not-connected':
      return '未接入';
    case 'invalid-data':
      return '数据校验未通过';
    case 'expired':
      return '快照已过期';
    case 'error':
      return '请求异常';
    default:
      return state.value.status;
  }
});

const distributionPercentages = computed(() => {
  const beds = state.value.snapshot?.beds;
  if (!beds || beds.totalBeds <= 0) {
    return { occupied: 0, vacant: 0, reserved: 0 };
  }
  return {
    occupied: (beds.occupied / beds.totalBeds) * 100,
    vacant: (beds.vacant / beds.totalBeds) * 100,
    reserved: (beds.reserved / beds.totalBeds) * 100,
  };
});
</script>

<template>
  <div class="cockpit-container">
    <!-- Top Cockpit Header -->
    <header class="cockpit-header">
      <div class="header-left">
        <h1 class="main-title">
          机构运营概览
        </h1>
        <div class="meta-tags">
          <span class="meta-tag institution-tag">
            机构：{{ state.snapshot ? state.snapshot.institutionLabel : (state.space === 'real' ? '未连接机构' : '—') }}
          </span>
          <span
            class="meta-tag source-tag"
            :class="state.space === 'demo' ? 'badge-demo' : 'badge-real'"
          >
            {{ state.space === 'demo' ? '演示来源 (合成)' : '真实来源 (未接入)' }}
          </span>
          <span
            class="meta-tag status-tag"
            :class="`status-${state.status}`"
          >
            {{ statusLabel }}
          </span>
        </div>
      </div>

      <div class="header-center">
        <div
          v-if="state.snapshot"
          class="snapshot-time-info"
        >
          <span class="time-label">快照生成：{{ state.snapshot.generatedAt }}</span>
          <span
            v-if="state.status === 'expired'"
            class="expired-badge"
          >已过期</span>
          <span
            v-else
            class="time-label valid-until"
          >有效至：{{ state.snapshot.validUntil }}</span>
        </div>
        <div
          v-else
          class="snapshot-time-info muted"
        >
          快照时间：—
        </div>
      </div>

      <div class="header-right">
        <!-- Source Toggle Buttons (Keyboard accessible) -->
        <div
          class="toggle-group"
          role="group"
          aria-label="数据来源选择"
        >
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: state.space === 'demo' }"
            :aria-pressed="state.space === 'demo'"
            @click="switchSpace('demo')"
          >
            演示数据
          </button>
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: state.space === 'real' }"
            :aria-pressed="state.space === 'real'"
            @click="switchSpace('real')"
          >
            真实数据
          </button>
        </div>

        <button
          type="button"
          class="refresh-btn"
          aria-label="刷新快照数据"
          @click="refreshData"
        >
          <span class="refresh-icon">↻</span> 刷新
        </button>
      </div>
    </header>

    <!-- Expired Warning Banner -->
    <div
      v-if="state.status === 'expired'"
      class="alert-banner alert-expired"
      role="alert"
    >
      <span class="alert-icon">⚠️</span>
      <span class="alert-text">
        注意：当前快照已超过有效期（已过期）。按大厅看板安全契约，仅保留同来源历史快照供参考，不得作为新鲜数据。
      </span>
    </div>

    <!-- Empty State Banner -->
    <div
      v-if="state.status === 'empty'"
      class="alert-banner alert-info"
    >
      <span class="alert-icon">ℹ️</span>
      <span class="alert-text">当前机构床位总数为 0，系统处于零床位空态，入住率不计算。</span>
    </div>

    <!-- Main Content Area -->
    <main class="cockpit-body">
      <!-- Loading State -->
      <div
        v-if="state.status === 'loading'"
        class="state-panel loading-panel"
      >
        <div class="spinner" />
        <h2 class="panel-title">
          正在加载大厅运营快照...
        </h2>
        <p class="panel-desc">
          已清除上一来源数字，正在拉取最新快照
        </p>
      </div>

      <!-- Real Not Connected State -->
      <div
        v-else-if="state.status === 'not-connected'"
        class="state-panel not-connected-panel"
      >
        <div class="panel-icon">
          🔒
        </div>
        <h2 class="panel-title">
          真实数据未接入
        </h2>
        <p class="panel-desc">
          当前切片严格隔离真实与演示来源。真实后台 MySQL 聚合与鉴权接口尚未连接，真实供数不返回任何示例或虚构数字。
        </p>
        <div class="panel-hint">
          后续将通过共同后台授权聚合接口接入，前端绝不以演示数据兜底。
        </div>
      </div>

      <!-- Invalid Data State -->
      <div
        v-else-if="state.status === 'invalid-data'"
        class="state-panel invalid-panel"
      >
        <div class="panel-icon">
          ⚠️
        </div>
        <h2 class="panel-title">
          数据校验未通过 (invalid-data)
        </h2>
        <p class="panel-desc">
          上游返回数据不符合 hall-ops/1 契约（如床位守恒校验 occupied + vacant + reserved ≠ totalBeds 或字段缺失）。
        </p>
        <div class="panel-hint">
          已执行熔断清理：清空全部数字，禁止把坏数据当做有效数字展示。
        </div>
      </div>

      <!-- Error State -->
      <div
        v-else-if="state.status === 'error'"
        class="state-panel error-panel"
      >
        <div class="panel-icon">
          ✕
        </div>
        <h2 class="panel-title">
          快照获取异常 (error)
        </h2>
        <p class="panel-desc">
          上游服务不可用或网络异常。上一来源数字已清除，请点击上方“刷新”重试。
        </p>
      </div>

      <!-- Normal / Expired / Empty Display -->
      <div
        v-else
        class="dashboard-grid"
      >
        <!-- 4 Bed Metric Cards -->
        <section
          class="cards-row"
          aria-label="床位核心指标"
        >
          <div class="metric-card card-total">
            <div class="card-label">
              总床位数
            </div>
            <div class="card-value">
              {{ state.snapshot?.beds.totalBeds ?? '—' }}
            </div>
            <div class="card-sub">
              编制床位总量
            </div>
          </div>

          <div class="metric-card card-occupied">
            <div class="card-label">
              在住床位
            </div>
            <div class="card-value highlight-cyan">
              {{ state.snapshot?.beds.occupied ?? '—' }}
            </div>
            <div class="card-sub">
              实际入住长者占用
            </div>
          </div>

          <div class="metric-card card-vacant">
            <div class="card-label">
              空闲床位
            </div>
            <div class="card-value highlight-green">
              {{ state.snapshot?.beds.vacant ?? '—' }}
            </div>
            <div class="card-sub">
              可用可安排床位
            </div>
          </div>

          <div class="metric-card card-reserved">
            <div class="card-label">
              预约保留
            </div>
            <div class="card-value highlight-amber">
              {{ state.snapshot?.beds.reserved ?? '—' }}
            </div>
            <div class="card-sub">
              意向定金/保留床位
            </div>
          </div>
        </section>

        <!-- Aggregated Occupancy & Distribution Section -->
        <section
          class="analysis-row"
          aria-label="运营入住率与分布"
        >
          <!-- Left: Occupancy Rate Panel -->
          <div class="analysis-panel rate-panel">
            <div class="panel-header">
              <span class="panel-heading">实时入住率</span>
              <span class="formula-tip">口径：在住床位 ÷ 总床位数</span>
            </div>
            <div class="rate-display">
              <span class="rate-number">{{ formattedOccupancyRate }}</span>
            </div>
            <div class="rate-status-info">
              <span v-if="state.status === 'empty'">总床位为 0，入住率为空态</span>
              <span v-else-if="state.status === 'expired'">快照已过期（保留历史计算值）</span>
              <span v-else>运营健康度良好 · 快照同步正常</span>
            </div>
          </div>

          <!-- Right: Bed Composition Distribution -->
          <div class="analysis-panel composition-panel">
            <div class="panel-header">
              <span class="panel-heading">床位构成分布</span>
              <span class="composition-summary">
                在住 {{ state.snapshot?.beds.occupied ?? 0 }} ·
                空闲 {{ state.snapshot?.beds.vacant ?? 0 }} ·
                保留 {{ state.snapshot?.beds.reserved ?? 0 }}
              </span>
            </div>

            <!-- Stacked Proportion Bar -->
            <div class="bar-container">
              <div class="stacked-bar">
                <div
                  class="bar-segment segment-occupied"
                  :style="{ width: `${distributionPercentages.occupied}%` }"
                  :title="`在住: ${distributionPercentages.occupied.toFixed(1)}%`"
                />
                <div
                  class="bar-segment segment-vacant"
                  :style="{ width: `${distributionPercentages.vacant}%` }"
                  :title="`空闲: ${distributionPercentages.vacant.toFixed(1)}%`"
                />
                <div
                  class="bar-segment segment-reserved"
                  :style="{ width: `${distributionPercentages.reserved}%` }"
                  :title="`保留: ${distributionPercentages.reserved.toFixed(1)}%`"
                />
              </div>
            </div>

            <!-- Distribution Legend -->
            <div class="legend-row">
              <div class="legend-item">
                <span class="dot dot-occupied" />
                <span class="legend-title">在住床位</span>
                <span class="legend-val">{{ distributionPercentages.occupied.toFixed(1) }}%</span>
              </div>
              <div class="legend-item">
                <span class="dot dot-vacant" />
                <span class="legend-title">空闲床位</span>
                <span class="legend-val">{{ distributionPercentages.vacant.toFixed(1) }}%</span>
              </div>
              <div class="legend-item">
                <span class="dot dot-reserved" />
                <span class="legend-title">预约保留</span>
                <span class="legend-val">{{ distributionPercentages.reserved.toFixed(1) }}%</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>

    <!-- Cockpit Footer -->
    <footer class="cockpit-footer">
      <div class="footer-left">
        <span class="compliance-badge">商业切片合规约束</span>
        <span class="compliance-text">
          大厅运营概览只读展示机构床位聚合快照；不展示长者姓名、床号、风险排行或设备标识；不提供业务写操作。
        </span>
      </div>

      <!-- Test & Verification Helpers (Allowed per SPEC DASH-HALL-OVERVIEW-004) -->
      <div
        class="test-scenario-controls"
        aria-label="测试场景触发器"
      >
        <span class="test-label">验证场景：</span>
        <button
          type="button"
          class="test-btn"
          :class="{ active: state.space === 'demo' && activeScenario === 'standard' }"
          @click="setScenario('standard')"
        >
          标准演示 (40/24/12/4)
        </button>
        <button
          type="button"
          class="test-btn"
          :class="{ active: state.space === 'demo' && activeScenario === 'empty' }"
          @click="setScenario('empty')"
        >
          零床位空态 (0/0/0/0)
        </button>
        <button
          type="button"
          class="test-btn"
          :class="{ active: state.space === 'demo' && activeScenario === 'expired' }"
          @click="setScenario('expired')"
        >
          过期快照
        </button>
        <button
          type="button"
          class="test-btn"
          :class="{ active: state.space === 'demo' && activeScenario === 'invalid' }"
          @click="setScenario('invalid')"
        >
          校验失败 (和≠总数)
        </button>
        <button
          type="button"
          class="test-btn"
          :class="{ active: state.space === 'demo' && activeScenario === 'error' }"
          @click="setScenario('error')"
        >
          网络错误
        </button>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.cockpit-container {
  display: flex;
  flex-direction: column;
  width: 100vw;
  height: 100vh;
  padding: 18px 24px 14px;
  background: radial-gradient(circle at 50% 20%, #111e38 0%, #080d1a 100%);
  color: #f1f5f9;
  user-select: none;
  box-sizing: border-box;
}

/* Header Styles */
.cockpit-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(56, 189, 248, 0.2);
  margin-bottom: 12px;
  flex-shrink: 0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.main-title {
  font-size: 26px;
  font-weight: 700;
  letter-spacing: 1.5px;
  color: #38bdf8;
  text-shadow: 0 0 12px rgba(56, 189, 248, 0.4);
}

.meta-tags {
  display: flex;
  gap: 8px;
}

.meta-tag {
  font-size: 13px;
  padding: 3px 10px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
}

.institution-tag {
  color: #cbd5e1;
}

.badge-demo {
  color: #38bdf8;
  border-color: rgba(56, 189, 248, 0.4);
  background: rgba(56, 189, 248, 0.1);
}

.badge-real {
  color: #a855f7;
  border-color: rgba(168, 85, 247, 0.4);
  background: rgba(168, 85, 247, 0.1);
}

.status-tag {
  font-weight: 500;
}

.status-ready {
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.4);
}

.status-not-connected {
  color: #94a3b8;
  border-color: rgba(148, 163, 184, 0.4);
}

.status-expired {
  color: #fbbf24;
  border-color: rgba(251, 191, 36, 0.5);
  background: rgba(251, 191, 36, 0.12);
}

.status-invalid-data,
.status-error {
  color: #f87171;
  border-color: rgba(248, 113, 113, 0.5);
  background: rgba(248, 113, 113, 0.12);
}

.header-center {
  font-size: 13px;
  color: #94a3b8;
}

.snapshot-time-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.expired-badge {
  background: #dc2626;
  color: #fff;
  padding: 2px 8px;
  border-radius: 3px;
  font-weight: 600;
  font-size: 12px;
  letter-spacing: 0.5px;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toggle-group {
  display: inline-flex;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(56, 189, 248, 0.3);
  border-radius: 6px;
  padding: 2px;
}

.toggle-btn {
  background: transparent;
  color: #94a3b8;
  border: none;
  padding: 6px 14px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.toggle-btn:focus-visible {
  outline: 2px solid #38bdf8;
  outline-offset: 1px;
}

.toggle-btn.active {
  background: #0284c7;
  color: #ffffff;
  box-shadow: 0 0 10px rgba(2, 132, 199, 0.5);
}

.refresh-btn {
  background: rgba(30, 41, 59, 0.8);
  color: #e2e8f0;
  border: 1px solid rgba(148, 163, 184, 0.3);
  padding: 6px 14px;
  font-size: 13px;
  font-weight: 500;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s ease;
}

.refresh-btn:hover {
  background: rgba(51, 65, 85, 0.9);
  border-color: #38bdf8;
  color: #38bdf8;
}

.refresh-btn:focus-visible {
  outline: 2px solid #38bdf8;
  outline-offset: 1px;
}

/* Alert Banner */
.alert-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  margin-bottom: 12px;
  flex-shrink: 0;
}

.alert-expired {
  background: rgba(245, 158, 11, 0.18);
  border: 1px solid #f59e0b;
  color: #fef3c7;
}

.alert-info {
  background: rgba(56, 189, 248, 0.15);
  border: 1px solid #38bdf8;
  color: #e0f2fe;
}

/* Body and Grid */
.cockpit-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.state-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  background: rgba(15, 23, 42, 0.6);
  border: 1px dashed rgba(148, 163, 184, 0.3);
  border-radius: 10px;
  padding: 40px 20px;
}

.panel-icon {
  font-size: 56px;
  margin-bottom: 16px;
}

.panel-title {
  font-size: 24px;
  font-weight: 600;
  color: #f8fafc;
  margin-bottom: 12px;
}

.panel-desc {
  font-size: 15px;
  color: #94a3b8;
  max-width: 640px;
  line-height: 1.6;
  margin-bottom: 16px;
}

.panel-hint {
  font-size: 13px;
  color: #64748b;
  background: rgba(0, 0, 0, 0.3);
  padding: 6px 14px;
  border-radius: 4px;
}

.spinner {
  width: 44px;
  height: 44px;
  border: 4px solid rgba(56, 189, 248, 0.2);
  border-top-color: #38bdf8;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.dashboard-grid {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
}

/* 4 Cards Row */
.cards-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  flex-shrink: 0;
}

.metric-card {
  background: linear-gradient(135deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.8) 100%);
  border: 1px solid rgba(56, 189, 248, 0.25);
  border-radius: 10px;
  padding: 16px 20px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.card-label {
  font-size: 14px;
  color: #94a3b8;
  font-weight: 500;
  margin-bottom: 6px;
}

.card-value {
  font-size: 40px;
  font-weight: 700;
  line-height: 1.1;
  font-feature-settings: "tnum";
  font-variant-numeric: tabular-nums;
  color: #f8fafc;
  margin-bottom: 4px;
}

.card-sub {
  font-size: 12px;
  color: #64748b;
}

.highlight-cyan {
  color: #38bdf8;
  text-shadow: 0 0 16px rgba(56, 189, 248, 0.4);
}

.highlight-green {
  color: #34d399;
  text-shadow: 0 0 16px rgba(52, 211, 153, 0.4);
}

.highlight-amber {
  color: #fbbf24;
  text-shadow: 0 0 16px rgba(251, 191, 36, 0.4);
}

/* Analysis Row */
.analysis-row {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: 16px;
  min-height: 0;
}

.analysis-panel {
  background: linear-gradient(135deg, rgba(30, 41, 59, 0.6) 0%, rgba(15, 23, 42, 0.7) 100%);
  border: 1px solid rgba(56, 189, 248, 0.2);
  border-radius: 10px;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.panel-heading {
  font-size: 16px;
  font-weight: 600;
  color: #e2e8f0;
}

.formula-tip,
.composition-summary {
  font-size: 12px;
  color: #94a3b8;
}

.rate-display {
  display: flex;
  align-items: baseline;
  justify-content: center;
  margin: auto 0;
}

.rate-number {
  font-size: 58px;
  font-weight: 800;
  color: #38bdf8;
  letter-spacing: 1px;
  text-shadow: 0 0 24px rgba(56, 189, 248, 0.5);
  font-variant-numeric: tabular-nums;
}

.rate-status-info {
  font-size: 13px;
  color: #94a3b8;
  text-align: center;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.bar-container {
  margin: auto 0;
  padding: 12px 0;
}

.stacked-bar {
  display: flex;
  width: 100%;
  height: 32px;
  background: rgba(15, 23, 42, 0.9);
  border-radius: 6px;
  overflow: hidden;
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.bar-segment {
  height: 100%;
  transition: width 0.4s ease;
}

.segment-occupied {
  background: linear-gradient(90deg, #0284c7 0%, #38bdf8 100%);
}

.segment-vacant {
  background: linear-gradient(90deg, #059669 0%, #34d399 100%);
}

.segment-reserved {
  background: linear-gradient(90deg, #d97706 0%, #fbbf24 100%);
}

.legend-row {
  display: flex;
  justify-content: space-around;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.dot-occupied {
  background: #38bdf8;
  box-shadow: 0 0 8px #38bdf8;
}

.dot-vacant {
  background: #34d399;
  box-shadow: 0 0 8px #34d399;
}

.dot-reserved {
  background: #fbbf24;
  box-shadow: 0 0 8px #fbbf24;
}

.legend-title {
  color: #94a3b8;
}

.legend-val {
  color: #f1f5f9;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

/* Cockpit Footer */
.cockpit-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 10px;
  border-top: 1px solid rgba(56, 189, 248, 0.15);
  margin-top: 10px;
  flex-shrink: 0;
  font-size: 12px;
}

.footer-left {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #64748b;
}

.compliance-badge {
  background: rgba(255, 255, 255, 0.06);
  color: #94a3b8;
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 500;
}

.test-scenario-controls {
  display: flex;
  align-items: center;
  gap: 6px;
}

.test-label {
  color: #64748b;
  font-size: 12px;
}

.test-btn {
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: #94a3b8;
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.test-btn:hover {
  border-color: #38bdf8;
  color: #38bdf8;
}

.test-btn.active {
  background: rgba(56, 189, 248, 0.2);
  border-color: #38bdf8;
  color: #38bdf8;
  font-weight: 600;
}

/* Viewport Adjustments for 1280x720 */
@media (max-height: 800px) {
  .cockpit-container {
    padding: 10px 16px 8px;
  }
  .cockpit-header {
    padding-bottom: 8px;
    margin-bottom: 8px;
  }
  .main-title {
    font-size: 22px;
  }
  .cards-row {
    gap: 10px;
  }
  .metric-card {
    padding: 10px 14px;
  }
  .card-value {
    font-size: 34px;
  }
  .analysis-row {
    gap: 10px;
  }
  .analysis-panel {
    padding: 12px 16px;
  }
  .rate-number {
    font-size: 44px;
  }
  .stacked-bar {
    height: 24px;
  }
  .cockpit-footer {
    padding-top: 6px;
    margin-top: 6px;
  }
}
</style>
