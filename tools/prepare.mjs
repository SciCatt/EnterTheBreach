// Turns content/ into build-content/ for Quartz. Source pages are never modified.
//   1. Links the first mention of every page's name or alias in each section.
//   2. Turns fixed fields (race, class, location...) into nested tags and an info box.
//   3. Wraps each section so it can flow in two columns on wide screens.
// Usage: node tools/prepare.mjs [contentDir] [outDir]
import fs from "node:fs"
import path from "node:path"
import { execFileSync } from "node:child_process"
import { parse, stringify } from "yaml"

const [src = "content", out = "build-content"] = process.argv.slice(2)
const TAGGED = ["type", "status", "campaign", "race", "class", "location", "faction", "religion", "session"]
const TYPES = ["index", "pc", "npc", "place", "faction", "religion", "campaign", "session", "prep", "arc", "lore", "item", "map", "encounter", "idea"]
const STATUSES = ["canon", "planned", "toybox"]
const BOX = ["status", "campaign", "role", "kind", "race", "class", "build", "gender", "pronouns", "location", "faction", "religion", "ship", "played", "session"]
const LABEL = { npc: "NPC", pc: "PC", build: "Build" }

const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v])
const slug = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-")
const cap = (s) => LABEL[s] ?? String(s).charAt(0).toUpperCase() + String(s).slice(1)
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const warn = (f, m) => console.log(`::warning file=${f}::${m}`)

