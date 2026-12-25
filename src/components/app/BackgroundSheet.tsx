import { useEffect, useState } from 'react'
import { Sheet } from './Sheet'
import { Icon } from './Icons'
import { listBackgrounds, type LibraryBackground } from '../../lib/relay'
import type { ChosenBackground } from '../../lib/buildService'

/** Fetched once per visit: every row's picker shows the same library. */
let cached: Promise<LibraryBackground[] | null> | null = null
const library = (): Promise<LibraryBackground[] | null> => {
  if (!cached) cached = listBackgrounds().then((l) => (l === null ? ((cached = null), null) : l))
  return cached
}

/** The chosen background for a library entry, in the shape Cantica plays. */
export const backgroundOf = (b: LibraryBackground): ChosenBackground => ({
  type: b.kind === 'image' ? 'image' : 'video',
  value: b.url,
  fit: 'cover',
  name: b.name
})

/**
 * Pick a background from the shared library for one part of the service.
 *
 * Library only: those are the files every presenter already keeps a copy of,
 * so a choice made here plays on Sunday without anything to download. The
 * first row hands the part back to the service's own background.
 */
export function BackgroundSheet({
  open,
  title,
  hint,
  current,
  onPick,
  onClose
}: {
  open: boolean
  title: string
  hint?: string
  current?: ChosenBackground
  onPick: (bg: ChosenBackground | undefined) => void
  onClose: () => void
}): JSX.Element {
  const [list, setList] = useState<LibraryBackground[] | null | undefined>(undefined)
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) return
    setQuery('')
    let live = true
    void library().then((l) => live && setList(l))
    return () => {
      live = false
    }
  }, [open])

  const q = query.trim().toLowerCase()
  const shown = (list ?? []).filter(
    (b) => !q || b.name.toLowerCase().includes(q) || (b.tags ?? []).some((t) => t.includes(q))
  )
  const pick = (bg: ChosenBackground | undefined): void => {
    onPick(bg)
    onClose()
  }

  return (
    <Sheet open={open} title={title} onClose={onClose}>
      {hint && <p className="px-[var(--gutter)] pb-2 text-[13.5px] text-ink-muted">{hint}</p>}
      <div className="list-group mt-1">
        <button className="list-row w-full text-left" onClick={() => pick(undefined)}>
          <span className="min-w-0 flex-1">
            <span className="list-title block">Same as the service</span>
            <span className="list-sub block">No background of its own</span>
          </span>
          {!current && <Icon name="check" size={18} strokeWidth={2.4} className="flex-none text-gold-600" />}
        </button>
      </div>

      <div className="px-[var(--gutter)] pt-3">
        <input
          className="search-field w-full"
          type="search"
          placeholder="Search backgrounds"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search backgrounds"
        />
      </div>

      {list === undefined ? (
        <p className="px-[var(--gutter)] py-4 text-[14px] text-ink-muted">Loading the library…</p>
      ) : list === null ? (
        <p className="px-[var(--gutter)] py-4 text-[14px] text-ink-muted">
          The background library couldn’t be reached. Check the connection and try again.
        </p>
      ) : !shown.length ? (
        <p className="px-[var(--gutter)] py-4 text-[14px] text-ink-muted">
          {list.length ? 'No background matches that.' : 'The library is empty — an admin adds backgrounds at /admin/backgrounds.'}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 px-[var(--gutter)] py-3 sm:grid-cols-3">
          {shown.map((b) => {
            const on = current?.value === b.url
            return (
              <button
                key={b.id}
                className={`app-card !m-0 flex flex-col overflow-hidden text-left ${on ? 'ring-2 ring-gold-500' : ''}`}
                onClick={() => pick(backgroundOf(b))}
                aria-pressed={on}
              >
                {b.kind === 'image' ? (
                  <img className="aspect-video w-full bg-black object-cover" src={b.url} alt="" loading="lazy" />
                ) : (
                  <video
                    className="pointer-events-none aspect-video w-full bg-black object-cover"
                    src={`${b.url}#t=0.1`}
                    muted
                    playsInline
                    preload="metadata"
                  />
                )}
                <span className="flex items-center gap-1.5 p-2">
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{b.name}</span>
                  {on && <Icon name="check" size={16} strokeWidth={2.4} className="flex-none text-gold-600" />}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </Sheet>
  )
}
