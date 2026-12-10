#!/usr/bin/env node
// 把 data/photos/*.png 转成 WebP 多尺寸 → data/photos/opt/{size}/
//
// 用法：node scripts/optimize-photos.mjs [--force]
// 先运行 node scripts/build-data.mjs，脚本会读取 data/index.json 判断哪些球员需要 1040 大图。

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'data/photos');
const OUT = path.join(SRC, 'opt');
const FORCE = process.argv.includes('--force');
const CONCURRENCY = 8;
const BASE_SIZES = [260, 640];
const LARGE_SIZE = 1040;

const index = JSON.parse(await fs.readFile(path.join(ROOT, 'data/index.json'), 'utf8').catch(() => '[]'));
const largeIds = new Set(index.filter((player) => player.photoLarge).map((player) => String(player.nbaId)));

const files = (await fs.readdir(SRC)).filter((file) => file.endsWith('.png'));
if (!files.length) {
  console.error(`没有找到头像：${SRC}`);
  process.exit(1);
}

for (const size of [...BASE_SIZES, LARGE_SIZE]) {
  await fs.mkdir(path.join(OUT, String(size)), { recursive: true });
}

let done = 0;
let written = 0;
let skipped = 0;
const failed = [];
const t0 = Date.now();

async function processFile(file) {
  const id = path.basename(file, '.png');
  const sizes = [...BASE_SIZES, ...(largeIds.has(id) ? [LARGE_SIZE] : [])];
  for (const size of sizes) {
    const target = path.join(OUT, String(size), `${id}.webp`);
    if (!FORCE) {
      const exists = await fs.access(target).then(() => true, () => false);
      if (exists) {
        skipped += 1;
        continue;
      }
    }
    try {
      const buffer = await sharp(path.join(SRC, file))
        .resize({ width: size, withoutEnlargement: true })
        .webp({ quality: 76, effort: 5 })
        .toBuffer();
      await fs.writeFile(target, buffer);
      written += 1;
    } catch (error) {
      failed.push(`${file} @${size}: ${error.message}`);
    }
  }
  done += 1;
  if (done % 50 === 0 || done === files.length) {
    const elapsed = (Date.now() - t0) / 1000;
    console.log(
      `  [${done}/${files.length}] 写入 ${written}，跳过 ${skipped}，失败 ${failed.length}，` +
        `剩约 ${Math.round((elapsed / done) * (files.length - done))}s`
    );
  }
}

let cursor = 0;
async function worker() {
  while (cursor < files.length) {
    const file = files[cursor];
    cursor += 1;
    await processFile(file);
  }
}
await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, worker));

console.log(
  `\n完成：${files.length} 张源图，写入 ${written} 个 WebP，跳过 ${skipped}，失败 ${failed.length}，` +
    `耗时 ${Math.round((Date.now() - t0) / 1000)}s`
);
if (failed.length) {
  console.error('失败：');
  for (const item of failed.slice(0, 20)) console.error('  - ' + item);
  process.exitCode = 1;
}