const pages = []
const others = []
for (const rel of fs.readdirSync(src, { recursive: true })) {
  const file = path.join(src, rel)
  if (!fs.statSync(file).isFile()) continue
  if (!rel.endsWith(".md")) { others.push(rel); continue }
  const m = fs.readFileSync(file, "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!m) { warn(file, "No fields block at the top; page copied without tags."); others.push(rel); continue }
  pages.push({ rel, file, id: rel.replace(/\.md$/, "").split(path.sep).join("/"), fm: parse(m[1]) ?? {}, body: m[2] })
}

const byId = (id) => pages.find((p) => p.id === id)
const isToy = (p) => p?.fm.status === "toybox"
// Core crew, and people and arcs in the toybox, must say something about the campaign's questions (content/compass.md).
const needsCompass = (p) => p.fm.type !== "index" && (path.posix.dirname(p.id) === "people/crew" || (isToy(p) && ["npc", "faction", "arc", "idea"].includes(p.fm.type)))

// contradicts: { page: why }. Works in both directions, so only one of the two pages needs the field.
// A toy that contradicts canon must change. Two toys may contradict each other.
const lookup = (n) => pages.find((p) => p.id === n) ?? pages.find((p) => p.id.endsWith("/" + n))
const clashes = new Map(pages.map((p) => [p.id, []]))
for (const p of pages) for (const [n, why] of Object.entries(p.fm.contradicts ?? {})) {
  const q = lookup(n)
  if (!q) { warn(p.file, `Contradicts "${n}", which isn't a page.`); continue }
  clashes.get(p.id).push({ page: q, why })
  clashes.get(q.id).push({ page: p, why })
  if (!isToy(p) && !isToy(q)) warn(p.file, `Two canon pages contradict each other: "${p.id}" and "${q.id}".`)
}
const clash = (p, toy) => isToy(p) ? clashes.get(p.id).filter((c) => isToy(c.page) === toy) : []
for (const p of pages) for (const c of clash(p, false)) warn(p.file, `This toy contradicts canon: "${c.page.id}".`)
const noCompass = (p) => needsCompass(p) && !p.fm.compass
const flags = (p) => !isToy(p) ? (noCompass(p) ? ["canon/no-compass"] : []) : [
  ...(clash(p, false).length ? ["toybox/contradicts-canon"] : []),
  ...(clash(p, true).length ? ["toybox/contradicts-toy"] : []),
  ...(noCompass(p) ? ["toybox/no-compass"] : []),
]

// name -> page id. A name claimed by two pages is never linked automatically.
const names = new Map()
for (const p of pages) {
  if (!p.fm.title) warn(p.file, "Missing title.")
  if (!TYPES.includes(p.fm.type)) warn(p.file, `Unknown type "${p.fm.type}". Use one of: ${TYPES.join(", ")}.`)
  if (p.fm.type === "index" || p.fm.autolink === false) continue
  if (!STATUSES.includes(p.fm.status)) warn(p.file, `Status should be canon, planned or toybox, not "${p.fm.status}".`)
  for (const n of new Set([p.fm.title, ...list(p.fm.aliases)].filter(Boolean).map(String))) {
    if (names.has(n) && names.get(n) !== p.id && isToy(p) !== isToy(byId(names.get(n)))) { if (!isToy(p)) names.set(n, p.id) } // canon keeps the name
    else if (names.has(n) && names.get(n) !== p.id) { warn(p.file, `"${n}" names two pages, so it is not linked automatically.`); names.set(n, null) }
    else if (!names.has(n)) names.set(n, p.id)
  }
}
const find = (n) => names.get(n) ?? names.get(n.replace(/^the /, "The ")) ?? names.get(n.replace(/^The /, "the "))
const live = [...names].filter(([, id]) => id).map(([n]) => n).sort((a, b) => b.length - a.length)
const nameRe = live.length ? new RegExp(`(?<![\\p{L}\\p{N}_/-])(?:${live.map((n) => /^the /i.test(n) ? "[Tt]he " + esc(n.slice(4)) : esc(n)).join("|")})(?![\\p{L}\\p{N}_-])`, "gu") : null
// Spans that must be left alone: code, wiki links, markdown links and images, URLs, HTML tags.
const SKIP = /(`[^`]*`|!?\[\[[^\]]*\]\]|!?\[[^\]]*\]\([^)]*\)|https?:\/\/\S+|<[^>]+>)/g

let total = 0
function link(body, self, nolink = []) {
  const canon = byId(self)?.fm.status === "canon" // canon never links to a toy by itself
  let seen = new Set(), fence = false
  return body.split("\n").map((line) => {
    if (/^\s*(>\s*)*(```|~~~)/.test(line)) { fence = !fence; return line }
    if (fence) return line
    if (/^#{1,6}\s/.test(line)) { seen = new Set(); return line }
    if (/^\s*>\s*\[!/.test(line) || !nameRe) return line // callout titles
    const table = /^\s*\|/.test(line)
    for (const w of line.matchAll(/\[\[([^\]|#\\]+)/g)) {
      const hit = pages.find((p) => p.id === w[1] || p.id.endsWith("/" + w[1]))
      if (hit) seen.add(hit.id)
    }
    return line.split(SKIP).map((part, i) => i % 2 ? part : part.replace(nameRe, (n) => {
      const id = find(n)
      if (nolink.includes(n) || id === self || seen.has(id) || (canon && isToy(byId(id)))) return n
      seen.add(id); total++
      return `[[${id}${table ? "\\|" : "|"}${n}]]`
    })).join("").replace(/(\]\]\**)'(?=\p{L})/gu, "$1\u2019") // keep apostrophes curly after a link
  }).join("\n")
}

// {{list:folder}} becomes links to every page in that folder, sorted by title. {{list:folder toybox}} keeps one status.
// {{toys:no-compass}} (or contradicts-canon, contradicts-toy) lists the toys with that flag.
function expand(body) {
  const show = (ps) => ps
    .sort((a, b) => String(a.fm.title).localeCompare(String(b.fm.title), "en", { numeric: true }))
    .map((p) => `- [[${p.id}|${p.fm.title}]]`).join("\n") || "*Nothing right now.*"
  return body
    .replace(/\{\{list:([^}\s]+)(?:\s+(\w+))?\}\}/g, (_, dir, status) => show(pages.filter((p) =>
      path.posix.dirname(p.id) === dir && p.fm.type !== "index" && (!status || p.fm.status === status))))
    .replace(/\{\{toys:([\w-]+)\}\}/g, (_, flag) => show(pages.filter((p) => flags(p).includes("toybox/" + flag))))
}

// Notes at the top of a page: toy, draft, and its line about the compass.
function notes(p) {
  let s = ""
  if (isToy(p)) s += "> [!toy] Toybox\n> Possible, not canon. It can contradict other toys, but not canon.\n\n"
  const why = (cs) => cs.map((c) => `> - [[${c.page.id}|${c.page.fm.title}]]: ${c.why}`).join("\n") + "\n\n"
  if (clash(p, false).length) s += "> [!clash] Contradicts canon. Needs a change\n" + why(clash(p, false))
  if (clash(p, true).length) s += "> [!toy] Contradicts another toy\n" + why(clash(p, true))
  if (p.fm.draft) s += "> [!draft] Draft\n> Canon, but still being worked on.\n\n"
  if (needsCompass(p)) s += p.fm.compass ? `> [!compass] [[compass|The Compass]]\n> ${p.fm.compass}\n\n` : "> [!unlinked] Not on the compass yet\n> This page doesn't answer the campaign's questions yet. See [[compass|the Compass]].\n\n"
  return s
}

// ![[fleet-night.webp]] finds fleet-night in any image format. If it isn't uploaded yet, a short note shows instead.
function images(body, file) {
  return body.replace(/!\[\[([^\]|]+)\.(?:webp|png|jpe?g)([^\]]*)\]\]/gi, (_, stem, rest) => {
    const hit = others.find((r) => /\.(webp|png|jpe?g)$/i.test(r) && path.parse(r).name.toLowerCase() === stem.toLowerCase())
    if (hit) return `![[${path.basename(hit)}${rest}]]`
    warn(file, `Image "${stem}" isn't in content/assets yet.`)
    return "*(Map not uploaded yet.)*"
  })
}

