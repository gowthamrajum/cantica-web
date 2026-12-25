import { teBook, type IndexedBible } from './bible'
import { chapterIn } from './reference'
import type { PsalmVerse, ServiceItem, ServiceLang, ServiceSlide } from './buildService'

/**
 * A Bible reading: passages from any book, read as one part of the service.
 *
 * The psalm reading's sibling. A responsive reading is the psalm the church
 * reads back and forth; this is any other passage read out, so it has its own
 * card ("Scripture Reading") and can name several books at once
 * (John 3:16-21; Romans 5:8). Like the psalm reading, it is ONE item in the
 * presenter: the card, then a slide per verse, Telugu over English.
 *
 * The card's label is how a deck is recognised as a Bible reading when it is
 * read back (deckToPicks) or printed (servicePdf), so it must not change.
 */
export const SCRIPTURE_READING = 'Scripture Reading'
const SCRIPTURE_READING_TE = 'వాక్య పఠనం'

/** One passage of a reading: a book, a chapter, and the verses read from it. */
export interface ScripturePart {
  book: string
  chapter: number
  verses: PsalmVerse[]
  /** The verses are the whole chapter: name it "John 3", not "John 3:1-36". */
  whole?: boolean
}

/** A passage as typed or saved: blank from/to means the whole chapter. */
export interface ScriptureRange {
  book: string
  chapter: number
  from?: number
  to?: number
}

/**
 * One passage → its verses, Telugu beside English, or null when it names
 * nothing (no such chapter, or a range the chapter does not have).
 *
 * Telugu leads, as it does for psalms; a verse only one translation has still
 * gets its slide, so the union of both is read.
 */
export function resolveScripturePart(
  te: IndexedBible | null,
  en: IndexedBible | null,
  r: ScriptureRange
): ScripturePart | null {
  const teV = chapterIn(te, r.book, r.chapter)
  const enV = chapterIn(en, r.book, r.chapter)
  const teBy = new Map(teV.map((v) => [v.verse, v.text]))
  const enBy = new Map(enV.map((v) => [v.verse, v.text]))
  const all = [...new Set([...teV, ...enV].map((v) => v.verse))].sort((a, b) => a - b)
  if (!all.length) return null
  const ranged = r.from != null && r.to != null
  if (ranged && r.from! > r.to!) return null
  const nums = ranged ? all.filter((n) => n >= r.from! && n <= r.to!) : all
  if (!nums.length) return null
  return {
    book: r.book,
    chapter: r.chapter,
    verses: nums.map((n) => ({ verse: n, telugu: teBy.get(n) ?? '', english: enBy.get(n) ?? '' })),
    whole: nums.length === all.length
  }
}

/** "16" or "16-21": a range's verses. */
const versesOf = (r: ScriptureRange): string => (r.to == null || r.to === r.from ? `${r.from}` : `${r.from}-${r.to}`)

/**
 * "John 3:16-21; Romans 8:28, 31-32" — passages as a reading names them.
 * Ranges from the same chapter, one after another, share its name, the way
 * anyone would write them; a whole chapter is just "Romans 8".
 */
export function formatPassages(ranges: ScriptureRange[], name: (book: string) => string = (b) => b): string {
  const out: string[] = []
  let prev: ScriptureRange | null = null
  for (const r of ranges) {
    const ranged = r.from != null
    if (ranged && prev?.from != null && prev.book === r.book && prev.chapter === r.chapter) {
      out[out.length - 1] += `, ${versesOf(r)}`
    } else {
      out.push(`${name(r.book)} ${r.chapter}${ranged ? `:${versesOf(r)}` : ''}`)
    }
    prev = r
  }
  return out.join('; ')
}

/** "John 3:16-21; Romans 5:8" — the reading's title, in English. */
export const scriptureLabel = (parts: ScripturePart[]): string => formatPassages(parts.map(scriptureRangeOf))

/** The same, with the Telugu book names the congregation reads. */
const scriptureLabelTe = (parts: ScripturePart[]): string => formatPassages(parts.map(scriptureRangeOf), teBook)

/** The range a part was resolved from, for saving and re-editing. */
export function scriptureRangeOf(part: ScripturePart): ScriptureRange {
  if (part.whole || !part.verses.length) return { book: part.book, chapter: part.chapter }
  return {
    book: part.book,
    chapter: part.chapter,
    from: part.verses[0].verse,
    to: part.verses[part.verses.length - 1].verse
  }
}

// The same shape as buildService's ids. Not imported from there: buildService
// imports this file, and the other direction would be a cycle.
let _uid = 0
const uid = (): string =>
  `wr-${Date.now().toString(36)}-s${(++_uid).toString(36)}-${Math.random().toString(36).slice(2, 6)}`

/**
 * A reading → ONE presenter item: the Scripture Reading card naming every
 * passage, then a slide per verse captioned with its reference, exactly as the
 * psalm reading is built (psalmsToItems) so the two look alike on the screen.
 */
export function scriptureToItems(parts: ScripturePart[], lang: ServiceLang = 'both'): ServiceItem[] {
  const kept: { part: ScripturePart; slides: ServiceSlide[] }[] = []
  for (const part of parts) {
    const slides: ServiceSlide[] = part.verses
      .map((v) => {
        const ref = `${part.book} ${part.chapter}:${v.verse}`
        const te = String(v.telugu ?? '').trim()
        const en = String(v.english ?? '').trim()
        const lines = (lang === 'telugu' ? [te] : lang === 'english' ? [en] : [te, en]).filter(Boolean)
        return { id: uid(), kind: 'scripture' as const, label: ref, lines, caption: ref }
      })
      .filter((sl) => sl.lines.length > 0)
    if (slides.length) kept.push({ part, slides })
  }
  if (!kept.length) return []
  const read = kept.map((k) => k.part)
  const heading: ServiceSlide = {
    id: uid(),
    kind: 'text',
    label: SCRIPTURE_READING,
    lines: [SCRIPTURE_READING_TE, SCRIPTURE_READING, scriptureLabelTe(read), scriptureLabel(read)]
  }
  return [
    {
      id: uid(),
      title: scriptureLabel(read),
      kind: 'scripture',
      slides: [heading, ...kept.flatMap((k) => k.slides)]
    }
  ]
}

/**
 * A reading's title back into its ranges, against the bible's book list; null
 * if it isn't one. Reads what formatPassages writes, "Romans 8:28, 31-32"
 * included.
 */
const PASSAGE = /^(.+?)\s+(\d{1,3})(?:\s*:\s*(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?)?$/
const MORE = /^(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$/
export function parseScriptureTitle(title: string, books: string[]): ScriptureRange[] | null {
  const out: ScriptureRange[] = []
  for (const piece of title.split(';')) {
    const [head, ...rest] = piece.split(',')
    const m = PASSAGE.exec(head.trim())
    if (!m || !books.includes(m[1])) return null
    const from = m[3] ? Number(m[3]) : undefined
    out.push({ book: m[1], chapter: Number(m[2]), from, to: m[4] ? Number(m[4]) : from })
    for (const more of rest) {
      const n = MORE.exec(more.trim())
      if (!n || from == null) return null
      out.push({ book: m[1], chapter: Number(m[2]), from: Number(n[1]), to: n[2] ? Number(n[2]) : Number(n[1]) })
    }
  }
  return out.length ? out : null
}
