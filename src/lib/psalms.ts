import type { IndexedBible } from './bible'
import type { PsalmPart, PsalmVerse } from './buildService'

/**
 * One psalm reference → its verses, Telugu beside English, or null when the
 * reference names nothing (no such psalm, or a range it does not have).
 *
 * The one place a chapter and range become verses: the builder, a reopened
 * sidecar and a deck read back all resolve psalms, and three copies of this
 * would drift on exactly the edge — "1 to the last verse is the whole psalm" —
 * that decides how the reading is headed.
 */
export function resolvePsalmPart(
  te: IndexedBible | null,
  en: IndexedBible | null,
  chapter: number,
  from?: number | null,
  to?: number | null
): PsalmPart | null {
  const teV = te?.byBook['Psalms']?.[chapter] ?? []
  const enByVerse = new Map((en?.byBook['Psalms']?.[chapter] ?? []).map((v) => [v.verse, v.text]))
  let verses: PsalmVerse[] = teV.map((v) => ({
    verse: v.verse,
    telugu: v.text,
    english: enByVerse.get(v.verse) ?? ''
  }))
  if (from != null && to != null) {
    if (from > to) return null
    verses = verses.filter((v) => v.verse >= from && v.verse <= to)
  }
  if (!verses.length) return null
  return { chapter, verses, whole: verses.length === teV.length }
}

/** How a reading names one psalm: "23" for all of it, "23:1-3" or "23:4" for part. */
export function psalmRef(part: PsalmPart): string {
  const nums = part.verses.map((v) => Number(v.verse)).filter((n) => Number.isFinite(n))
  if (part.whole || !nums.length) return String(part.chapter)
  const lo = Math.min(...nums)
  const hi = Math.max(...nums)
  return lo === hi ? `${part.chapter}:${lo}` : `${part.chapter}:${lo}-${hi}`
}

/** "Psalm 23", "Psalm 23, 24", "Psalm 23:1-3, 24". */
export const psalmLabel = (parts: PsalmPart[]): string => `Psalm ${parts.map(psalmRef).join(', ')}`

/** The range a part was resolved from, for saving and re-editing: blank = all. */
export function rangeOf(part: PsalmPart): { chapter: number; from?: number; to?: number } {
  if (part.whole || !part.verses.length) return { chapter: part.chapter }
  return { chapter: part.chapter, from: part.verses[0].verse, to: part.verses[part.verses.length - 1].verse }
}