function infobox(fm) {
  const rows = BOX.filter((k) => fm[k] != null).map((k) => {
    const v = list(fm[k]).map((x) => TAGGED.includes(k) ? `[[tags/${k}/${slug(x)}\\|${cap(x)}]]` : String(x).replace(/\|/g, "\\|")).join(", ")
    const label = k === "session" ? (list(fm[k]).length > 1 ? "Sessions" : "Session") : cap(k)
    return `| **${label}** | ${v} |`
  })
  return rows.length ? `<div class="infobox">\n\n| | |\n| --- | --- |\n${rows.join("\n")}\n\n</div>\n\n` : ""
}

function columns(body) {
  const parts = body.split(/^(?=## )/m)
  return parts.map((s) => {
    if (!s.startsWith("## ")) return s
    const nl = s.indexOf("\n")
    if (nl < 0) return s
    const inner = s.slice(nl + 1).trim()
    const wide = inner.length > 700 && !/^\s*\|/m.test(inner)
    return `${s.slice(0, nl)}\n\n<div class="section${wide ? " cols" : ""}">\n\n${inner}\n\n</div>\n\n`
  }).join("")
}

fs.rmSync(out, { recursive: true, force: true })
for (const rel of others) {
  fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true })
  fs.copyFileSync(path.join(src, rel), path.join(out, rel))
}
for (const p of pages) {
  if (p.fm.status === "canon") for (const w of p.body.matchAll(/\[\[([^\]|#\\]+)/g)) {
    if (pages.some((q) => isToy(q) && (q.id === w[1] || q.id.endsWith("/" + w[1])))) warn(p.file, `Canon links to the toy "${w[1]}".`)
  }
  const fm = { ...p.fm }
  fm.tags = [...new Set([...list(fm.tags), ...(fm.type === "index" ? [] : TAGGED.flatMap((k) => list(fm[k]).map((v) => `${k}/${slug(v)}`))), ...(p.fm.draft ? ["status/draft"] : []), ...(fm.type === "index" ? [] : flags(p))])]
  try {
    const d = execFileSync("git", ["log", "-1", "--format=%cI", "--", p.file], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()
    if (d) fm.modified = d
  } catch {}
  const isIndex = fm.type === "index"
  const body = (isIndex ? "" : infobox(p.fm) + notes(p)) + columns(link(images(expand(p.body), p.file), p.id, list(p.fm.nolink)))
  const dest = path.join(out, p.rel)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.writeFileSync(dest, `---\n${stringify(fm)}---\n\n${body}`)
}
console.log(`${pages.length} pages prepared, ${total} automatic links added.`)
