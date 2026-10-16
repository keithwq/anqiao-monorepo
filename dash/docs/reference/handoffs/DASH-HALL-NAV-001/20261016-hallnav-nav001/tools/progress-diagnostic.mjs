import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
const root = process.cwd();
const p = resolve(root, 'docs/traceability/progress.json');
const raw = readFileSync(p, 'utf8');
const state = JSON.parse(raw);
const missing = state.history.map((h, i) => (typeof h.source === 'string' && h.source.length > 0 ? null : i)).filter((i) => i !== null);
console.log('history length:', state.history.length);
console.log('entries missing source (architect-appended):', JSON.stringify(missing));
const fixed = JSON.parse(raw);
for (const i of missing) fixed.history[i].source = 'docs/engineering/task-packages/DASH-HALL-NAV-001.md';
const dir = resolve(root, '.tmp_verify');
mkdirSync(dir, { recursive: true });
writeFileSync(resolve(dir, 'progress.json'), JSON.stringify(fixed, null, 2), 'utf8');
const target = resolve(root, 'docs/traceability/progress.json');
const backup = resolve(dir, 'progress.json.original');
writeFileSync(backup, raw, 'utf8');
try {
  writeFileSync(target, JSON.stringify(fixed, null, 2), 'utf8');
  const r = spawnSync(process.execPath, ['scripts/progress.mjs', '--no-open'], { cwd: root, encoding: 'utf8' });
  console.log('--- progress.mjs stdout ---');
  console.log(r.stdout);
  console.log('--- progress.mjs stderr ---');
  console.log(r.stderr);
  console.log('exit code with sources restored:', r.status);
} finally {
  writeFileSync(target, raw, 'utf8');
  const after = readFileSync(target, 'utf8');
  console.log('restored byte-identical:', after === raw);
}
