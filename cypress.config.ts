import { defineConfig } from 'cypress'

export default defineConfig({
  allowCypressEnv: false,
  e2e: {
    baseUrl: 'http://localhost:4173',
    defaultCommandTimeout: 20000,
    video: false,
    setupNodeEvents(on) {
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
