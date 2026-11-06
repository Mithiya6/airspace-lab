import { defineConfig } from 'cypress'

export default defineConfig({
  allowCypressEnv: false,
  e2e: {
    baseUrl: 'http://localhost:4173',
    // Software rendering is slow, and the first injectAxe reads a large file while the map loads.
    defaultCommandTimeout: 20000,
    video: false,
    setupNodeEvents(on) {
      // CI runners have no GPU. Rendering in software everywhere means a local run matches CI.
      on('before:browser:launch', (browser, launchOptions) => {
        if (browser.family === 'chromium') {
          launchOptions.args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader')
        }
        return launchOptions
      })
      on('task', {
        log(message: string) {
          console.log(message)
          return null
        },
      })
    },
  },
})
