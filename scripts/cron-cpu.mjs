// Prints one line per cron run of the deployed Worker, then min / median / max CPU time.
// Usage: node scripts/cron-cpu.mjs [runs] [worker]   (default 15 runs; worker defaults to wrangler.jsonc)
// Example: node scripts/cron-cpu.mjs 20 airspace-lab-cron
import { spawn, spawnSync } from 'node:child_process'

const wanted = Number(process.argv[2] ?? 15)
const worker = process.argv[3]
const cron = []
const requests = new Map()

const tailArgs = worker ? ['wrangler', 'tail', worker, '--format', 'json'] : ['wrangler', 'tail', '--format', 'json']
const tail = spawn('npx', tailArgs, { shell: true, stdio: ['ignore', 'pipe', 'inherit'] })
tail.stdout.setEncoding('utf8')

let buffer = ''
tail.stdout.on('data', (chunk) => {
  buffer += chunk
  for (let event = nextEvent(); event !== null; event = nextEvent()) record(event)
})
process.on('SIGINT', finish)

// wrangler prints pretty JSON objects back to back, so split on balanced braces, not on lines.
function nextEvent() {
  const start = buffer.indexOf('{')
  if (start < 0) return null
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < buffer.length; i++) {
    const char = buffer[i]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
    } else if (char === '"') inString = true
    else if (char === '{') depth++
    else if (char === '}' && --depth === 0) {
      const text = buffer.slice(start, i + 1)
      buffer = buffer.slice(i + 1)
      try {
        return JSON.parse(text)
      } catch {
        return {}
      }
    }
  }
  return null
}

function record(event) {
  if (event.event?.cron) {
    cron.push(event.cpuTime)
    console.log(`cron ${cron.length}/${wanted}  cpu ${event.cpuTime} ms  wall ${event.wallTime} ms  ${event.outcome}`)
    if (cron.length >= wanted) finish()
  } else if (event.event?.request) {
    const path = new URL(event.event.request.url).pathname
    requests.set(path, [...(requests.get(path) ?? []), event.cpuTime])
  }
}

function summary(values) {
  const sorted = [...values].sort((a, b) => a - b)
  return `n=${sorted.length} min ${sorted[0]} median ${sorted[Math.floor(sorted.length / 2)]} max ${sorted.at(-1)} ms`
}

function finish() {
  // On Windows, kill() stops only the shell and leaves wrangler running, so end the whole child tree.
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(tail.pid), '/T', '/F'])
  else tail.kill()
  console.log(cron.length > 0 ? `\ncron  ${summary(cron)}` : '\nNo cron runs seen.')
  for (const [path, values] of requests) console.log(`${path}  ${summary(values)}`)
  process.exit(0)
}
