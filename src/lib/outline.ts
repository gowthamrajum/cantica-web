import type { ServiceItem, ServiceSlide } from './buildService'

/**
 * The sermon outline — the preacher's points, on one slide or a few.
 *
 * It belongs INSIDE the sermon, straight after the card, the way a verse quoted
 * during it does. A long outline is split by the preacher into slides — one per
 * section of the sermon — because a dozen points on one slide can't be read
 * from the back of the room. Each slide's points are its lines, so it auto-fits
 * like any text slide, and the sermon's title rides on every one as the caption.
 *
 * A deliberate mirror of lumen-presenter's control/outline.ts and the relay's
 * readOutline/withSermon (grey-gratis-ice server.js): all three read the same
 * shape and the same `outline` flag. Keep them in step.
 */
export interface Outline {
  title: string
  /** Every point, in order, flattened across the slides. What a reader that
   *  predates `sections` shows — all of the words, on one slide. */
  points: string[]
  /** The points split into slides. Absent when the outline is one slide, so a
   *  one-slide outline is exactly what it was before slides existed. */
  sections?: string[][]
}

const OUTLINE_LABEL = 'Sermon outline'
/** The item an outline travels in when the service has no sermon card of its own. */
export const OUTLINE_ITEM_TITLE = 'Sermon Outline'
/** The church's own sermon card, matched in both languages. */
export const SERMON = /sermon|వాక్యోపదేశం/i

let _uid = 0
const uid = (): string =>
  `wo-${Date.now().toString(36)}-${(++_uid).toString(36)}-${Math.random().toString(36).slice(2, 6)}`

export const isOutline = (sl: ServiceSlide): boolean => sl.outline === true

/** Points typed one per line, blank lines dropped. */
export const pointsOf = (text: string): string[] =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

/** An outline from a title and its slides; empty slides are dropped, and none
 *  left means no outline at all. */
export function makeOutline(title: string, sections: string[][]): Outline | null {
  const kept = sections.map((s) => s.map((p) => p.trim()).filter(Boolean)).filter((s) => s.length)
  if (!kept.length) return null
  return { title: title.trim(), points: kept.flat(), ...(kept.length > 1 ? { sections: kept } : {}) }
}

/** The outline's slides — one, unless it was split. */
export const sectionsOf = (o: Outline): string[][] => (o.sections?.length ? o.sections : [o.points])

/** Nothing worth a slide: no points. */
export const isEmptyOutline = (o: Outline | null | undefined): boolean => !o || !o.points.length

/** Whatever was stored, as an outline or null. */
export function readOutlineValue(v: unknown): Outline | null {
  if (!v || typeof v !== 'object') return null
  const o = v as { title?: unknown; points?: unknown; sections?: unknown }
  const title = String(o.title ?? '')
  if (Array.isArray(o.sections) && o.sections.length) {
    const made = makeOutline(
      title,
      o.sections.map((s) => (Array.isArray(s) ? s.map(String) : []))
    )
    if (made) return made
  }
  return makeOutline(title, [Array.isArray(o.points) ? o.points.map(String) : []])
}

/** The outline in an item's slides — every outline slide, in order. */
export function readOutline(slides: ServiceSlide[]): Outline | null {
  const mine = slides.filter(isOutline)
  if (!mine.length) return null
  return makeOutline(mine[0].caption ?? '', mine.map((sl) => sl.lines ?? []))
}

/** The outline anywhere in a deck — in the sermon card, or standing on its own. */
export const outlineInDeck = (items: ServiceItem[]): Outline | null => {
  for (const it of items) {
    const o = readOutline(it.slides ?? [])
    if (o) return o
  }
  return null
}

/** One slide per section, each carrying the title. `ids` are reused by position,
 *  so an edit keeps the slides that are already up where they are. */
export function outlineSlides(o: Outline, ids: string[] = []): ServiceSlide[] {
  const title = o.title.trim()
  const parts = sectionsOf(o)
  return parts.map((points, i) => ({
    id: ids[i] ?? uid(),
    kind: 'text',
    label: parts.length > 1 ? `${title || OUTLINE_LABEL} · ${i + 1}/${parts.length}` : title || OUTLINE_LABEL,
    lines: points,
    ...(title ? { caption: title } : {}),
    outline: true,
    // The phones can follow along; the stream keeps whatever the sermon says,
    // since a block of points over the camera hides the preacher.
    broadcastUsers: true
  }))
}

/**
 * The slides with this outline in them — replacing the outline slides already
 * there, in the place the first of them was, or going in straight after the
 * card. An empty outline takes them out.
 */
export function withOutline(slides: ServiceSlide[], o: Outline | null): ServiceSlide[] {
  const at = slides.findIndex(isOutline)
  const old = slides.filter(isOutline).map((sl) => sl.id)
  const rest = slides.filter((sl) => !isOutline(sl))
  if (isEmptyOutline(o)) return old.length ? rest : slides
  const where = at >= 0 ? at : Math.min(1, rest.length)
  return [...rest.slice(0, where), ...outlineSlides(o!, old), ...rest.slice(where)]
}
