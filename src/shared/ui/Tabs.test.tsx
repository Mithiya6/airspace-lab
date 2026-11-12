import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Tab, TabList, TabPanel, Tabs } from './Tabs.tsx'

function Example() {
  return (
    <Tabs>
      <TabList aria-label="Panel sections">
        <Tab id="layers">Layers</Tab>
        <Tab id="traffic">Traffic</Tab>
      </TabList>
      <TabPanel id="layers">Layer controls</TabPanel>
      <TabPanel id="traffic">Aircraft list</TabPanel>
    </Tabs>
  )
}

describe('Tabs', () => {
  it('exposes tab semantics and shows the first panel', () => {
    render(<Example />)

    expect(screen.getByRole('tablist', { name: 'Panel sections' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Layers' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Layer controls')
  })

  it('switches panels when another tab is chosen', () => {
    render(<Example />)

    fireEvent.click(screen.getByRole('tab', { name: 'Traffic' }))
    expect(screen.getByRole('tab', { name: 'Traffic' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Aircraft list')
  })
})
