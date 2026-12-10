# HARDWOOD — NBA Player Index

一个默认浅色、可跟随系统或手动切换深色「夜场」主题的 React 单页网站。以真实球员头像、球队色聚光、记分牌式大数字和硬朗的表格结构为核心，包含球员索引、数据榜、球员卡自测、收藏和可分享的球员独立页。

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

`npm run build` 会依次执行数据校验、Vite 构建和体积预算检查。

## 页面结构

- 首页：封面球员、赛季领跑者与栏目导览
- 球员索引：可搜索、按位置 / 球队 / 分区 / 最低出场数筛选、排序，点击表头也能切换排序
- 数据榜：得分 / 篮板 / 助攻三栏排行榜，每栏突出榜首
- 球员卡：正面头像、背面资料，每轮 10 张的球员知识自测，本地记录最佳正确率
- 球队：`#teams` 按东 / 西部分区浏览 30 支球队
- 球队档案：`#team/{code}` 队内数据领先者、完整阵容与球员入口
- 球员对比：`#compare/{idA}/{idB}` 并排比较数据与能力画像，链接可分享
- 球员档案：`#player/{id}` 独立页面，支持刷新、分享和浏览器前进后退
- 移动端：底部标签栏切换栏目

页面通过 URL Hash 在首页、球员索引、数据榜、球队、球员卡、球员对比和球员档案之间切换。

## 设计

- 主题与配色集中在 `src/styles.css` 的 `:root` 变量里（底色、文字、强调色、圆角、容器宽度），`[data-theme="dark"]` 覆盖为深色。
- 没有保存过选择时跟随系统主题；手动切换后保存在 `localStorage`（`hardwood-theme`）。
- 英文与数字使用自托管的 Barlow Condensed（`@fontsource/barlow-condensed`，随构建打包，不依赖外链），中文使用系统字体。
- 球队色由组件内联写入 `--team`，样式里按主题派生可读的亮度。
- 「综合评分」与「效率指数」是站内派生指标，不是 NBA 官方评级或 PER。

## 部署

- GitHub Pages：https://mojie12121.github.io/nba/
- 推送到 `main` 分支会触发 `.github/workflows/deploy.yml`，自动测试、构建并发布 `dist/`。
- 构建时根据 GitHub 仓库名自动设置 Vite `base`，本地开发保持根路径。

## 数据与图片

数据抓取于 2026-12-08，当前赛季为 2026–27 NBA 常规赛。数据管线的输出分为运行时文件和原始数据：

| 文件 | 用途 |
|---|---|
| `data/index.json` | 索引 / 首页 / 数据榜的轻量列表，约 270KB |
| `data/players/{id}.json` | 单个球员完整档案，按路由懒加载 |
| `data/cards.json` | 球员卡自测使用的资料包 |
| `data/teams.json` | 30 支球队与阵容 ID |
| `data/meta.json` | 生成时间、赛季、来源、人数与数据提醒 |
| `data/players.json` | 抓取清洗后的原始全量数据，供构建与排查 |
| `data/photos/opt/{260,640,1040}/*.webp` | 多尺寸头像；构建只复制 WebP |

站点运行时不再把 1MB 球员数据打进 JS。`src/data/players.js` 只负责 `fetch` 这些 JSON，`src/data/shape-players.js` 在构建时完成评分、文案和整理。

24 位编辑精选球员的手写内容保存在 `src/data/editorial.json`，只保留昵称、简介、荣誉、技能、出生地等不会被抓取数据覆盖的字段。

上游（虎扑）生涯数据表对约 40 位现役球员仍停留在 2020–21 或更早赛季。页面会识别这部分过期生涯字段，改为展示本赛季数据，并将球龄标记为 `—`，避免展示错误数字。小样本球员的 TS / EFG 超过 100% 或出手过少时，页面会显示 `—` 而不是异常百分比。

逐赛季表会按赛季去重：换队球员优先使用上游的“汇总”行；如果只有分队行，则按出场数合并为一行，避免同一赛季重复展示。

球员头像来自 NBA 官方 CDN，源文件已下载到 `data/photos/{nbaId}.png`，构建使用转码后的 WebP。开发时由 Vite 中间件直接提供 `/data/*.json` 与 `/players/*.webp`，构建时复制到 `dist/`，网站运行时不依赖外链图片。

本项目为非官方球迷作品，与 NBA 无隶属关系。

## 常用命令

```bash
npm run dev              # 开发
npm run build            # 校验数据 + 构建 + 体积预算
npm test                 # Vitest
npm run data:build       # 从 scripts/.cache 生成 data/
npm run data:photos:opt  # 生成 WebP 多尺寸头像
npm run data:verify      # 校验真正发布的数据
npm run budget           # 单独检查 dist 体积
```

完整抓取流程见 `scripts/README.md`。
