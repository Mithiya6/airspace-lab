import type { Result } from 'axe-core'

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']

function report(violations: Result[]) {
  const lines = violations.flatMap((violation) => [
    `[${violation.impact}] ${violation.id}: ${violation.help} (${violation.nodes.length})`,
    ...violation.nodes.map((node) => `    ${node.target.join(' ')}`),
  ])
  cy.task('log', lines.join('\n'))
}

function scan() {
  cy.injectAxe()
  cy.checkA11y(undefined, { runOnly: { type: 'tag', values: RULES } }, report)
}

function openDashboard() {
  cy.visit('/')
  cy.get('canvas', { timeout: 20000 }).should('exist')
  cy.contains('h1', 'Airspace Lab')
}

function openPanel(name: string) {
  cy.contains('button', name).click()
  cy.get('#dashboard-start-panel').should('be.visible')
}

function checkPoint(lat: string, lng: string) {
  cy.get('#dashboard-start-panel').contains('label', 'Latitude').click()
  cy.focused().clear().type(lat)
  cy.get('#dashboard-start-panel').contains('label', 'Longitude').click()
  cy.focused().clear().type(lng)
  cy.contains('button', 'Check this point').click()
}

function searchAircraft() {
  cy.get('[role="combobox"]').type('UPS')
  return cy.contains('[role="option"]', 'UPS948')
}

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
] as const

VIEWPORTS.forEach(({ name, width, height }) => {
  describe(`accessibility on ${name}`, () => {
    beforeEach(() => {
      cy.viewport(width, height)
      openDashboard()
    })

    it('first load', () => {
      scan()
    })

    it('Layers panel', () => {
      openPanel('Layers')
      scan()
    })

    it('Airspace panel', () => {
      openPanel('Airspace')
      scan()
    })

    it('search results', () => {
      searchAircraft().should('be.visible')
      cy.injectAxe()
      cy.checkA11y(
        undefined,
        { runOnly: { type: 'tag', values: RULES }, rules: { region: { enabled: false } } },
        report,
      )
    })

    it('selected aircraft', () => {
      searchAircraft().click()
      cy.get('#dashboard-end-panel').should('contain.text', 'UPS948')
      scan()
    })

    it('airports layer and selected airport details', () => {
      openPanel('Layers')
      cy.get('#dashboard-start-panel')
        .contains('button[role="switch"]', 'Airports')
        .should('have.attr', 'aria-checked', 'true')
      cy.get('#dashboard-start-panel').should('contain.text', 'FAA airfields in the region')

      cy.get('[role="combobox"]').type('SFO')
      cy.contains('[role="option"]', 'SFO').click()
      cy.get('#dashboard-end-panel').should('contain.text', 'San Francisco Intl')
      cy.get('#dashboard-end-panel').should('contain.text', 'Latest METAR')
      cy.get('#dashboard-end-panel').should('contain.text', 'KSFO')
      scan()
    })

    it('drone check form error', () => {
      openPanel('Airspace')
      checkPoint('999', '-122.3893')
      cy.get('[role="alert"]').should('be.visible')
      scan()
    })

    it('drone check result', () => {
      openPanel('Airspace')
      checkPoint('37.7786', '-122.3893')
      cy.get('#dashboard-end-panel').should('contain.text', 'LAANC')
      scan()
    })

    it('drone check with manned traffic nearby', () => {
      openPanel('Airspace')
      checkPoint('37.7050', '-122.2100')
      cy.get('#dashboard-end-panel').should('contain.text', 'UPS948')
      scan()
    })

    it('drone check with ceiling evidence', () => {
      openPanel('Airspace')
      checkPoint('37.51250615', '-122.25418226')
      cy.get('#dashboard-end-panel').should('contain.text', 'low passes by')
      scan()
    })
  })
})
