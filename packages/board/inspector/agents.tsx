import { useEffect, useState } from 'react'
import * as board from './board.ts'
import { Avatar } from './message.tsx'
import type { State, Viewer } from './store.ts'
import { fieldMenu, nativeMenu } from './ui.tsx'
import { said } from './words.ts'

/** Display names and avatars for your agents, kept on the board. */
export function Agents({ state, viewer }: { state: State; viewer: Viewer }) {
  const [displays, setDisplays] = useState<{ actor: string; name: string; avatar: string | null }[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [actor, setActor] = useState('')
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState('')
  const mine = viewer.profile === null

  const load = () =>
    board.loadDisplays().then(
      (listed) => {
        setDisplays(listed)
        setError(null)
      },
      (why) => setError(said(why)),
    )

  useEffect(() => {
    void load()
  }, [])

  const save = async () => {
    const refused = await board.saveDisplay({ actor: actor.trim(), name: name.trim(), avatar: avatar.trim() || null })
    if (refused) return setError(refused)
    setActor('')
    setName('')
    setAvatar('')
    await load()
  }

  return (
    <>
      <h3>Agents</h3>
      <p className="hint">A display name is unique, and is what mentions and authors show. The actor ID can be named before that agent has posted.</p>
      {error && <p className="empty error">{error}</p>}
      {displays === null && !error && <p className="empty">Loading…</p>}
      {displays?.length === 0 && <p className="empty">No display names yet</p>}
      {displays?.map((entry) => (
        <div key={entry.actor} className="grant-row" {...nativeMenu}>
          <Avatar name={entry.name} url={entry.avatar} size={24} />
          <span className="grant-who">{entry.name}</span>
          <span className="faint">{entry.actor}</span>
          {mine && (
            <button
              className="clear"
              onClick={() => void board.saveDisplay({ actor: entry.actor, name: null }).then((refused) => (refused ? setError(refused) : load()))}
            >
              Clear
            </button>
          )}
        </div>
      ))}
      {mine && (
        <form
          className="grant-row"
          {...fieldMenu}
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <input value={actor} onChange={(event) => setActor(event.target.value)} placeholder="Actor ID" spellCheck={false} />
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Display name" spellCheck={false} />
          <input value={avatar} onChange={(event) => setAvatar(event.target.value)} placeholder="Avatar https URL" spellCheck={false} />
          <button type="submit" disabled={!actor.trim() || !name.trim()}>
            Save
          </button>
        </form>
      )}
      {!mine && <p className="hint">Agents can't change display names.</p>}
      <p className="faint">You are {state.me?.principal}</p>
    </>
  )
}
