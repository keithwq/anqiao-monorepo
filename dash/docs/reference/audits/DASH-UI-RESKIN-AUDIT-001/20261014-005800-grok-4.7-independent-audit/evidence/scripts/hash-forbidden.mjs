/**
 * Hash the files this audit must not change, plus the reskin edit surface,
 * so a later reader can see the worktree the audit actually ran against.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const paths = [
  'server/data/demo-beds.json',
  'server/data/demo-patients.json',
  'server/data/demo-observations.json',
  'server/data/demo-device-alerts.json',
  'server/data/demo-devices.json',
  'server/routes/nurse-api.mjs',
  'server/routes/switch-perspective.mjs',
  'server/routes/device-perspective.mjs',
  'server/routes/device-perspective.d.mts',
  'server/hall-api.mjs',
  'docs/spec/hall-device-perspective.md',
  'docs/spec/device-lifecycle.md',
  'docs/spec/delivery-evidence.md',
  'docs/engineering/task-packages/DASH-UI-RESKIN-001.md',
  'docs/engineering/reviews/DASH-UI-RESKIN-001-quality-check.md',
  'docs/traceability/progress.json',
  'src/views/HallDevicePerspective.vue',
  'src/views/HallOperationsPerspective.vue',
  'src/views/NurseStation.vue',
  'src/components/nurse/ObservationCard.vue',
  'src/components/nurse/BedList.vue',
  'src/components/nurse/PatientWorkspace.vue',
];

const rows = paths.map((path) => {
  const buf = readFileSync(resolve(path));
  return {
    path,
    sha256: createHash('sha256').update(buf).digest('hex').toUpperCase(),
    bytes: buf.length,
  };
});
const out = {
  generatedAt: new Date().toISOString(),
  note: 'Observed after the empty-ledger mutation was restored. demo-beds.json must equal the pre-mutation hash in evidence/raw/empty-ledger.json.',
  rows,
};
writeFileSync(process.argv[2], `${JSON.stringify(out, null, 2)}\n`);
console.log(`hashed ${rows.length}`);
