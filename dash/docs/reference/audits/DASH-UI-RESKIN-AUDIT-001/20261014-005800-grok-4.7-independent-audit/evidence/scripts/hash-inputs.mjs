/**
 * DASH-UI-RESKIN-AUDIT-001 independent input hash recompute.
 * Does not execute implementer scripts. Compares dispatch manifest,
 * implementer recheck claims, and current file bytes.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const outPath = process.argv[2];
if (!outPath) {
  console.error('usage: node hash-inputs.mjs <output.json>');
  process.exit(2);
}

const dispatchPath = 'docs/engineering/task-packages/DASH-UI-RESKIN-001.inputs.json';
const implementerInputsPath =
  'docs/reference/handoffs/DASH-UI-RESKIN-001/20261013-211236/inputs.json';

function sha256(rel) {
  const buf = readFileSync(resolve(root, rel));
  return createHash('sha256').update(buf).digest('hex').toUpperCase();
}

const dispatch = JSON.parse(readFileSync(resolve(root, dispatchPath), 'utf8'));
const implementer = JSON.parse(readFileSync(resolve(root, implementerInputsPath), 'utf8'));

const extraAuditInputs = [
  'docs/engineering/task-packages/DASH-UI-RESKIN-001.md',
  'docs/engineering/task-packages/DASH-UI-RESKIN-AUDIT-001.md',
  'docs/spec/delivery-evidence.md',
  'docs/engineering/reviews/DASH-UI-RESKIN-001-quality-check.md',
  'docs/engineering/agent-handoff.md',
  'server/routes/device-perspective.d.mts',
  'src/styles/base.css',
];

function rowsFromDispatch(groupName) {
  const claimed = new Map(
    (implementer[groupName] ?? []).map((row) => [row.path, row]),
  );
  return Object.entries(dispatch[groupName]).map(([path, sha256Dispatch]) => {
    let sha256Now = null;
    let readError = null;
    try {
      sha256Now = sha256(path);
    } catch (err) {
      readError = err instanceof Error ? err.message : String(err);
    }
    const claim = claimed.get(path) ?? null;
    return {
      path,
      sha256Dispatch,
      sha256ImplementerClaim: claim?.sha256AtRun ?? null,
      implementerStatusClaim: claim?.status ?? null,
      sha256Now,
      readError,
      vsDispatch: sha256Now === sha256Dispatch ? 'match' : 'differ',
      vsImplementerClaim:
        claim && sha256Now === claim.sha256AtRun ? 'match' : claim ? 'differ' : 'no-claim',
    };
  });
}

const manifest = {
  kind: 'independent-audit-input-manifest',
  taskPackage: 'docs/engineering/task-packages/DASH-UI-RESKIN-AUDIT-001.md',
  auditedTaskPackage: 'docs/engineering/task-packages/DASH-UI-RESKIN-001.md',
  specVersion: 'DASH-UI-RESKIN-2026-10-13-v1.0',
  auditSession: '20261014-005800-grok-4.7-independent-audit',
  implementationSession: '20261013-211236',
  computedAt: new Date().toISOString(),
  dispatchManifest: dispatchPath,
  dispatchManifestSha256: sha256(dispatchPath),
  implementerInputs: implementerInputsPath,
  implementerInputsSha256: sha256(implementerInputsPath),
  implementerClaimedInputsJsonSha256: implementer.inputsJsonSha256 ?? null,
  frozenInputs: rowsFromDispatch('frozenInputs'),
  baselineWorktree: rowsFromDispatch('baselineWorktree'),
  extraAuditInputs: extraAuditInputs.map((path) => {
    try {
      return { path, sha256Now: sha256(path) };
    } catch (err) {
      return { path, sha256Now: null, readError: err instanceof Error ? err.message : String(err) };
    }
  }),
};

const count = (rows, key, value) => rows.filter((row) => row[key] === value).length;
manifest.summary = {
  frozenVsDispatchMatch: count(manifest.frozenInputs, 'vsDispatch', 'match'),
  frozenVsDispatchDiffer: count(manifest.frozenInputs, 'vsDispatch', 'differ'),
  frozenVsImplementerMatch: count(manifest.frozenInputs, 'vsImplementerClaim', 'match'),
  worktreeVsDispatchMatch: count(manifest.baselineWorktree, 'vsDispatch', 'match'),
  worktreeVsDispatchDiffer: count(manifest.baselineWorktree, 'vsDispatch', 'differ'),
  worktreeVsImplementerMatch: count(manifest.baselineWorktree, 'vsImplementerClaim', 'match'),
  worktreeVsImplementerDiffer: count(manifest.baselineWorktree, 'vsImplementerClaim', 'differ'),
};

writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify(manifest.summary, null, 2));
console.log(`wrote ${outPath}`);
