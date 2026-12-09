# HARDWOOD — NBA Player Index

一个默认浅色、可切换深色「夜场」主题的 React 单页网站。以真实球员头像、球队色聚光、记分牌式大数字和硬朗的表格结构为核心，包含球员索引、数据榜、球员卡自测、收藏和球员详情。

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

- 首页：封面球员、赛季领跑者与栏目导览
- 球员索引：可搜索、筛选、排序的独立球员档案页，点击表头也能切换排序
- 数据榜：得分 / 篮板 / 助攻三栏排行榜，每栏突出榜首
- 球员卡：正面头像、背面资料，每轮 10 张的球员知识自测
- 球员档案：球员详情弹层
- 移动端：底部标签栏切换栏目

页面通过 URL Hash 在首页、球员索引、数据榜和球员卡之间切换。

## 设计

- 主题与配色集中在 `src/styles.css` 的 `:root` 变量里（底色、文字、强调色、圆角、容器宽度），`[data-theme="dark"]` 覆盖为深色。
- 默认浅色主题；顶部导航右侧的月亮 / 太阳按钮切换主题，选择保存在 `localStorage`（`hardwood-theme`）。
- 英文与数字使用自托管的 Barlow Condensed（`@fontsource/barlow-condensed`，随构建打包，不依赖外链），中文使用系统字体。
- 球队色由组件内联写入 `--team`，样式里按主题派生可读的亮度。

## 部署

- GitHub Pages：https://mojie12121.github.io/nba/
- 推送到 `main` 分支会触发 `.github/workflows/deploy.yml`，自动构建并发布 `dist/`。
- 构建时根据 GitHub 仓库名自动设置 Vite `base`，本地开发保持根路径。

## 数据与图片

数据抓取于 2026-12-08，当前赛季为 2026–27 NBA 常规赛。站点直接读取 `data/players.json` 中的全部 524 位球员：`src/data/players.js` 负责把抓取字段整理成页面所需的资料、评分与文案，24 位编辑精选球员额外保留手写昵称、简介与荣誉。

上游（虎扑）生涯数据表对 40 位现役球员仍停留在 2020–21 或更早赛季。页面会识别这部分过期生涯字段，改为展示本赛季数据，并将球龄标记为 `—`，避免展示错误数字。

球员头像来自 NBA 官方 CDN，已下载到 `data/photos/{nbaId}.png`。开发时由 Vite 中间件直接提供 `/players/*.png`，构建时自动复制到 `dist/players`，网站运行时不依赖外链图片。

本项目为非官方球迷作品，与 NBA 无隶属关系。
