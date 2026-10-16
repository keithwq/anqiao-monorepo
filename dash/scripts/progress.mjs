import { mkdirSync, readFileSync, readdirSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve, relative, sep, join, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { validateAuditEvidence } from './audit-evidence.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const state = JSON.parse(read('docs/traceability/progress.json'));
const statusNames = { draft: '规格草案', planned: '待实现', implemented: '已实现', 'independently-accepted': '独立验收', 'production-ready': '生产就绪' };
const stageNames = { done: '已完成', active: '进行中', pending: '未开始' };
const fail = (message) => { throw new Error(message); };
const requireFile = (path) => {
  if (typeof path !== 'string' || path.length === 0) fail('证据或来源路径为空');
  const full = resolve(root, path);
  const rel = relative(root, full);
  if (isAbsolute(rel) || rel.startsWith(`..${sep}`) || rel === '..' || !existsSync(full) || !statSync(full).isFile()) fail(`来源/证据文件不存在或越界：${path}`);
  if (statSync(full).size === 0) fail(`来源/证据文件为空：${path}`);
};
const evidence = (entry, key) => {
  if (!Array.isArray(entry[key]) || entry[key].length === 0) fail(`${entry.id} 缺少 ${key}，不能声明 ${entry.status}`);
  entry[key].forEach(requireFile);
};

if (state.version !== 1 || typeof state.scopeFrozen !== 'boolean') fail('进度数据版本或范围状态无效');
if (!Array.isArray(state.stages) || !Array.isArray(state.acceptanceStates) || !Array.isArray(state.history) || !Array.isArray(state.roles)) fail('进度数据集合缺失');
if (new Set(state.stages.map((s) => s.id)).size !== state.stages.length || !state.stages.some((s) => s.id === state.currentStage)) fail('阶段 ID 重复或当前阶段不存在');
for (const stage of state.stages) {
  if (!(stage.status in stageNames)) fail(`未知阶段状态：${stage.status}`);
  requireFile(stage.source);
}
state.history.forEach((h) => requireFile(h.source));

const baselinePath = 'docs/spec/commercial-cockpit.md';
const baseline = [...read(baselinePath).matchAll(/^\| (DASH-[A-Z0-9-]+) \| ([^|]+) \| ([^|]+) \|$/gm)]
  .map((m) => ({ id: m[1], title: m[2].trim(), note: m[3].trim(), source: baselinePath }));
if (baseline.length === 0 || new Set(baseline.map((b) => b.id)).size !== baseline.length) fail('产品基线编号为空或重复');

const specPaths = state.specPaths ?? ['docs/spec/institution-boards.md', 'docs/spec/perspective-switch.md'];
const frozenSpecs = state.frozenSpecs ?? {};
const cases = specPaths.flatMap((path) => {
  const text = read(path);
  return [...text.matchAll(/^### (DASH-[A-Z0-9-]+)\r?\n([\s\S]*?)(?=^### |^## |$(?![\s\S]))/gm)].map((m) => ({
    id: m[1], source: path, body: m[2].trim(),
    title: state.acceptanceLabels[m[1]] ?? fail(`缺少验收名称：${m[1]}`),
    category: m[1].startsWith('DASH-NURSE-') || m[1] === 'DASH-SWITCH-011' ? '护士台' : m[1].startsWith('DASH-SWITCH-') || m[1].startsWith('DASH-HALL-') ? '大厅' : '共用能力',
    status: 'draft', implementationEvidence: [], auditEvidence: [], productionEvidence: []
  }));
});
const ids = new Set(cases.map((c) => c.id));
if (cases.length === 0 || ids.size !== cases.length) fail('验收编号为空或重复');
const stateIds = new Set();
for (const entry of state.acceptanceStates) {
  if (!ids.has(entry.id) || stateIds.has(entry.id)) fail(`无效或重复追踪编号：${entry.id}`);
  stateIds.add(entry.id);
  if (!(entry.status in statusNames)) fail(`未知验收状态：${entry.status}`);
  const target = cases.find((c) => c.id === entry.id);
  // 已验收的项允许 specVersion 与当前 frozenSpecs 不一致（审计时的版本可能早于当前版本）
  if (entry.status !== 'draft' && entry.status !== 'independently-accepted' && !state.scopeFrozen) {
    const frozenVersion = frozenSpecs[target.source];
    if (!frozenVersion || entry.specVersion !== frozenVersion || !read(target.source).includes(`版本：${frozenVersion}`)) fail('未冻结对应切片或版本不匹配，不能升级验收状态');
  }
  if (['implemented', 'independently-accepted', 'production-ready'].includes(entry.status)) evidence(entry, 'implementationEvidence');
  if (['independently-accepted', 'production-ready'].includes(entry.status)) {
    evidence(entry, 'auditEvidence');
    validateAuditEvidence(entry, target.source, root, requireFile);
  }
  if (entry.status === 'production-ready') evidence(entry, 'productionEvidence');
  target.status = entry.status;
  for (const key of ['implementationEvidence', 'auditEvidence', 'productionEvidence']) {
    if (entry[key] !== undefined && !Array.isArray(entry[key])) fail(`${entry.id} 的 ${key} 应为文件数组`);
    target[key] = entry[key] ?? [];
    target[key].forEach(requireFile);
  }
}

