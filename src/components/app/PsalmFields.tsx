import { useEffect, useState } from 'react'
import { loadBible } from '../../lib/bible'
import { Icon } from './Icons'

/** One psalm as typed: its number and an optional verse range (blank = whole psalm). */
export interface PsalmRef {
  chapter: string
  from: string
  to: string
}

interface Row {
  chapter: string
  from: string
  to: string
}

/**
 * Choosing psalms and their verse ranges — one, or several read together.
 *
 * Shared by the picker (adding a reading) and the edit sheet (changing the one
 * that is already there), because both need identical rules: the same 1–150
 * bound, the same verse count read from the bundled bible, and the same
 * refusal of a range that psalm does not have. Two copies of that drift.
 *
 * Several psalms are entered here, in the one sheet, rather than by coming back
 * for "another": they are one responsive reading, read under one heading, so
 * they are chosen — and land — together.
 */
export function PsalmFields({
  initial,
  submitVerb,
  max = 1,
  onSubmit
}: {
  /** The psalms already in the reading, when one is being changed. */
  initial?: { chapter: number; from?: number; to?: number }[]
  /** 'Add' when it is landing, 'Save' when an existing one is being changed. */
  submitVerb: string
  /** How many psalms may be entered (Infinity for no limit); above 1 the sheet
   *  offers "Add another psalm". */
  max?: number
  /** Resolves true when it was accepted, so the caller can close. Each ref's
   *  from/to are either both blank (the whole psalm) or both filled. */
  onSubmit: (refs: PsalmRef[]) => Promise<boolean>
}): JSX.Element {
  const [rows, setRows] = useState<Row[]>(() =>
    initial?.length
      ? initial.map((x) => ({
          chapter: String(x.chapter),
          from: x.from != null ? String(x.from) : '',
          to: x.to != null ? String(x.to) : ''
        }))
      : [{ chapter: '23', from: '', to: '' }]
  )
  const [busy, setBusy] = useState(false)
  /** chapter number -> how many verses it has */
  const [verseCounts, setVerseCounts] = useState<Record<number, number> | null>(null)

  // The psalm's length is what makes From/To meaningful.
  useEffect(() => {
    let alive = true
    void loadBible('telugu').then((b) => {
      if (!alive) return
      const counts: Record<number, number> = {}
      for (const [ch, verses] of Object.entries(b.byBook['Psalms'] ?? {})) {
        counts[Number(ch)] = verses.length
      }
      setVerseCounts(counts)
    })
    return () => {
      alive = false
    }
  }, [])

  const setRow = (i: number, patch: Partial<Row>): void =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  // The next psalm is usually the next chapter (Psalm 1, then Psalm 2).
  const addRow = (): void =>
    setRows((rs) => {
      const prev = Number(rs[rs.length - 1]?.chapter)
      const next = Number.isInteger(prev) && prev >= 1 && prev < 150 ? prev + 1 : 1
      return [...rs, { chapter: String(next), from: '', to: '' }]
    })
  const removeRow = (i: number): void => setRows((rs) => rs.filter((_, j) => j !== i))

  /** Everything the sheet needs to know about one row. */
  const check = (r: Row) => {
    const ch = Number(r.chapter)
    const chapterOk = Number.isInteger(ch) && ch >= 1 && ch <= 150
    const count = chapterOk ? (verseCounts?.[ch] ?? null) : null
    const lo = r.from.trim() ? Number(r.from) : null
    const hi = r.to.trim() ? Number(r.to) : null
    const error = ((): string | null => {
      if (!chapterOk) return 'Psalms go from 1 to 150.'
      if (count === null) return null // still loading
      if (lo !== null && (!Number.isInteger(lo) || lo < 1 || lo > count))
        return `First verse must be between 1 and ${count}.`
      if (hi !== null && (!Number.isInteger(hi) || hi < 1 || hi > count))
        return `Last verse must be between 1 and ${count}.`
      if (lo !== null && hi !== null && lo > hi) return 'First verse must not be after the last.'
      return null
    })()
    const ranged = lo !== null || hi !== null
    const whole = !ranged || ((lo ?? 1) === 1 && (hi ?? count) === count)
    // How the reading will name it: the chapter alone when it is all of it.
    const short = count === null ? '' : whole ? `${ch}` : `${ch}:${lo ?? 1}–${hi ?? count}`
    return { ch, chapterOk, count, lo, hi, error, ranged, short }
  }
  const checked = rows.map(check)

  const loading = checked.some((c) => c.chapterOk && c.count === null)
  const blocked = checked.some((c) => c.error)
  const willBe =
    loading || blocked
      ? ''
      : rows.length === 1
        ? checked[0].ranged
          ? `Psalm ${checked[0].short}`
          : `Psalm ${checked[0].ch}, all ${checked[0].count} verses`
        : `Psalm ${checked.map((c) => c.short).join(', ')}`

  const submit = async (): Promise<void> => {
    setBusy(true)
    try {
      // An open-ended range still needs both ends downstream, so the blank side
      // is filled from the psalm's own bounds.
      await onSubmit(
        checked.map((c, i) => ({
          chapter: rows[i].chapter,
          from: c.ranged ? String(c.lo ?? 1) : '',
          to: c.ranged ? String(c.hi ?? c.count ?? '') : ''
        }))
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
                <span className="list-label !p-0">Psalm {i + 1} of the reading</span>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => removeRow(i)}
                  aria-label={`Remove psalm ${i + 1}`}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2">
              <label className="min-w-0">
                <span className="list-label">Psalm</span>
                <span className="search-field mt-1">
                  <input
                    inputMode="numeric"
                    value={r.chapter}
                    onChange={(e) => setRow(i, { chapter: e.target.value })}
                    aria-label={many ? `Psalm ${i + 1} number` : 'Psalm number'}
                    placeholder="1–150"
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
                    aria-label={many ? `Psalm ${i + 1} first verse` : 'First verse'}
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
                    aria-label={many ? `Psalm ${i + 1} last verse` : 'Last verse'}
                  />
                </span>
              </label>
            </div>

            <p className="mt-2.5 text-[13px] leading-relaxed text-ink-muted">
              {!c.chapterOk ? (
                'Psalms go from 1 to 150.'
              ) : c.count === null ? (
                'Checking that psalm…'
              ) : (
                <>
                  <b className="text-ink">
                    Psalm {c.ch} has {c.count} verse{c.count === 1 ? '' : 's'}
                  </b>{' '}
                  (1–{c.count}). Leave From and To empty for the whole psalm.
                </>
              )}
            </p>
            {c.error && c.chapterOk && <p className="mt-1.5 text-[13px] font-medium text-red-600">{c.error}</p>}
          </div>
        )
      })}

      {rows.length < max && (
        <button type="button" className="btn-app btn-app-quiet btn-block mt-3.5 text-[15px]" onClick={addRow}>
          <Icon name="plus" size={17} strokeWidth={2.4} /> Add another psalm
        </button>
      )}

      <button
        className="btn-app btn-app-primary btn-block mt-3.5"
        onClick={() => void submit()}
        disabled={busy || blocked || loading}
      >
        {busy ? 'Working…' : willBe ? `${submitVerb} ${willBe}` : `${submitVerb} psalm`}
      </button>
      <p className="pb-2 pt-3 text-[13px] leading-relaxed text-ink-muted">
        {many
          ? 'They land as one responsive reading — one heading, one section — Telugu and English together.'
          : 'It lands as a responsive reading, Telugu and English together.'}
      </p>
    </div>
  )
}
