import { reducer } from 'experimental-a2'
import { createServer } from 'experimental-a2/server'
import type { Protocol } from '../api/protocol.ts'
import { DISPLAY_SESSION, displayContract, type DisplayEvent } from '../contract/contract.ts'
import type { ActorsState, Actor } from '../contract/folds.ts'
import { ActorId } from '../contract/schemas.ts'
import { actorParts } from '../contract/profiles.ts'
import type { Identity } from './backend.ts'
import { badRequest, forbidden } from './errors.ts'

export type Display = { name: string; avatar: string | null }
export type DisplayState = { byActor: Record<string, Display> }

const NAME = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/

export function foldDisplay(state: DisplayState, event: DisplayEvent): DisplayState {
  if (event.type === 'display.set') state.byActor[event.payload.actor] = { name: event.payload.name, avatar: event.payload.avatar }
  else delete state.byActor[event.payload.actor]
  return state
}

export const displayReducer = reducer({ contract: displayContract, name: 'board.display.v1', initialState: { byActor: {} } as DisplayState }).fold(foldDisplay)

/** Actors as people see them: a configured display name and avatar win over what the actor last wrote. */
export function applyDisplays(actors: ActorsState, displays: DisplayState): ActorsState {
  if (Object.keys(displays.byActor).length === 0) return actors
  const byId: Record<string, Actor> = { ...actors.byId }
  for (const [id, display] of Object.entries(displays.byActor)) {
    const actor = byId[id]
    if (!actor) continue
    byId[id] = { ...actor, name: display.name, avatar: display.avatar ?? actor.avatar }
  }
  return { byId, byHandle: actors.byHandle }
}

const under = (principal: string, actor: string) => actor === principal || actor.startsWith(`${principal}+`)

/**
 * Display names and avatars, in session `display` of the board's log. A person, as themselves,
 * names their own agents (and themselves). Names are unique across every actor, case aside.
 */
export function createDisplay(options: { store: Parameters<typeof createServer>[0]['store'] }) {
  const session = createServer({ contract: displayContract, store: options.store }).session(DISPLAY_SESSION)
  const read = async () => (await session.state(displayReducer)).state

  return {
    read,
    async list(): Promise<Protocol['displays']['output']> {
      const { byActor } = await read()
      return {
        displays: Object.entries(byActor)
          .map(([actor, display]) => ({ actor, name: display.name, avatar: display.avatar }))
          .sort((a, b) => a.actor.localeCompare(b.actor)),
      }
    },
    async set(identity: Identity, body: Protocol['setDisplay']['input'], actors: ActorsState): Promise<Protocol['setDisplay']['output']> {
      if (identity.author.profile !== null) throw forbidden('only a person, as themselves, can set a display name')
      if (!ActorId.safeParse(body.actor).success) throw badRequest('actor: an actor ID', 'invalid_actor')
      if (!under(identity.principal.id, body.actor)) throw forbidden("you can only set a display name for yourself or one of your agents")
      if (body.name === null) {
        await session.append({ type: 'display.cleared', payload: { actor: body.actor, by: identity.actor.id } })
        return { display: null }
      }
      if (!NAME.test(body.name)) throw badRequest('name: a display name is letters, digits, `.`, `_`, and `-`, and can be mentioned as `@name`', 'invalid_display_name')
      const avatar = body.avatar === undefined ? ((await read()).byActor[body.actor]?.avatar ?? null) : body.avatar
      if (avatar !== null) {
        try {
          if (new URL(avatar).protocol !== 'https:') throw new Error('not https')
        } catch {
          throw badRequest('avatar: an https URL, or null', 'invalid_avatar')
        }
      }
      const taken = body.name.toLowerCase()
      const shown = applyDisplays(actors, await read())
      for (const actor of Object.values(shown.byId)) {
        if (actor.id !== body.actor && actor.name.toLowerCase() === taken) throw badRequest(`name: ${actor.name} is already taken`, 'display_name_taken')
      }
      for (const [id, display] of Object.entries((await read()).byActor)) {
        if (id !== body.actor && display.name.toLowerCase() === taken) throw badRequest(`name: ${display.name} is already taken`, 'display_name_taken')
      }
      await session.append({ type: 'display.set', payload: { actor: body.actor, name: body.name, avatar, by: identity.actor.id } })
      return { display: { actor: body.actor, name: body.name, avatar } }
    },
  }
}

export const principalOf = (actor: string) => actorParts(actor).principal ?? actor
