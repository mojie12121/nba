# 数据管线

`data/` 是**站点直接读取的数据**；抓取缓存放在 `scripts/.cache/`（不入库）。

```
scripts/
  lib.mjs            解析库（零依赖：原生 fetch + 正则）
  fetch-players.mjs  抓球员资料 → scripts/.cache/players/
  player-ids.mjs     NBA 官方球员 ID 映射 → scripts/.cache/nba-ids.json
  fetch-photos.mjs   下载高清头像 → data/photos/
  build-data.mjs     清洗合并 → data/{players,index,teams}.json
  validate.mjs       数据体检
  recompute.mjs      本地重算派生字段
  .cache/            抓取缓存（可随时删除，重跑即可）
```

## 一次完整更新

```bash
node scripts/fetch-players.mjs    # 1. 抓资料（增量，约 20 分钟首次）
node scripts/player-ids.mjs       # 2. 建 NBA ID 映射
node scripts/fetch-photos.mjs     # 3. 下高清头像（1040×760）
node scripts/build-data.mjs       # 4. 生成 data/
node scripts/validate.mjs         # 5. 体检
```

## data/ 结构

| 文件 | 内容 |
|---|---|
| `players.json` | 524 人完整档案（约 0.6MB） |
| `index.json` | 列表页轻量索引（rank/id/nbaId/姓名/球队/头像/场均） |
| `teams.json` | 30 队 + 阵容 |
| `photos/{nbaId}.png` | 球员头像 1040×760（524 张，约 97MB） |

### players.json 单条

```js
{
  id: "stephen-curry",        // slug，稳定主键
  nbaId: 201939,              // NBA 官方 ID，头像文件名
  name: "斯蒂芬-库里",
  enName: "Stephen Curry",
  team: "金州勇士", teamCode: "GSW", conference: "西部",
  position: "G", positionGroup: "后卫", jersey: "30",
  height: "1.91 m", weight: "84 kg",
  born: "1988-03-14", school: "戴维森学院",
  draft: { year: 2009, round: 1, pick: 7, label: "2009 / 第 1 轮第 7 顺位" },
  experience: "18 个赛季",
  stats:   { gp, min, ppg, rpg, apg, spg, bpg, tov, fg, three, ft, ts, efg },
  career:  { gp, ppg, rpg, apg, fg, three, ft, ts },
  seasons: [ { season, team, gp, gs, min, ppg, rpg, apg, fg, three, ft } ],
  photo: "photos/201939.png"
}
```

## 数据源

- **球员资料**：服务端渲染 HTML，站点地址见 `lib.mjs` 的 `BASE` 常量
- **NBA ID**：`https://www.nba.com/sitemap_players.xml`（11145 条 `/player/{id}/{slug}`）
- **头像**：`https://cdn.nba.com/headshots/nba/latest/1040x760/{nbaId}.png`

NBA ID 匹配：英文名归一化（去变音符号/标点/后缀）后比对，重名用生日消歧。当前 **524/524 全部命中**。

## 已知数据坑（已处理）

1. **逐赛季表命中率恒为 `0.0%`** —— 上游的 bug，用 `命中数/出手数` 反推。
2. **生涯表「场次」是错的**（如文班亚马显示 `50.75`）—— 用逐赛季求和。
3. **同赛季两行**（中途交易）—— 保留两行，`experience` 按唯一赛季数算。
4. **39 人本赛季无数据** —— 全是没上过场的双向/落选秀。
5. **107 人无选秀信息、60 人无学校** —— 上游页面本身就没有。

## 注意

- `fetch-photos.mjs` 必须用 curl 下载：Node 原生 `fetch` 会被 CDN 的 WAF 拦（TLS 指纹），curl 正常。
- 抓取遵守上游 `robots.txt`：`Crawl-delay: 5`，禁 `/api/`、`/pcmapi/`、`/search`、`/ajax/`、`/*_*.html$`。
- 只取公开事实数据（身高、体重、生日、选秀、场均数据），不抓简介正文与图片。
