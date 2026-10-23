import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

// MapLibre finds its web worker next to its own file (new URL('./maplibre-gl-worker.mjs', import.meta.url)).
// Vite moves MapLibre into node_modules/.vite/deps during dev, so that relative URL breaks
// ("Worker failed to load"). `?url` makes Vite serve/copy the worker file and give us its real URL.
setWorkerUrl(workerUrl)
