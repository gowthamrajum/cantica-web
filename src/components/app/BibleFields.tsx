import { useEffect, useState } from 'react'
import { loadBible, teBook, type IndexedBible } from '../../lib/bible'
import { chapterIn, chaptersIn } from '../../lib/reference'
import type { ScriptureRange } from '../../lib/scripture'
import { Icon } from './Icons'

interface Row {
  book: string
  chapter: string
  from: string
  to: string
}

/**
 * Choosing a Bible reading: one passage or several, from any book.
 *
 * The psalm sheet's sibling, with a book in front of the chapter. The bounds
 * come from the bundled Telugu bible (the order the books are listed in, how
 * many chapters a book has, how many verses a chapter has), so a reference the
 * bible does not have is refused here rather than landing as an empty reading.
 */
export function BibleFields({
  initial,
  submitVerb,
  onSubmit
}: {
  /** The passages already in the reading, when one is being changed. */
  initial?: ScriptureRange[]
  /** 'Add' when it is landing, 'Save' when an existing one is being changed. */
  submitVerb: string
  /** Resolves true when it was accepted, so the caller can close. A range with
   *  no from/to is the whole chapter. */
  onSubmit: (ranges: ScriptureRange[]) => Promise<boolean>
}): JSX.Element {
  const [rows, setRows] = useState<Row[]>(() =>
    initial?.length
      ? initial.map((x) => ({
          book: x.book,
          chapter: String(x.chapter),
          from: x.from != null ? String(x.from) : '',
          to: x.to != null ? String(x.to) : ''
        }))
      : [{ book: 'John', chapter: '3', from: '16', to: '21' }]
  )
  const [busy, setBusy] = useState(false)
  const [bible, setBible] = useState<IndexedBible | null>(null)

  useEffect(() => {
    let alive = true
    void loadBible('telugu').then((b) => alive && setBible(b))
    return () => {
      alive = false
    }
  }, [])

  const books = bible?.order ?? []
  const setRow = (i: number, patch: Partial<Row>): void =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  // A second passage is most often from the same book, a little further on.
  const addRow = (): void =>
    setRows((rs) => {
      const prev = rs[rs.length - 1]
      return [...rs, { book: prev?.book ?? 'John', chapter: prev?.chapter ?? '1', from: '', to: '' }]
    })
  const removeRow = (i: number): void => setRows((rs) => rs.filter((_, j) => j !== i))

  /** Everything the sheet needs to know about one row. */
  const check = (r: Row) => {
    const chapters = bible ? chaptersIn(bible, r.book) : null
    const ch = Number(r.chapter)
    const chapterOk = chapters === null || (Number.isInteger(ch) && ch >= 1 && ch <= chapters)
    const count = bible && chapterOk ? chapterIn(bible, r.book, ch).length || null : null
    const lo = r.from.trim() ? Number(r.from) : null
    const hi = r.to.trim() ? Number(r.to) : null
    const error = ((): string | null => {
      if (!bible) return null // still loading
      if (!chapters) return 'Choose a book.'
      if (!chapterOk) return `${r.book} has chapters 1 to ${chapters}.`
      if (!count) return `No verses in ${r.book} ${ch}.`
      if (lo !== null && (!Number.isInteger(lo) || lo < 1 || lo > count))
        return `First verse must be between 1 and ${count}.`
      if (hi !== null && (!Number.isInteger(hi) || hi < 1 || hi > count))
        return `Last verse must be between 1 and ${count}.`
      if (lo !== null && hi !== null && lo > hi) return 'First verse must not be after the last.'
      return null
    })()
    const ranged = lo !== null || hi !== null
    const a = lo ?? 1
    const b = hi ?? (lo !== null && !r.to.trim() ? lo : (count ?? 0))
    const whole = !ranged || (a === 1 && b === count)
    const name = !count ? '' : whole ? `${r.book} ${ch}` : a === b ? `${r.book} ${ch}:${a}` : `${r.book} ${ch}:${a}-${b}`
    return { ch, chapters, chapterOk, count, a, b, error, ranged, whole, name }
  }
  const checked = rows.map(check)

  const loading = !bible
  const blocked = checked.some((c) => c.error)
  const willBe = loading || blocked ? '' : checked.map((c) => c.name).join('; ')

  const submit = async (): Promise<void> => {
    setBusy(true)
    try {
      // A From alone reads that one verse; a To alone reads from the start.
      await onSubmit(
        checked.map((c, i) =>
          c.whole
            ? { book: rows[i].book, chapter: c.ch }
            : { book: rows[i].book, chapter: c.ch, from: c.a, to: c.b }
        )
      )
    } finally {
      setBusy(false)
    }
  }

  const many = rows.length > 1

  return (
    <div className="px-[var(--gutter)]">
      {rows.map((r, i) => {
        const c = checked[i]
        return (
          <div key={i} className={i ? 'mt-4' : ''}>
            {many && (
              <div className="mb-1 flex items-center justify-between">
                <span className="list-label !p-0">Passage {i + 1} of the reading</span>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => removeRow(i)}
                  aria-label={`Remove passage ${i + 1}`}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            )}
            <label className="block min-w-0">
              <span className="list-label">Book</span>
              <span className="search-field mt-1">
                <select
                  value={r.book}
                  onChange={(e) => setRow(i, { book: e.target.value, chapter: '1', from: '', to: '' })}
                  aria-label={many ? `Passage ${i + 1} book` : 'Book'}
                  disabled={loading}
                >
                  {loading && <option value={r.book}>{r.book}</option>}
                  {books.map((b) => (
                    <option key={b} value={b}>
                      {teBook(b)} · {b}
                    </option>
                  ))}
                </select>
              </span>
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <label className="min-w-0">
                <span className="list-label">Chapter</span>
                <span className="search-field mt-1">
                  <input
                    inputMode="numeric"
                    value={r.chapter}
                    onChange={(e) => setRow(i, { chapter: e.target.value })}
                    aria-label={many ? `Passage ${i + 1} chapter` : 'Chapter'}
                    placeholder={c.chapters ? `1–${c.chapters}` : '—'}
                  />
                </span>
              </label>
              <label className="min-w-0">
                <span className="list-label">From</span>
                <span className="search-field mt-1">
                  <input
                    inputMode="numeric"
                    value={r.from}
                    placeholder={c.count ? '1' : '—'}
                    onChange={(e) => setRow(i, { from: e.target.value })}
                    aria-label={many ? `Passage ${i + 1} first verse` : 'First verse'}
                  />
                </span>
              </label>
              <label className="min-w-0">
                <span className="list-label">To</span>
                <span className="search-field mt-1">
                  <input
                    inputMode="numeric"
                    value={r.to}
                    placeholder={c.count ? String(c.count) : '—'}
                    onChange={(e) => setRow(i, { to: e.target.value })}
                    aria-label={many ? `Passage ${i + 1} last verse` : 'Last verse'}
                  />
                </span>
              </label>
            </div>

            <p className="mt-2.5 text-[13px] leading-relaxed text-ink-muted">
              {loading ? (
                'Opening the bible…'
              ) : c.count ? (
                <>
                  <b className="text-ink">
                    {r.book} {c.ch} has {c.count} verse{c.count === 1 ? '' : 's'}
                  </b>{' '}
                  (1–{c.count}). Leave From and To empty for the whole chapter.
                </>
              ) : null}
            </p>
            {c.error && <p className="mt-1.5 text-[13px] font-medium text-red-600">{c.error}</p>}
          </div>
        )
      })}

      <button type="button" className="btn-app btn-app-quiet btn-block mt-3.5 text-[15px]" onClick={addRow}>
        <Icon name="plus" size={17} strokeWidth={2.4} /> Add another passage
      </button>

      <button
        className="btn-app btn-app-primary btn-block mt-3.5"
        onClick={() => void submit()}
        disabled={busy || blocked || loading}
      >
        {busy ? 'Working…' : willBe ? `${submitVerb} ${willBe}` : `${submitVerb} reading`}
      </button>
      <p className="pb-2 pt-3 text-[13px] leading-relaxed text-ink-muted">
        {many
          ? 'They land as one Bible reading — one heading, one section — Telugu and English together.'
          : 'It lands as a Bible reading, Telugu and English together.'}
      </p>
    </div>
  )
}