// 阶段状态推导：声明了 track 前缀的阶段，状态由验收编号数据自动推导（消除手工维护漂移）。
// 规则：全部 draft → pending；存在非 draft 且未全部独立验收 → active；全部 independently-accepted/production-ready → done。
const deriveStageStatus = (prefixes) => {
  const tracked = cases.filter((c) => prefixes.some((p) => c.id.startsWith(p)));
  if (tracked.length === 0) return null;
  if (tracked.every((c) => c.status === 'draft')) return 'pending';
  return tracked.every((c) => ['independently-accepted', 'production-ready'].includes(c.status)) ? 'done' : 'active';
};
for (const stage of state.stages) {
  if (Array.isArray(stage.track) && stage.track.length > 0) {
    const derived = deriveStageStatus(stage.track);
    if (derived) {
      stage.declaredStatus = stage.status;
      stage.status = derived;
      stage.statusSource = '由验收编号数据推导';
    }
  }
}

const decisionsPath = 'docs/engineering/open-decisions.md';
const decisionsText = read(decisionsPath);
const open = [...decisionsText.matchAll(/^\| (OPEN-\d+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/gm)]
  .map((m) => ({ id: m[1], title: m[2].trim(), known: m[3].trim(), impact: m[4].trim(), next: m[5].trim(), status: 'open', source: decisionsPath }));
const closed = [...decisionsText.matchAll(/^### (OPEN-\d+)：已关闭[^\r\n]*\r?\n([\s\S]*?)(?=^### |$(?![\s\S]))/gm)]
  .map((m) => ({ id: m[1], title: m[2].trim().split(/\r?\n/)[0].split('已同时回填')[0].trim(), status: 'closed', source: decisionsPath }));
if (new Set([...open, ...closed].map((d) => d.id)).size !== open.length + closed.length) fail('开放与关闭决定编号重复');
const documents = {};
const collectDocs = (dir) => {
  for (const entry of readdirSync(resolve(root, dir), { withFileTypes: true })) {
    const path = join(dir, entry.name).replaceAll('\\', '/');
    if (entry.isDirectory()) collectDocs(path);
    else if (entry.name.endsWith('.md')) documents[path] = read(path);
  }
};
collectDocs('docs');
for (const path of ['AGENTS.md', 'README.md']) documents[path] = read(path);
const counts = {
  baseline: baseline.length, total: cases.length,
  implemented: cases.filter((c) => ['implemented', 'independently-accepted', 'production-ready'].includes(c.status)).length,
  accepted: cases.filter((c) => ['independently-accepted', 'production-ready'].includes(c.status)).length,
  production: cases.filter((c) => c.status === 'production-ready').length,
  open: open.length, closed: closed.length,
  docs: Object.keys(documents).length
};
const snapshot = { ...state, generatedAt: new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'medium' }).format(new Date()), baseline, cases, open, closed, documents, counts, statusNames, stageNames };
const serialized = JSON.stringify(snapshot).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
const template = read('scripts/progress-template.html');
if (!template.includes('@@PROGRESS_DATA@@')) fail('页面模板缺少快照插入点');
const output = resolve(root, '.artifacts/progress.html');
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, template.replace('@@PROGRESS_DATA@@', () => serialized));
console.log(JSON.stringify({ page: output, counts, scopeFrozen: state.scopeFrozen }, null, 2));
if (!process.argv.includes('--no-open') && !process.env.CI) {
  const url = pathToFileURL(output).href;
  const [command, args] = process.platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  const child = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => console.log('请手动打开上方 HTML 文件。'));
  child.unref();
}
