import { useEffect, useRef, useState } from 'react'
import { loadBible, teBook, type IndexedBible } from '../../lib/bible'
import { chapterIn, explainReference, parseReference, suggestBooks } from '../../lib/reference'
import { formatPassages, type ScriptureRange } from '../../lib/scripture'
import { Icon } from './Icons'

/** "John 3", "John 3:16" or "John 3:16-21": a saved range back as typed text. */
const textOf = (r: ScriptureRange): string =>
  r.from == null
    ? `${r.book} ${r.chapter}`
    : r.from === r.to || r.to == null
      ? `${r.book} ${r.chapter}:${r.from}`
      : `${r.book} ${r.chapter}:${r.from}-${r.to}`

/**
 * Verses → the ranges they make. "16,18-20" is two passages, 3:16 and 3:18-20,
 * because a reading's passage is one unbroken run of verses.
 */
function runsOf(verses: number[]): [number, number][] {
  const runs: [number, number][] = []
  for (const v of verses) {
    const last = runs[runs.length - 1]
    if (last && v === last[1] + 1) last[1] = v
    else runs.push([v, v])
  }
  return runs
}

/**
 * Choosing a Bible reading: one passage or several, from any book.
 *
 * Each passage is typed the way the operator remote takes a verse: one box,
 * the whole reference, in English or Telugu — "John 3:16-21", "Rom 8",
 * "యోహాను 3", or the Telugu name romanised ("Yohanu 3") for a phone without
 * a Telugu keyboard. While the book is still being typed, the books it could
 * be are offered to tap. The parser is the remote's own (parseReference), so
 * a reference that works on one works on the other.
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
  // Ranges from one chapter go back into one box ("Romans 8:28, 31-32"), as
  // they were typed, rather than a box each.
  const [rows, setRows] = useState<string[]>(() =>
    initial?.length
      ? initial.reduce<{ text: string[]; last: ScriptureRange | null }>(
          (acc, r) => {
            const same = acc.last && r.from != null && acc.last.from != null && acc.last.book === r.book && acc.last.chapter === r.chapter
            if (same) acc.text[acc.text.length - 1] += `,${r.to != null && r.to !== r.from ? `${r.from}-${r.to}` : r.from}`
            else acc.text.push(textOf(r))
            acc.last = r
            return acc
          },
          { text: [], last: null }
        ).text
      : ['']
  )
  const [busy, setBusy] = useState(false)
  const [te, setTe] = useState<IndexedBible | null>(null)
  const [en, setEn] = useState<IndexedBible | null>(null)
  /** The row to focus once it is on the page — the one just added. */
  const focusRow = useRef<number | null>(initial?.length ? null : 0)
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    let alive = true
    void loadBible('telugu').then((b) => alive && setTe(b))
    void loadBible('web').then((b) => alive && setEn(b))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (focusRow.current == null) return
    inputs.current[focusRow.current]?.focus()
    focusRow.current = null
  }, [rows.length])

  const order = te?.order ?? []
  const loading = !te || !en

  const setRow = (i: number, text: string): void => setRows((rs) => rs.map((r, j) => (j === i ? text : r)))
  const addRow = (): void => {
    focusRow.current = rows.length
    setRows((rs) => [...rs, ''])
  }
  const removeRow = (i: number): void => setRows((rs) => rs.filter((_, j) => j !== i))

  /** Everything the sheet needs to know about one passage as typed. */
  const check = (text: string) => {
    const q = text.trim()
    // Still on the book: no chapter typed yet. A leading 1/2/3 is part of a
    // book's name ("1 Cor"), not its chapter, so it does not end the book.
    const typingBook = /^\s*[123]?\s*[^0-9]*$/.test(q)
    const books = !loading && q && typingBook ? suggestBooks(q, order).slice(0, 6) : []
    if (!q || loading) return { books, ranges: null, label: '', count: 0, error: null, hint: null }
    const ref = parseReference(q, order)
    if (!ref) {
      return typingBook
        ? { books, ranges: null, label: '', count: 0, error: null, hint: books.length ? 'Pick the book, then the chapter and verses.' : 'No book by that name — try more of it, like “John” or “1 Cor”.' }
        : { books, ranges: null, label: '', count: 0, error: 'Couldn’t place that book — try more of its name, like “John” or “1 Cor”.', hint: null }
    }
    const problem = explainReference(ref, te, en)
    if (problem) return { books, ranges: null, label: '', count: 0, error: problem, hint: null }
    const inChapter = chapterIn(te, ref.book, ref.chapter).length || chapterIn(en, ref.book, ref.chapter).length
    const runs = ref.verses ? runsOf(ref.verses) : null
    const whole = !runs || (runs.length === 1 && runs[0][0] === 1 && runs[0][1] === inChapter)
    const ranges: ScriptureRange[] = whole
      ? [{ book: ref.book, chapter: ref.chapter }]
      : runs!.map(([from, to]) => ({ book: ref.book, chapter: ref.chapter, from, to }))
    return {
      books,
      ranges,
      label: formatPassages(ranges),
      count: whole ? inChapter : ref.verses!.length,
      whole,
      error: null,
      hint: null
    }
  }
  const checked = rows.map(check)

  const blocked = checked.some((c) => !c.ranges)
  const willBe = loading || blocked ? '' : formatPassages(checked.flatMap((c) => c.ranges ?? []))

  const submit = async (): Promise<void> => {
    if (blocked || loading) return
    setBusy(true)
    try {
      await onSubmit(checked.flatMap((c) => c.ranges ?? []))
    } finally {
      setBusy(false)
    }
  }

  const many = rows.length > 1

  return (
    <form
      className="px-[var(--gutter)]"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      {rows.map((r, i) => {
        const c = checked[i]
        return (
          <div key={i} className={i ? 'mt-4' : ''}>
            <div className="mb-1 flex min-h-[28px] items-center justify-between">
              <span className="list-label !p-0">{many ? `Passage ${i + 1}` : 'Passage'}</span>
              {many && (
                <button type="button" className="icon-btn" onClick={() => removeRow(i)} aria-label={`Remove passage ${i + 1}`}>
                  <Icon name="close" size={16} />
                </button>
              )}
            </div>
            <span className="search-field">
              <Icon name="search" size={17} />
              <input
                ref={(el) => {
                  inputs.current[i] = el
                }}
                type="text"
                inputMode="text"
                autoCapitalize="words"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                value={r}
                placeholder="John 3:16-21 or యోహాను 3"
                onChange={(e) => setRow(i, e.target.value)}
                aria-label={many ? `Passage ${i + 1} reference` : 'Bible reference'}
              />
              {r && (
                <button type="button" onClick={() => setRow(i, '')} aria-label="Clear" className="flex-none">
                  <Icon name="close" size={15} />
                </button>
              )}
            </span>

            {/* The books it could be, while the book is being typed: Telugu and
                English both, since either may be what was searched. Tapping
                one puts its name in, ready for the chapter. */}
            {c.books.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2" role="listbox" aria-label="Books">
                {c.books.map((b) => (
                  <button
                    key={b}
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[14.5px] font-semibold text-ink active:scale-[0.97]"
                    onClick={() => {
                      setRow(i, `${b} `)
                      inputs.current[i]?.focus()
                    }}
                  >
                    {teBook(b) !== b && (
                      <span lang="te" className="font-semibold">
                        {teBook(b)}
                      </span>
                    )}
                    <span className={teBook(b) !== b ? 'text-[13px] font-medium text-ink-muted' : ''}>{b}</span>
                  </button>
                ))}
              </div>
            )}

            <p className="mt-2 text-[13px] leading-relaxed text-ink-muted" aria-live="polite">
              {loading ? (
                'Opening the bible…'
              ) : c.error ? (
                <span className="font-medium text-red-600">{c.error}</span>
              ) : c.ranges ? (
                <>
                  <b className="text-ink">{c.label}</b> · {c.whole ? `the whole chapter, ${c.count}` : c.count} verse
                  {c.count === 1 ? '' : 's'}
                </>
              ) : (
                c.hint ?? 'In English or Telugu: John 3:16-21, Rom 8, యోహాను 3, Yohanu 3. A chapter alone reads all of it.'
              )}
            </p>
          </div>
        )
      })}

      <button type="button" className="btn-app btn-app-quiet btn-block mt-3.5 text-[15px]" onClick={addRow}>
        <Icon name="plus" size={17} strokeWidth={2.4} /> Add another passage
      </button>

      <button type="submit" className="btn-app btn-app-primary btn-block mt-3.5" disabled={busy || blocked || loading}>
        {busy ? 'Working…' : willBe ? `${submitVerb} ${willBe}` : `${submitVerb} reading`}
      </button>
      <p className="pb-2 pt-3 text-[13px] leading-relaxed text-ink-muted">
        {many
          ? 'They land as one Bible reading — one heading, one section — Telugu and English together.'
          : 'It lands as a Bible reading, Telugu and English together.'}
      </p>
    </form>
  )
}
