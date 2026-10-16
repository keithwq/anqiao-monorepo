/**
 * Independent source scans:
 * - hardcoded hex colors in src vue/ts/css
 * - old lifecycle enum tokens in src and server
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const hexRe = /#[0-9A-Fa-f]{3}([0-9A-Fa-f]{3})?\b/g;
const oldRe = /\b(planned|registered|bound|paused|unbound|retired)\b/g;
const srcExt = new Set(['.vue', '.ts', '.css']);

function walk(dir, pred, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, pred, acc);
    else if (pred(full)) acc.push(full);
  }
  return acc;
}

const srcFiles = walk('src', (file) => srcExt.has(extname(file)));
const hexHits = [];
for (const file of srcFiles) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    const matches = line.match(hexRe);
    if (matches) {
      hexHits.push(`${relative('.', file)}:${index + 1}: ${matches.join(' ')} :: ${line.trim()}`);
    }
  });
}

const nameFiles = [
  ...walk('src', (file) => srcExt.has(extname(file)) || extname(file) === '.mjs'),
  ...walk('server', (file) => ['.mjs', '.json', '.mts'].includes(extname(file))),
];
const nameHits = [];
for (const file of nameFiles) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    const matches = line.match(oldRe);
    if (matches) {
      nameHits.push(`${relative('.', file)}:${index + 1}: ${matches.join(' ')} :: ${line.trim()}`);
    }
  });
}

const hexOut = process.argv[2];
const nameOut = process.argv[3];
writeFileSync(hexOut, hexHits.length ? `${hexHits.join('\n')}\n` : '');
writeFileSync(
  nameOut,
  [
    `# old lifecycle token scan`,
    `# files=${nameFiles.length} hits=${nameHits.length}`,
    ...nameHits,
    '',
  ].join('\n'),
);
console.log(JSON.stringify({ srcFiles: srcFiles.length, hexHits: hexHits.length, nameFiles: nameFiles.length, nameHits: nameHits.length }));
