#!/usr/bin/env node
/**
 * 向 progress.json 添加新的验收项
 * 使用方法：node scripts/add-acceptance-items.mjs <items-file.json>
 */

import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const PROGRESS_FILE = resolve('docs/traceability/progress.json');

// 读取命令行参数
const itemsFile = process.argv[2];
if (!itemsFile) {
  console.error('使用方法: node scripts/add-acceptance-items.mjs <items-file.json>');
  process.exit(1);
}

// 读取要添加的验收项
const newItems = JSON.parse(readFileSync(itemsFile, 'utf8'));

// 读取 progress.json
const progress = JSON.parse(readFileSync(PROGRESS_FILE, 'utf8'));

// 检查是否已存在
const existingIds = new Set(progress.acceptanceStates.map(item => item.id));
const toAdd = [];
const skipped = [];

for (const item of newItems) {
  if (existingIds.has(item.id)) {
    skipped.push(item.id);
  } else {
    toAdd.push(item);
  }
}

if (skipped.length > 0) {
  console.log(`跳过已存在的验收项: ${skipped.join(', ')}`);
}

if (toAdd.length === 0) {
  console.log('没有新的验收项需要添加。');
  process.exit(0);
}

// 添加新验收项
progress.acceptanceStates.push(...toAdd);

// 更新时间戳
progress.updatedAt = new Date().toISOString().replace('Z', '+08:00');

// 写回文件
writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2) + '\n', 'utf8');

console.log(`成功添加 ${toAdd.length} 个验收项：`);
toAdd.forEach(item => {
  console.log(`  - ${item.id} (${item.status})`);
});

console.log(`\n总计: ${progress.acceptanceStates.length} 项验收`);
