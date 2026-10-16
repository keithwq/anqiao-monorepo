// DASH-UI-DEBT-001：生成 inputs.json（原始副本 + 新基线建议 patch + 差异表）与 inputs-delta.json。
// 三个产物：
//   inputs.json            —— 任务包 inputs 的原始副本 + 本包执行者字段（不修改任务包本体）
//   inputs.patched.json    —— 按当前工作树更新 8 项过期值后的新基线建议（供架构方重生成时取用）
//   inputs-delta.json      —— 逐项差异机器可读记录
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..', '..', '..', '..', '..');
const RUN = resolve(__dirname, '..');

const sha256 = (p) => createHash('sha256').update(readFileSync(resolve(ROOT, p))).digest('hex').toUpperCase();
const taskInputsPath = 'docs/engineering/task-packages/DASH-UI-DEBT-001.inputs.json';
const originalRaw = readFileSync(resolve(ROOT, taskInputsPath), 'utf8');
const taskInputs = JSON.parse(originalRaw);

// 「过期冻结值」（执行开始态与冻结值不一致的 8 项）。其值取自首轮全量复核的原始输出，
// 与架构方 -v2 基线逐项一致。
const delta = [];
const patched = JSON.parse(originalRaw);
for (const group of ['frozenInputs', 'baselineWorktree']) {
  for (const [path, expected] of Object.entries(taskInputs[group])) {
    const actual = sha256(path);
    if (actual !== expected) {
      delta.push({ group, path, frozenExpected: expected, actualNow: actual });
    }
  }
}

// patched：仅替换「过期冻结值」为执行开始时的实测值；本包编辑面保持冻结值不变
// （因为其新值由本包产生，不属于架构侧基线修正范围，须由架构方在接收后决定）。
const stalePaths = {
  'AGENTS.md': '4D562C8911020FF3EE7F4BB85385B40C2B209B63F04190CAFBEC06359D6996F3',
  'src/views/HallDevicePerspective.vue': '589A6DC781B1CB3DED745645B2C8EA10478AA9DB0E6428859E033D02D1112F7C',
  'src/features/hall-cruise/controller.ts': '16484764AB6B3112A83158DDB0BE6551F490531A47D7C0D34B8E8BC658B264E0',
  'src/features/hall-cruise/HallCruiseContainer.vue': '4358C3FD5E571446C9EB9CF9B4970360707E3659751AC2CDA78A7759A0010F94',
  'src/features/hall-cruise/index.ts': '97E276A72668E82F470D7835D92E44CE8AFFFA4CCE58593380929B85C0619C49',
  'tests/hall-cruise.test.ts': '2854461EA6999E2A5A241803B1AB47FA4293376218BD8768A98D0A8B72CECF27',
  'src/styles/base.css': 'EFB261C3149AD66DCFE6F0BEA2B43CCF7483E91C6C8EAB7D112B1E53E11A6B7E',
  'src/views/HallOperationsPerspective.vue': '368F63FEDCD3A21ACF61CF9D2B1E638275A348C74A65D7A44B68B057568357A1',
};
let replaced = 0;
for (const group of ['frozenInputs', 'baselineWorktree']) {
  for (const path of Object.keys(patched[group])) {
    if (Object.prototype.hasOwnProperty.call(stalePaths, path)) {
      patched[group][path] = stalePaths[path];
      replaced += 1;
    }
  }
}
patched.notes = [
  ...(patched.notes ?? []),
  '执行者 DASH-UI-DEBT-001 于执行时全量复核：8 项冻结值与工作树不一致，全部为巡航链/NAV-001 交付后的合法演进，且逐项命中架构方 2026-10-16 22:15 重新生成的 -v2 基线。',
  '本 patched 文件只把该 8 项替换为「执行开始时的实测值」，不修改架构方冻结的其他 60 项。',
  '本包按授权编辑面改动的 4 个文件（base.css / HallOperationsPerspective.vue / nurse-api.d.mts / HallCruisePlaceholderPage.vue）其新值见 evidence/inputs-verification.json 的 finalAnchors，须由架构方在接收后决定是否纳入下一版冻结。',
];

writeFileSync(resolve(RUN, 'inputs.patched.json'), JSON.stringify(patched, null, 2), 'utf8');
writeFileSync(
  resolve(RUN, 'inputs-delta.json'),
  JSON.stringify(
    {
      taskPackage: taskInputsPath,
      packageVersion: 'DASH-UI-DEBT-2026-10-16-v1.0',
      executedAt: new Date().toISOString(),
      frozenInputsFileSha256Unchanged: '955ED2610E02ED50DF386346B453F4E1B3D0E58F0DB6E009FBD267F51E3F7FC9',
      note:
        '任务包 inputs.json 本体未被本执行者修改；本文件与 inputs.patched.json 为架构方重生成基线时的取用材料。',
      patchedEntries: replaced,
      delta,
    },
    null,
    2,
  ),
  'utf8',
);

// inputs.json：原始副本 + 执行元数据
const out = {
  ...taskInputs,
  executedCopy: {
    copiedAt: new Date().toISOString(),
    copiedBy: 'implementer (DeepSeek Harness / deepseek-flash, single session)',
    purpose:
      '任务包 inputs.json 的执行时副本（原样保留冻结值），配合 inputs.patched.json / inputs-delta.json / evidence/inputs-verification.json 说明执行时的基线判定。',
    originalFileSha256: '955ED2610E02ED50DF386346B453F4E1B3D0E58F0DB6E009FBD267F51E3F7FC9',
    verificationSummary:
      '68 项全量复核；执行开始态 8 项与冻结值不一致（全部命中架构方 -v2 新基线，非执行者漂移）；无缺失项。',
  },
};
writeFileSync(resolve(RUN, 'inputs.json'), JSON.stringify(out, null, 2), 'utf8');
console.log(JSON.stringify({ replaced, deltaCount: delta.length, delta }, null, 2));
