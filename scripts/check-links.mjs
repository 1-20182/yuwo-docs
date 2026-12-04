#!/usr/bin/env node
/**
 * 死链自检：扫描 docs/.vitepress/dist 里所有 HTML 的内链（href / src），
 * 校验目标文件存在，并校验页内锚点（#id）在目标页里真的存在。
 *
 * 用法：node scripts/check-links.mjs [distDir] [base]
 * 退出码：0 = 0 死链；1 = 有死链（逐条打印）
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve, extname, dirname } from 'node:path'

const DIST = resolve(process.argv[2] || 'docs/.vitepress/dist')
const BASE = process.argv[3] || '/yuwo-docs/'
const origin = 'https://example.invalid'

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) walk(p, out)
    else if (name.endsWith('.html')) out.push(p)
  }
  return out
}

const pages = walk(DIST)
const pageSet = new Set(pages.map((p) => p.replace(/\\/g, '/')))

function targetFileFor(pathname) {
  let rel = pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname.replace(/^\//, '')
  rel = decodeURIComponent(rel)
  if (rel === '' || rel.endsWith('/')) rel += 'index.html'
  else if (!extname(rel)) rel += '.html'
  return join(DIST, rel).replace(/\\/g, '/')
}

function idsOf(file) {
  const html = readFileSync(file, 'utf8')
  const ids = new Set()
  for (const m of html.matchAll(/\sid="([^"]+)"/g)) ids.add(m[1])
  for (const m of html.matchAll(/\sname="([^"]+)"/g)) ids.add(m[1])
  return ids
}

const idCache = new Map()
function hasId(file, id) {
  if (!idCache.has(file)) idCache.set(file, idsOf(file))
  return idCache.get(file).has(id)
}

const broken = []
let checked = 0

for (const page of pages) {
  const html = readFileSync(page, 'utf8')
  const pageDir = dirname(page)
  const pageUrl = new URL(
    BASE + relative(DIST, page).replace(/\\/g, '/').replace(/\.html$/, '').replace(/index$/, ''),
    origin,
  )

  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const raw = m[1]
    if (!raw || raw.startsWith('data:') || raw.startsWith('mailto:') || raw.startsWith('javascript:')) continue
    if (/^(https?:)?\/\//.test(raw) || raw.startsWith('//')) continue
    if (raw.startsWith('#')) {
      const id = decodeURIComponent(raw.slice(1))
      checked += 1
      if (id && !hasId(page, id)) {
        broken.push(`${relative(DIST, page)} → ${raw}（本页无此锚点）`)
      }
      continue
    }

    let url
    try {
      url = new URL(raw, raw.startsWith('/') ? origin + pageUrl.pathname : pageUrl.href)
    } catch {
      continue
    }
    if (url.origin !== origin) continue

    checked += 1
    const file = targetFileFor(url.pathname)
    if (!existsSync(file)) {
      broken.push(`${relative(DIST, page)} → ${raw}（目标文件不存在）`)
      continue
    }
    if (url.hash && file.endsWith('.html')) {
      const id = decodeURIComponent(url.hash.slice(1))
      if (id && !hasId(file, id)) {
        broken.push(`${relative(DIST, page)} → ${raw}（目标页无此锚点 #${id}）`)
      }
    }
  }
}

console.log(`扫描 ${pages.length} 个 HTML，检查 ${checked} 条内链`)
if (broken.length === 0) {
  console.log('0 个死链')
  process.exit(0)
}
console.log(`发现 ${broken.length} 个死链：`)
for (const line of broken) console.log(`  - ${line}`)
process.exit(1)
