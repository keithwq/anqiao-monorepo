/**
 * DASH-UI-DEBT-001 执行前 SHA-256 全量核对（零依赖，node 内置 crypto）。
 * 用法：node docs/reference/handoffs/DASH-UI-DEBT-001/20261016-debt-ui001/tools/verify-inputs.mjs
 * 退出码：0 = 全部一致；1 = 存在不一致（任务包要求：停止并报告阻塞）。
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// 本脚本位于 <repo>/docs/reference/handoffs/DASH-UI-DEBT-001/<run>/tools/，工作区根为上溯五级；可用 DASH_ROOT 覆盖
const root = process.env.DASH_ROOT ? resolve(process.env.DASH_ROOT) : resolve(dirname(fileURLToPath(import.meta.url)), '../../../../../../');
const inputsPath = 'docs/engineering/task-packages/DASH-UI-DEBT-001.inputs.json';
const inputs = JSON.parse(readFileSync(resolve(root, inputsPath), 'utf8'));

let checked = 0;
let matched = 0;
const mismatches = [];
for (const group of ['frozenInputs', 'baselineWorktree']) {
  for (const [path, expected] of Object.entries(inputs[group] ?? {})) {
    checked += 1;
    let actual;
    try {
      actual = createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex').toUpperCase();
    } catch {
      actual = '(missing)';
    }
    if (actual === expected) matched += 1;
    else mismatches.push({ group, path, expected, actual });
  }
}

console.log(`command: verify-inputs.mjs (DASH-UI-DEBT-001)`);
console.log(`time: ${new Date().toISOString()}`);
console.log(`checked ${checked}; matched ${matched}; mismatched ${mismatches.length}`);
for (const m of mismatches) console.log(`  MISMATCH [${m.group}] ${m.path}\n    exp ${m.expected}\n    act ${m.actual}`);
console.log(mismatches.length === 0 ? 'RESULT: PASS' : 'RESULT: FAIL —— 停止并报告阻塞');
process.exit(mismatches.length === 0 ? 0 : 1);
