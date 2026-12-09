import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const rootDir = fileURLToPath(new URL('.', import.meta.url))
const photosDir = path.join(rootDir, 'data/photos')
const pagesBase =
  process.env.GITHUB_ACTIONS === 'true'
    ? `/${process.env.GITHUB_REPOSITORY?.split('/')[1] || 'nba'}/`
    : '/'

// 头像的唯一来源是 data/photos：开发时由中间件直出，构建时复制进 dist。
function playerPhotos() {
  let outDir = path.join(rootDir, 'dist')

  return {
    name: 'hardwood-player-photos',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const match = (req.url ?? '').split('?')[0].match(/^\/players\/(\d+)\.png$/)
        if (!match) return next()

        const file = path.join(photosDir, `${match[1]}.png`)
        if (!fs.existsSync(file)) return next()

        res.setHeader('Content-Type', 'image/png')
        res.setHeader('Cache-Control', 'public, max-age=86400')
        fs.createReadStream(file).pipe(res)
      })
    },
    closeBundle() {
      const target = path.join(outDir, 'players')
      fs.mkdirSync(target, { recursive: true })

      let copied = 0
      for (const file of fs.readdirSync(photosDir)) {
        if (!file.endsWith('.png')) continue
        fs.copyFileSync(path.join(photosDir, file), path.join(target, file))
        copied += 1
      }
      console.log(`[hardwood] 已复制 ${copied} 张球员头像到 ${path.relative(rootDir, target)}`)
    },
  }
}

export default defineConfig({
  base: pagesBase,
  esbuild: {
    jsx: 'automatic',
  },
  plugins: [playerPhotos()],
})
