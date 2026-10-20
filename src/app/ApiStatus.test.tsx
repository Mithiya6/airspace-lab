import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/msw/server.ts'
import { renderWithQuery } from '../test/render.tsx'
import { ApiStatus } from './ApiStatus.tsx'

describe('ApiStatus', () => {
  it('shows Online when the BFF health check succeeds', async () => {
    renderWithQuery(<ApiStatus />)

    expect(screen.getByRole('status')).toHaveTextContent('Checking…')
    expect(await screen.findByText('Online')).toBeInTheDocument()
  })

  it('shows Unavailable when the BFF returns an error', async () => {
    server.use(http.get('*/api/health', () => new HttpResponse(null, { status: 503 })))

    renderWithQuery(<ApiStatus />)

    expect(await screen.findByText('Unavailable')).toBeInTheDocument()
  })

  it('shows Unavailable when the response does not match the contract', async () => {
    server.use(http.get('*/api/health', () => HttpResponse.json({ status: 'maybe' })))

    renderWithQuery(<ApiStatus />)

    expect(await screen.findByText('Unavailable')).toBeInTheDocument()
  })
})
