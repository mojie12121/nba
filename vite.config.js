import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const rootDir = fileURLToPath(new URL('.', import.meta.url))
const dataDir = path.join(rootDir, 'data')
const photosDir = path.join(dataDir, 'photos')
const optimizedDir = path.join(photosDir, 'opt')
const pagesBase =
  process.env.GITHUB_ACTIONS === 'true'
    ? `/${process.env.GITHUB_REPOSITORY?.split('/')[1] || 'nba'}/`
    : '/'

function file(res, file, type, cache = 'public, max-age=86400') {
  if (!fs.existsSync(file)) return false
  res.setHeader('Content-Type', type)
  res.setHeader('Cache-Control', cache)
  fs.createReadStream(file).pipe(res)
  return true
}

// 头像与运行时数据都不打进 JS：开发时直出，构建时复制到 dist。
function hardwoodAssets() {
  let outDir = path.join(rootDir, 'dist')

  return {
    name: 'hardwood-assets',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url ?? ''
        // 交给 Vite 自己处理 JSON 模块转换（?import），否则 MIME 会变成 application/json。
        if (rawUrl.includes('?import') || rawUrl.includes('?url') || rawUrl.includes('?raw')) return next()

        const url = rawUrl.split('?')[0]

        const photo = url.match(/^\/players\/(260|640|1040)\/(\d+)\.webp$/)
        if (photo) {
          const target = path.join(optimizedDir, photo[1], `${photo[2]}.webp`)
          return file(res, target, 'image/webp') ? undefined : next()
        }

        const png = url.match(/^\/players\/(\d+)\.png$/)
        if (png) {
          return file(res, path.join(photosDir, `${png[1]}.png`), 'image/png') ? undefined : next()
        }

        const playerData = url.match(/^\/data\/players\/([a-z0-9-]+)\.json$/)
        if (playerData) {
          return file(res, path.join(dataDir, 'players', `${playerData[1]}.json`), 'application/json', 'no-cache')
            ? undefined
            : next()
        }

        const sharedData = url.match(/^\/data\/(index|cards|teams|meta)\.json$/)
        if (sharedData) {
          return file(res, path.join(dataDir, `${sharedData[1]}.json`), 'application/json', 'no-cache')
            ? undefined
            : next()
        }

        return next()
      })
    },
    closeBundle() {
      if (process.env.VITEST) return
      if (!fs.existsSync(optimizedDir)) {
        throw new Error('缺少 data/photos/opt，请先运行 npm run data:photos:opt')
      }

      const photoTarget = path.join(outDir, 'players')
      let copiedPhotos = 0
      for (const size of fs.readdirSync(optimizedDir)) {
        const source = path.join(optimizedDir, size)
        if (!fs.statSync(source).isDirectory()) continue
        const target = path.join(photoTarget, size)
        fs.mkdirSync(target, { recursive: true })
        for (const file of fs.readdirSync(source)) {
          if (!file.endsWith('.webp')) continue
          fs.copyFileSync(path.join(source, file), path.join(target, file))
          copiedPhotos += 1
        }
      }

      const dataTarget = path.join(outDir, 'data')
      fs.mkdirSync(path.join(dataTarget, 'players'), { recursive: true })
      let copiedData = 0
      for (const file of ['index.json', 'cards.json', 'teams.json', 'meta.json']) {
        fs.copyFileSync(path.join(dataDir, file), path.join(dataTarget, file))
        copiedData += 1
      }
      for (const file of fs.readdirSync(path.join(dataDir, 'players'))) {
        if (!file.endsWith('.json')) continue
        fs.copyFileSync(path.join(dataDir, 'players', file), path.join(dataTarget, 'players', file))
        copiedData += 1
      }

      console.log(
        `[hardwood] 已复制 ${copiedPhotos} 张 WebP 头像与 ${copiedData} 个数据文件到 ${path.relative(rootDir, outDir)}`
      )
    },
  }
}

export default defineConfig({
  base: pagesBase,
  esbuild: {
    jsx: 'automatic',
  },
  plugins: [hardwoodAssets()],
})
