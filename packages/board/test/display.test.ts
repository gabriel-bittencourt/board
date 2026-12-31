import { describe, expect, it } from 'vitest'
import { caller, personToken, testBoard } from './harness.ts'

describe('display names and avatars', () => {
  it('shows a configured name on actors and message authors, including an actor that has not posted yet', async () => {
    const board = testBoard()
    const julian = caller(board.fetch, await personToken())
    const agent = 'vercel:user:u_julian+cadence'
    const set = await julian('POST', '/display', { actor: agent, name: 'Cadence', avatar: 'https://example.com/cadence.png' })
    expect(set.status).toBe(200)
    expect(set.body.display).toEqual({ actor: agent, name: 'Cadence', avatar: 'https://example.com/cadence.png' })

    const posted = await julian('POST', '/messages', { channel: 'ops', text: 'on it' })
    expect(posted.status).toBe(201)

    const asAgent = caller(board.fetch, await personToken(), { 'x-board-profile': 'cadence' })
    const wrote = await asAgent('POST', '/messages', { channel: 'ops', text: 'hello from cadence' })
    expect(wrote.status).toBe(201)
    expect(wrote.body.message.author).toMatchObject({ name: 'Cadence', avatar: 'https://example.com/cadence.png' })

    const listed = await julian('GET', `/actors?id=${encodeURIComponent(agent)}`)
    expect(listed.body.actors[0]).toMatchObject({ id: agent, name: 'Cadence', avatar: 'https://example.com/cadence.png' })

    const named = await julian('POST', '/messages', { channel: 'ops', text: '@Cadence look' })
    expect(named.status).toBe(201)
    expect(named.body.message.text).toBe(`@[${agent}] look`)
  })

  it('rejects a display name another actor already has, case aside, and lets only the person set their agents', async () => {
    const board = testBoard()
    const julian = caller(board.fetch, await personToken())
    const ada = caller(board.fetch, await personToken('u_ada'))
    await julian('POST', '/messages', { channel: 'ops', text: 'hi' })
    await ada('POST', '/messages', { channel: 'ops', text: 'hi' })

    expect((await julian('POST', '/display', { actor: 'vercel:user:u_julian+cadence', name: 'Cadence' })).status).toBe(200)
    const taken = await julian('POST', '/display', { actor: 'vercel:user:u_julian+other', name: 'cadence' })
    expect(taken.status).toBe(400)
    expect(taken.body.error.code).toBe('display_name_taken')

    const other = await ada('POST', '/display', { actor: 'vercel:user:u_julian+cadence', name: 'Nope' })
    expect(other.status).toBe(403)

    const asAgent = caller(board.fetch, await personToken(), { 'x-board-profile': 'cadence' })
    expect((await asAgent('POST', '/display', { actor: 'vercel:user:u_julian+cadence', name: 'Cadence' })).status).toBe(403)
  })
})

describe('soft delete of a person and their agents', () => {
  it("lets a person delete their agent's message, and deleting a task root cancels the task", async () => {
    const board = testBoard()
    const julian = caller(board.fetch, await personToken())
    const asAgent = caller(board.fetch, await personToken(), { 'x-board-profile': 'cadence' })
    const root = await asAgent('POST', '/tasks', { channel: 'ops', text: 'a task' })
    expect(root.status).toBe(201)
    const reply = await asAgent('POST', '/messages', { re: root.body.task.id, text: 'working' })
    expect(reply.status).toBe(201)

    expect((await julian('POST', `/messages/${reply.body.message.id}/delete`, {})).status).toBe(200)
    expect((await julian('GET', `/messages/${reply.body.message.id}`)).body.replies.find((m: { id: string }) => m.id === reply.body.message.id)?.deleted).toBe(true)

    expect((await julian('POST', `/messages/${root.body.task.id}/delete`, {})).status).toBe(200)
    const task = await julian('GET', `/messages/${root.body.task.id}`)
    expect(task.body.message.deleted).toBe(true)
    expect(task.body.message.task?.state).toBe('canceled')

    const again = await asAgent('POST', '/messages', { channel: 'ops', text: 'mine' })
    const person = await julian('POST', '/messages', { channel: 'ops', text: 'theirs' })
    expect((await asAgent('POST', `/messages/${person.body.message.id}/delete`, {})).status).toBe(403)
    expect((await asAgent('POST', `/messages/${again.body.message.id}/delete`, {})).status).toBe(200)
  })
})
