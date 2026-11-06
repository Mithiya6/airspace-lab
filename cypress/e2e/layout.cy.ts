// jsdom has no layout, so widths can only be checked in a real browser.
const PHONE_WIDTHS = [390, 320]

PHONE_WIDTHS.forEach((width) => {
  describe(`toolbar at ${width} px`, () => {
    beforeEach(() => {
      cy.viewport(width, 800)
      cy.visit('/')
      cy.get('[role="combobox"]').should('exist')
    })

    it('shows the whole search placeholder', () => {
      cy.get('[role="combobox"]').then(([input]) => {
        const style = getComputedStyle(input)
        const context = document.createElement('canvas').getContext('2d')
        if (!context) throw new Error('No 2D canvas context')
        context.font = `${style.fontSize} ${style.fontFamily}`
        const textWidth = context.measureText(input.getAttribute('placeholder') ?? '').width
        const available = input.clientWidth - parseFloat(style.paddingInlineStart) - parseFloat(style.paddingInlineEnd)
        expect(available).to.be.greaterThan(textWidth)
      })
    })

    it('does not scroll sideways', () => {
      cy.document().then((doc) => {
        expect(doc.documentElement.scrollWidth).to.be.at.most(width)
      })
    })
  })
})
