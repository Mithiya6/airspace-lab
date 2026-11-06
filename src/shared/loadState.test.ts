import { describe, expect, it } from 'vitest'
import { loadState } from './loadState.ts'

describe('loadState', () => {
  it('is pending until the first answer', () => {
    expect(loadState({ isPending: true, isError: false, data: undefined })).toEqual({ status: 'pending' })
  })

  it('treats a failed refetch as error even when older data is still in hand', () => {
    expect(loadState({ isPending: false, isError: true, data: { items: [1] } })).toEqual({ status: 'error' })
  })

  it('is error when the request finished with nothing', () => {
    expect(loadState({ isPending: false, isError: false, data: undefined })).toEqual({ status: 'error' })
  })

  it('passes ready data through, or the picked field', () => {
    const query = { isPending: false, isError: false, data: { items: [1, 2] } }

    expect(loadState(query)).toEqual({ status: 'ready', data: { items: [1, 2] } })
    expect(loadState(query, ({ items }) => items)).toEqual({ status: 'ready', data: [1, 2] })
  })
})
