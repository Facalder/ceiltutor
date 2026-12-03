import { describe, expect, it } from 'vitest'
import { fail, ok } from '@/shared/api-contract'
import { HINT_CEILINGS } from '@/shared/constants'

describe('shared contracts smoke test', () => {
  it('defines Hint Ceiling levels HC0 through HC3 in order', () => {
    expect(HINT_CEILINGS).toEqual(['HC0', 'HC1', 'HC2', 'HC3'])
  })

  it('builds consistent API response envelopes', () => {
    expect(ok({ status: 'ok' })).toEqual({
      success: true,
      data: { status: 'ok' }
    })

    expect(fail('RATE_LIMITED', 'Terlalu banyak permintaan')).toEqual({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak permintaan'
      }
    })
  })
})
