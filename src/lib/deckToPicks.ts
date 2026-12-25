import { listSongs, getSong } from './songs'
import { loadBible } from './bible'
import { RESPONSIVE_READING, type ChosenBackground, type Pick, type PsalmPart, type ServiceEnvelope, type ServiceItem, type ServiceLang } from './buildService'
import { resolvePsalmPart } from './psalms'
import { parseScriptureTitle, resolveScripturePart, SCRIPTURE_READING, type ScripturePart } from './scripture'

/**
 * Recover editable picks from a finished deck.
 *
 * A service published from the presenter is slides, not choices: the songs were
 * arranged there and the deck records the result, never the decisions. So this
 * works backwards from what a deck still says out loud — an item's title — and
 * finds that song in the songbook again.
 *
 * What comes back is therefore the SONG, not the arrangement. Which stanzas
 * played, which repeated, how lines were grouped onto slides: none of that is in
 * the deck and none of it is guessed at here. A recovered song plays in written
 * order, and the caller has to say so, because saving over the original replaces
 * a considered arrangement with a default one.
 *
 * Everything that is not a song or a psalm — welcome cards, the countdown, the
 * sermon, media — has no pick to become. Those are reported rather than dropped
 * quietly: they are most of what makes the presenter's order a service, and
 * whoever is about to overwrite it should be told what leaves.
 */

export interface Recovered {
  picks: Pick[]
  /** Items with no equivalent in the builder, and why. */
  dropped: { title: string; reason: string }[]
}

/** Any character from the Telugu Unicode block. */
const TELUGU = /[ఀ-౿]/

/** Titles compare on letters and digits alone — spacing, case and punctuation
 *  drift between the two apps and none of it distinguishes two songs. */
const norm = (s: string): string =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim()

/** "Psalm 23", "Psalm 23:1-6", "Psalm 23:1-3, 24" — the titles psalmsToItems writes. */
const PSALM = /^psalm\s+\d{1,3}/i
/** One reference of that list: 23, 23:4 or 23:1-6. */
const PSALM_REF = /^(\d{1,3})(?:\s*[:.]\s*(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?)?$/

/** A psalm item's title → the chapter and range of each psalm it reads, or null. */
function psalmRefs(title: string): { chapter: number; from?: number; to?: number }[] | null {
  if (!PSALM.test(title)) return null
  const out: { chapter: number; from?: number; to?: number }[] = []
  for (const piece of title.replace(/^psalm\s+/i, '').split(',')) {
    const m = PSALM_REF.exec(piece.trim())
    if (!m) return null
    const from = m[2] ? Number(m[2]) : undefined
    out.push({ chapter: Number(m[1]), from, to: m[3] ? Number(m[3]) : from })
  }
  return out.length ? out : null
}

/** Which languages an item's slides are actually in. */
function langOf(item: ServiceItem): ServiceLang {
  let te = false
  let en = false
  for (const s of item.slides ?? []) {
    // A reading's opening card is always in both languages, whatever the verses are.
    if (s.label === RESPONSIVE_READING || s.label === SCRIPTURE_READING) continue
    for (const l of s.lines ?? []) {
      if (!l || !l.trim()) continue
      if (TELUGU.test(l)) te = true
      else if (/[A-Za-z]/.test(l)) en = true
    }
  }
  if (te && en) return 'both'
  return te ? 'telugu' : 'english'
}

/** An item's background, carried back onto the pick rebuilt from it. */
function bgOf(it: ServiceItem): { background?: ChosenBackground } {
  const bg = it.background
  return bg && typeof bg.value === 'string' && bg.value && typeof bg.type === 'string' ? { background: bg } : {}
}

export async function picksFromDeck(envelope: ServiceEnvelope): Promise<Recovered> {
  const items = envelope.service.items ?? []
  const picks: Pick[] = []
  const dropped: { title: string; reason: string }[] = []

  const metas = await listSongs()
  const byName = new Map<string, number>()
  // First writer wins: two songs sharing a name are indistinguishable from a
  // title alone, and picking the later one would be arbitrary rather than right.
  for (const m of metas) {
    const k = norm(m.song_name)
    if (k && !byName.has(k)) byName.set(k, m.song_id)
  }

  // Only pay for the bibles if the deck actually has a reading in it.
  const isScripture = (it: ServiceItem): boolean => it.slides?.[0]?.label === SCRIPTURE_READING
  const wantsPsalm = items.some((it) => PSALM.test(String(it.title ?? '')) || isScripture(it))
  const [te, en] = wantsPsalm
    ? await Promise.all([loadBible('telugu'), loadBible('web')])
    : [null, null]

  for (const [i, it] of items.entries()) {
    const title = String(it.title ?? '').trim()
    const hasWords = (it.slides ?? []).some((s) => (s.lines ?? []).some((l) => l && l.trim()))
    if (!hasWords) {
      dropped.push({ title: title || 'Untitled', reason: 'no words on it — a countdown, media or a blank card' })
      continue
    }

    // A Bible reading is known by its card, not its title: "Psalms 23" or
    // "John 3" alone could be anything.
    if (isScripture(it)) {
      const ranges = parseScriptureTitle(title, te?.order ?? [])
      const parts: ScripturePart[] = []
      for (const r of ranges ?? []) {
        const part = resolveScripturePart(te, en, r)
        if (part) parts.push(part)
        else dropped.push({ title: `${r.book} ${r.chapter}`, reason: 'that Bible reference could not be read' })
      }
      if (!ranges) dropped.push({ title: title || 'Untitled', reason: 'that Bible reference could not be read' })
      if (parts.length) picks.push({ key: `b-${i}`, type: 'scripture', passages: parts, lang: langOf(it), ...bgOf(it) })
      continue
    }

    const refs = psalmRefs(title)
    if (refs) {
      const parts: PsalmPart[] = []
      for (const r of refs) {
        const part = resolvePsalmPart(te, en, r.chapter, r.from, r.to)
        if (part) parts.push(part)
        else dropped.push({ title: `Psalm ${r.chapter}`, reason: 'that psalm reference could not be read' })
      }
      if (!parts.length) continue
      // A deck built while each psalm was its own item writes them side by
      // side under one heading; they were one reading, so they come back as one.
      const prev = picks[picks.length - 1]
      if (prev?.type === 'psalm' && psalmRefs(String(items[i - 1]?.title ?? '').trim())) {
        picks[picks.length - 1] = { ...prev, psalms: [...prev.psalms, ...parts] }
        continue
      }
      picks.push({ key: `p-${parts[0].chapter}-${i}`, type: 'psalm', psalms: parts, lang: langOf(it), ...bgOf(it) })
      continue
    }

    // The heading half of a responsive reading: its verses are the next item,
    // which becomes the psalm pick, so the heading is not lost — it is rebuilt.
    if (/^responsive reading$/i.test(title)) continue

    const id = byName.get(norm(title))
    if (id === undefined) {
      dropped.push({ title: title || 'Untitled', reason: 'not a song in this songbook' })
      continue
    }
    const song = await getSong(id)
    if (!song) {
      dropped.push({ title, reason: 'not a song in this songbook' })
      continue
    }
    // No `structure`: the arrangement is not in the deck, so the song comes back
    // whole and in written order rather than pretending to remember.
    picks.push({ key: `s-${id}-${i}`, type: 'song', song, lang: langOf(it), structure: null, ...bgOf(it) })
  }

  return { picks, dropped }
}
