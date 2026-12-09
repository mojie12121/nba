# HARDWOOD — NBA Player Index

一个偏美国体育杂志风格的 React 单页网站。以真实球员头像、编辑排版、黑白摄影和硬朗的表格结构为核心，包含球员索引、数据榜、球员卡自测、收藏和球员详情。

## 本地运行

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
npm run preview
```

## 页面结构

- 首页：封面球员、赛季概览与栏目导览
- 球员索引：可搜索、筛选、排序的独立球员档案页
- 数据榜：得分 / 篮板 / 助攻三栏排行榜
- 球员卡：正面头像、背面资料，每轮 10 张的球员知识自测
- 球员档案：杂志式球员详情弹层

页面通过 URL Hash 在首页、球员索引、数据榜和球员卡之间切换。

## 部署

- GitHub Pages：https://mojie12121.github.io/nba/
- 推送到 `main` 分支会触发 `.github/workflows/deploy.yml`，自动构建并发布 `dist/`。
- 构建时根据 GitHub 仓库名自动设置 Vite `base`，本地开发保持根路径。

## 数据与图片

数据为 2024-25 NBA 常规赛演示数据。站点直接读取 `data/players.json` 中的全部 524 位球员：`src/data/players.js` 负责把抓取字段整理成页面所需的资料、评分与文案，24 位编辑精选球员额外保留手写昵称、简介与荣誉。

球员头像来自 NBA 官方 CDN，已下载到 `data/photos/{nbaId}.png`。开发时由 Vite 中间件直接提供 `/players/*.png`，构建时自动复制到 `dist/players`，网站运行时不依赖外链图片。

本项目为非官方球迷作品，与 NBA 无隶属关系。
