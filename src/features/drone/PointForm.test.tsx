import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PointForm } from './PointForm.tsx'

function fill(lat: string, lng: string) {
  fireEvent.change(screen.getByLabelText('Latitude'), { target: { value: lat } })
  fireEvent.change(screen.getByLabelText('Longitude'), { target: { value: lng } })
  fireEvent.click(screen.getByRole('button', { name: 'Check this point' }))
}

describe('PointForm', () => {
  it('checks a typed point inside the region, longitude first like every point in the app', () => {
    const onCheck = vi.fn()
    render(<PointForm onCheck={onCheck} />)

    fill('37.6213', '-122.3790')
    expect(onCheck).toHaveBeenCalledWith([-122.379, 37.6213])
  })

  it.each([
    ['empty fields', '', '', /Enter latitude and longitude/],
    ['text', 'north', '-122.3', /Enter latitude and longitude/],
    ['a point outside the region', '40.7128', '-74.0060', /outside the SF Bay Area data/],
  ])('explains %s next to the fields instead of checking', (_label, lat, lng, message) => {
    const onCheck = vi.fn()
    render(<PointForm onCheck={onCheck} />)

    fill(lat, lng)
    expect(onCheck).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(screen.getByLabelText('Latitude')).toHaveAttribute('aria-invalid', 'true')
  })
})
