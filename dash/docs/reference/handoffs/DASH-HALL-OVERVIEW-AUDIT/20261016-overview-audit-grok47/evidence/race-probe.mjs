import { createHallOverviewController } from '../../../../../../src/features/hall-overview/index.ts';

const base = 1_776_000_000_000;
const validSnapshot = (space, validUntilOffset) => ({
  kind: 'snapshot',
  snapshot: {
    schemaVersion: 'hall-ops/1',
    space,
    institutionLabel: space === 'demo' ? '示例养老机构' : '不应出现',
    snapshotId: `${space}-RACE`,
    generatedAt: new Date(base).toISOString(),
    validUntil: new Date(base + validUntilOffset).toISOString(),
    beds: { totalBeds: 40, occupied: 24, vacant: 12, reserved: 4 },
  },
});

const controller = createHallOverviewController({
  loadOverview: async (space) => {
    if (space === 'demo') return validSnapshot('demo', 1000);
    return { kind: 'not-connected' };
  },
  now: () => base,
});

await controller.load('demo');
const before = controller.getState().status;
await controller.load('real');
await new Promise((resolve) => setTimeout(resolve, 1200));
const after = controller.getState();
console.log(
  JSON.stringify({
    before,
    after: { space: after.space, status: after.status, snapshot: after.snapshot, rate: after.occupancyRate },
    leakedDemo: after.snapshot !== null || after.status === 'expired' || after.status === 'ready',
  })
);
controller.dispose();
