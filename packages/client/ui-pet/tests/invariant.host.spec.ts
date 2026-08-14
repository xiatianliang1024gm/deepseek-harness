import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import * as PetInvariant from '@deepseek-ai/dsh-client-ui-pet/invariant'
import InvariantRegistry from '@deepseek-ai/dsh-invariants'

describe('invariant companion', () => {
  it('registers under the package name with an empty installer', async () => {
    const ctx = new Context()
    await ctx.plugin(InvariantRegistry, { enabled: true })
    await expect(ctx.plugin(PetInvariant).await()).resolves.toBeDefined()
  })

  it('node-half apply declares the webserver inject for the manifest route', async () => {
    const { inject } = await import('@deepseek-ai/dsh-client-ui-pet')
    expect(inject).toEqual(['webServer'])
  })
})
