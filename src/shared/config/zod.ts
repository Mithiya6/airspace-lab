import { z } from 'zod'

// Without this, zod probes `new Function()` before its first object parse, and the page CSP
// (`script-src 'self'`, no 'unsafe-eval') reports that probe as a violation. Import this first in main.tsx.
z.config({ jitless: true })
