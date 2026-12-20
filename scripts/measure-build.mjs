import { spawn } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outputDir = path.join(root, 'artifacts/build-metrics')
const compareAll = process.argv.includes('--compare')
const bundlerArg = process.argv.find((arg) => arg.startsWith('--bundler='))?.split('=')[1]
const bundlers = compareAll ? ['turbopack', 'webpack'] : [bundlerArg ?? 'turbopack']

const stripAnsi = (value) => value.replace(
  // eslint-disable-next-line no-control-regex
  /\u001B\][^\u0007]*(?:\u0007|\u001B\u005C)|\u001B\[[0-?]*[ -/]*[@-~]/g,
  '',
)

function readRssTree(rootPid) {
  return new Promise((resolve) => {
    const ps = spawn('ps', ['-eo', 'pid=,ppid=,rss='], {
      encoding: 'utf8',
    })

    let stdout = ''
    ps.stdout.on('data', (chunk) => {
      stdout += chunk
    })
    ps.on('close', () => {
      const rows = stdout.trim().split('\n').filter(Boolean).map((line) => {
        const [pid, ppid, rss] = line.trim().split(/\s+/).map(Number)
        return { pid, ppid, rss }
      })
      const descendants = new Set([rootPid])

      for (let changed = true; changed;) {
        changed = false
        for (const row of rows) {
          if (descendants.has(row.ppid) && !descendants.has(row.pid)) {
            descendants.add(row.pid)
            changed = true
          }
        }
      }

      resolve(rows.reduce(
        (total, row) => total + (descendants.has(row.pid) ? row.rss : 0),
        0,
      ))
    })
    ps.on('error', () => resolve(0))
  })
}

async function measure(bundler) {
  await rm(path.join(root, '.next'), { recursive: true, force: true })

  const script = bundler === 'webpack' ? 'build:webpack' : 'build'
  const startedAt = Date.now()
  const child = spawn('pnpm', ['run', script], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let output = ''
  let peakRssKb = 0
  let compilationStartedMs
  let compilationFinishedMs
  let pagesStartedMs
  let pagesFinishedMs

  const pollMemory = setInterval(async () => {
    peakRssKb = Math.max(peakRssKb, await readRssTree(child.pid))
  }, 100)

  const collect = (chunk) => {
    const text = stripAnsi(chunk.toString())
    output += text
    process.stdout.write(text)

    const elapsedMs = Date.now() - startedAt
    if (compilationStartedMs === undefined && /Creating an optimized production build|Compiling/i.test(text)) {
      compilationStartedMs = elapsedMs
    }
    if (compilationFinishedMs === undefined && /Compiled successfully|Compiled in/i.test(text)) {
      compilationFinishedMs = elapsedMs
    }
    if (pagesStartedMs === undefined && /Collecting page data|Generating static pages/i.test(text)) {
      pagesStartedMs = elapsedMs
    }
    if (pagesFinishedMs === undefined) {
      const staticPages = text.match(/Generating static pages \((\d+)\/(\d+)\)/i)
      if (
        (/Finalizing page optimization/i.test(text))
        || (staticPages && staticPages[1] === staticPages[2])
      ) {
        pagesFinishedMs = elapsedMs
      }
    }
  }

  child.stdout.on('data', collect)
  child.stderr.on('data', collect)

  const exitCode = await new Promise((resolve) => {
    child.on('close', resolve)
  })
  clearInterval(pollMemory)
  peakRssKb = Math.max(peakRssKb, await readRssTree(child.pid))

  const totalMs = Date.now() - startedAt
  const result = {
    bundler,
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    startedAt: new Date(startedAt).toISOString(),
    exitCode,
    totalMs,
    compilationMs: compilationFinishedMs === undefined
      ? null
      : compilationFinishedMs - (compilationStartedMs ?? 0),
    pageGenerationMs: pagesFinishedMs === undefined
      ? null
      : pagesFinishedMs - (pagesStartedMs ?? 0),
    peakMemoryMiB: Number((peakRssKb / 1024).toFixed(1)),
  }

  await mkdir(outputDir, { recursive: true })
  await writeFile(
    path.join(outputDir, `${bundler}.json`),
    `${JSON.stringify(result, null, 2)}\n`,
  )
  await writeFile(
    path.join(outputDir, `${bundler}.log`),
    output,
  )

  console.log(`\nBuild metricas (${bundler}): ${JSON.stringify(result)}`)
  return result
}

const results = []
for (const bundler of bundlers) {
  results.push(await measure(bundler))
}

const markdown = [
  '# Metricas de build',
  '',
  `Gerado em: ${new Date().toISOString()}`,
  '',
  '| Bundler | Status | Tempo total | Compilacao | Geracao de paginas | Pico de memoria |',
  '| --- | --- | ---: | ---: | ---: | ---: |',
  ...results.map((result) => [
    `| ${result.bundler}`,
    `${result.exitCode === 0 ? 'OK' : `Falhou (${result.exitCode})`}`,
    `${(result.totalMs / 1000).toFixed(2)} s`,
    `${result.compilationMs === null ? 'n/a' : `${(result.compilationMs / 1000).toFixed(2)} s`}`,
    `${result.pageGenerationMs === null ? 'n/a' : `${(result.pageGenerationMs / 1000).toFixed(2)} s`}`,
    `${result.peakMemoryMiB.toFixed(1)} MiB |`,
  ].join(' | ').replace(/\|\|/g, '| |')),
  '',
].join('\n')

await mkdir(outputDir, { recursive: true })
await writeFile(path.join(outputDir, 'summary.md'), markdown)

if (results.some((result) => result.exitCode !== 0)) {
  process.exitCode = 1
}
