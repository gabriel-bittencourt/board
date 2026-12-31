import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Text } from '../inspector/message.tsx'

// What a message's text reads as on the inspector's page, rendered as the page renders it.

/** What the page shows of `text`, as its reader reads it: the words, without the markup. */
const shown = (text: string, names: Record<string, string>) => renderToStaticMarkup(<Text text={text} names={names} />).replace(/<[^>]+>/g, '')

describe("a message's text on the inspector's page", () => {
  it('shows an exact mention by its name, or its ID with none, and one left open as it is written', () => {
    const names = { 'vercel:user:ada': 'Ada', 'vercel:user:bob': 'Bob' }
    expect(shown('cc @[vercel:user:ada] and @[vercel:user:bob, then @[slack:T1:U2]', names)).toBe('cc @Ada and @[vercel:user:bob, then @slack:T1:U2')
  })

  it('shows a mention whose actor ID holds an email by name, as the sidebar does, and an email mention the same way', () => {
    const agent = 'tailscale:user:gabriel.bleite00@gmail.com+cadence'
    const person = 'tailscale:user:gabriel.bleite00@gmail.com'
    const names = { [agent]: 'cadence', [person]: 'gabriel.bleite00', 'ada@example.com': 'Ada' }
    expect(shown(`cc @[${agent}] and @[${person}]`, names)).toBe('cc @cadence and @gabriel.bleite00')
    expect(shown('cc @[ada@example.com]', names)).toBe('cc @Ada')
    // The email inside the ID is the actor's, not a mailto of its own.
    expect(renderToStaticMarkup(<Text text={`cc @[${agent}]`} names={names} />)).not.toMatch(/mailto:/)
    expect(shown(`see \`@[${agent}]\``, names)).toBe(`see @[${agent}]`)
  })
})
