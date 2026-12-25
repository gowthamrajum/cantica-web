import { useEffect, useState } from 'react'
import { Sheet } from './Sheet'
import { Icon } from './Icons'
import { listBackgrounds, type LibraryBackground } from '../../lib/relay'
import type { ChosenBackground } from '../../lib/buildService'
import { USES, usesOf, type UseId } from '../../lib/bgTags'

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
  noneLabel,
  use,
  onPick,
  onClose
}: {
  open: boolean
  title: string
  hint?: string
  current?: ChosenBackground
  /** What "none" means here, when it isn't the service's background. */
  noneLabel?: string
  /** The library group that fits what is being set — the picker opens on it. */
  use?: UseId
  onPick: (bg: ChosenBackground | undefined) => void
  onClose: () => void
}): JSX.Element {
  const [list, setList] = useState<LibraryBackground[] | null | undefined>(undefined)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<UseId | 'all'>('all')

  useEffect(() => {
    if (!open) return
    setQuery('')
    let live = true
    void library().then((l) => {
      if (!live) return
      setList(l)
      // Open on the group that fits, unless nothing has been put in it yet.
      setGroup(use && (l ?? []).some((b) => usesOf(b.tags).includes(use)) ? use : 'all')
    })
    return () => {
      live = false
    }
  }, [open, use])

  const q = query.trim().toLowerCase()
  const inGroup = (b: LibraryBackground, g: UseId | 'all'): boolean => g === 'all' || usesOf(b.tags).includes(g)
  const groups = USES.map((u) => ({ ...u, n: (list ?? []).filter((b) => inGroup(b, u.id)).length })).filter((g) => g.n)
  const shown = (list ?? []).filter(
    (b) => inGroup(b, group)
  ).filter(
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
            <span className="list-title block">{noneLabel ?? 'Same as the service'}</span>
            <span className="list-sub block">{noneLabel ? 'Whatever Cantica would play' : 'No background of its own'}</span>
          </span>
          {!current && <Icon name="check" size={18} strokeWidth={2.4} className="flex-none text-gold-600" />}
        </button>
      </div>

      {groups.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto px-[var(--gutter)] pt-3 pb-0.5">
          {[...groups.map((g) => ({ id: g.id as UseId | 'all', label: g.label, n: g.n })), { id: 'all' as const, label: 'All', n: list?.length ?? 0 }].map(
            (g) => (
              <button
                key={g.id}
                className={`flex-none rounded-full border px-3 py-1.5 text-[13px] font-semibold ${
                  group === g.id ? 'border-navy-700 bg-navy-700 text-white' : 'border-line bg-card text-ink'
                }`}
                aria-pressed={group === g.id}
                onClick={() => setGroup(g.id)}
              >
                {g.label} <span className="opacity-60">{g.n}</span>
              </button>
            )
          )}
        </div>
      )}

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
