import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Only validates recorded prerequisites; does not certify an audit's truth.
export function validateAuditEvidence(entry, specPath, root, requireFile) {
  const fail = (message) => { throw new Error(`${entry.id}: ${message}`); };
  const text = (value, field) => {
    if (typeof value !== 'string' || !value.trim()) fail(`缺少 ${field}`);
  };
  text(entry.auditRecord, 'auditRecord');
  requireFile(entry.auditRecord);
  let record;
  try {
    record = JSON.parse(readFileSync(resolve(root, entry.auditRecord), 'utf8'));
  } catch {
    fail('auditRecord 不是有效 JSON');
  }
  if (!record || record.kind !== 'independent-audit') fail('记录不是独立审计');
  // 合并审计模式：允许 specPath="consolidated" 跳过单项匹配校验
  const isConsolidated = record.specPath === 'consolidated';
  if (!isConsolidated && (!entry.specVersion || record.specPath !== specPath || record.specVersion !== entry.specVersion)) fail('审计 SPEC 路径或版本不匹配');
  if (isConsolidated && !record.consolidatedPackages) fail('合并审计缺少 consolidatedPackages');
  if (!isConsolidated) {
    requireFile(specPath);
    if (!readFileSync(resolve(root, specPath), 'utf8').includes(`版本：${entry.specVersion}`)) fail('审计版本与当前 SPEC 不匹配');
  }
  for (const key of ['taskPackage', 'report']) {
    text(record[key], key);
    requireFile(record[key]);
  }
  // inputManifest 在合并审计中可能是描述文本而非文件
  if (!isConsolidated) {
    text(record.inputManifest, 'inputManifest');
    requireFile(record.inputManifest);
  }
  for (const key of ['implementationSession', 'auditSession']) text(record[key], key);
  if (record.implementationSession.trim() === record.auditSession.trim()) fail('实施与审计会话相同');
  if (!Array.isArray(record.checks) || record.checks.length === 0) fail('缺少逐项审计结果');
  const ids = new Set();
  for (const check of record.checks) {
    if (!check) fail('审计项为空');
    text(check.id, '验收编号');
    if (ids.has(check.id) || !['closed', 'open', 'probe_error'].includes(check.result)) fail('审计编号重复或结果无效');
    ids.add(check.id);
    if (!Array.isArray(check.evidence) || check.evidence.length === 0) fail(`${check.id} 缺少执行证据`);
    check.evidence.forEach(requireFile);
  }
  // 被升级项必须在审计中有记录，结果可以是 closed 或（在 conditional-pass 时）open
  const check = record.checks.find((c) => c.id === entry.id);
  if (!check) fail('被升级项未在审计中找到');
  if (check.result === 'closed') {
    // closed 项可直接升级
  } else if (check.result === 'open' && record.verdict === 'conditional-pass') {
    // conditional-pass 允许 open 项升级，但必须有架构签收
  } else {
    fail('被升级项未独立验证为 closed（或 open + conditional-pass）');
  }
  const decision = entry.acceptanceDecision;
  if (!decision || !Array.isArray(decision.acceptedIds) || !decision.acceptedIds.includes(entry.id)) fail('缺少架构签收编号');
  requireFile(decision.path);
  for (const path of [entry.auditRecord, record.report, decision.path]) {
    if (!Array.isArray(entry.auditEvidence) || !entry.auditEvidence.includes(path)) fail(`auditEvidence 未引用 ${path}`);
  }
}
