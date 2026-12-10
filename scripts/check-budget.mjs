#!/usr/bin/env node
// 构建后的体积预算，防止数据与头像重新膨胀进首屏。

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, '../dist');
const KB = 1024;
const MB = 1024 * 1024;

const budgets = {
  jsRaw: 450 * KB,
  jsBrotli: 130 * KB,
  cssRaw: 90 * KB,
  cssBrotli: 18 * KB,
  images: 45 * MB,
  total: 50 * MB,
};

if (!fs.existsSync(DIST)) {
  console.error('没有 dist，请先运行 npm run build');
  process.exit(1);
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const files = walk(DIST);
const assets = files.filter((file) => file.includes(`${path.sep}assets${path.sep}`));
const jsFiles = assets.filter((file) => file.endsWith('.js'));
const cssFiles = assets.filter((file) => file.endsWith('.css'));
const imageFiles = files.filter((file) => file.endsWith('.webp'));

const sum = (list) => list.reduce((total, file) => total + fs.statSync(file).size, 0);
const asSize = (bytes) => `${(bytes / KB).toFixed(0)}KB`;
const asMb = (bytes) => `${(bytes / MB).toFixed(1)}MB`;

const jsRaw = sum(jsFiles);
const cssRaw = sum(cssFiles);
const jsBrotli = jsFiles.reduce(
  (total, file) => total + zlib.brotliCompressSync(fs.readFileSync(file)).length,
  0
);
const cssBrotli = cssFiles.reduce(
  (total, file) => total + zlib.brotliCompressSync(fs.readFileSync(file)).length,
  0
);
const images = sum(imageFiles);
const total = sum(files);

const rows = [
  ['JS', jsRaw, budgets.jsRaw, asSize, `br ${asSize(jsBrotli)} / ${asSize(budgets.jsBrotli)}`],
  ['CSS', cssRaw, budgets.cssRaw, asSize, `br ${asSize(cssBrotli)} / ${asSize(budgets.cssBrotli)}`],
  ['图片', images, budgets.images, asMb, `${imageFiles.length} 个 WebP`],
  ['dist 总计', total, budgets.total, asMb, `${files.length} 个文件`],
];

const failures = [];
for (const [label, value, limit, format, note] of rows) {
  const over = value > limit;
  if (over) failures.push(`${label} ${format(value)} 超过预算 ${format(limit)}`);
  console.log(`${over ? '✗' : '✓'} ${label.padEnd(8)} ${format(value).padStart(8)} / ${format(limit).padStart(8)}  ${note}`);
}
if (jsBrotli > budgets.jsBrotli) failures.push(`JS Brotli ${asSize(jsBrotli)} 超过预算`);
if (cssBrotli > budgets.cssBrotli) failures.push(`CSS Brotli ${asSize(cssBrotli)} 超过预算`);

if (failures.length) {
  console.error('\n体积预算失败：');
  for (const failure of failures) console.error('  - ' + failure);
  process.exit(1);
}
console.log('\n✓ 体积预算通过');
