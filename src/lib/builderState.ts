import { getSong } from './songs'
import { loadBible } from './bible'
import { usableLinks, type ServiceLink } from './links'
import {
  usableSections,
  type ChosenBackground,
  type Pick,
  type PsalmPart,
  type SectionBackgrounds,
  type ServiceLang,
  type SlideBackground,
  type SongRole,
  type SongStructure
} from './buildService'
import { rangeOf, resolvePsalmPart } from './psalms'
import { resolveScripturePart, scriptureRangeOf, type ScripturePart, type ScriptureRange } from './scripture'
import { isEmptyOutline, readOutlineValue, type Outline } from './outline'

/**
 * A compact record of *how* a service was assembled, saved alongside the deck so
 * the builder can be reopened on it.
 *
 * The envelope alone can't do this: `buildService` renders a song down to
 * finished slides, and the arrangement that produced them — which stanzas play,
 * which repeats, how lines were grouped — isn't recoverable from the output. So
 * the picks are recorded separately, by reference rather than by value: a song
 * is its id (the songbook is bundled in the app), a psalm is its chapter and
 * verse range. That keeps the sidecar small and lets it survive a songbook
 * update.
 *
 * The relay stores serviceData verbatim and never inspects its shape, so this
 * rides along under a `builder` key on the envelope.
 */
export const BUILDER_STATE_VERSION = 1

export type SavedPick =
  | {
      type: 'song'
      songId: number
      lang: ServiceLang
      role?: SongRole
      /**
       * Legacy, read but never written. The field was called `offering` and
       * held `true`, then 'only' | 'both', before communion made it a role.
       * See readRole.
       */
      offering?: 'only' | 'both' | boolean
      structure?: SongStructure | null
      background?: ChosenBackground
    }
  | {
      /**
       * A clip or a picture. The background carries the URL, so reopening the
       * service finds the same file — nothing about it is re-derivable from the
       * deck the way a song is from its id.
       */
      type: 'media'
      title: string
      background: SlideBackground
    }
  | {
      /** A Bible reading: passages from any book, each saved as its range so
       *  reopening the service reads the verses from the bundled bible again. */
      type: 'scripture'
      passages: ScriptureRange[]
      lang: ServiceLang
      background?: ChosenBackground
    }
  | {
      type: 'psalm'
      /** The psalms of one responsive reading, in order. Each range is
       *  inclusive; omitted means the whole psalm. */
      psalms?: SavedPsalm[]
      /** Legacy (one psalm per pick), read but never written. Consecutive
       *  legacy psalm picks are read back as one reading. */
      chapter?: number
      from?: number
      to?: number
      lang: ServiceLang
      background?: ChosenBackground
    }

export interface SavedPsalm {
  chapter: number
  from?: number
  to?: number
}

export interface BuilderState {
  version: number
  day: string
  date: string
  picks: SavedPick[]
  /** Where this service can be watched or joined. Also on the envelope, but
   *  read back from here — this is the record of what was typed. */
  links?: ServiceLink[]
  /** The sermon outline, as typed. Also in the deck, inside the sermon. */
  outline?: Outline
  /** Backgrounds for the cards Cantica adds itself. Also on the envelope. */
  sections?: SectionBackgrounds
}

/** Distil the live picks into something small enough to store and reload. */
export function toBuilderState(
  day: string,
  date: string,
  picks: Pick[],
  links: ServiceLink[] = [],
  outline: Outline | null = null,
  sections: SectionBackgrounds = {}
): BuilderState {
  const usable = usableLinks(links)
  const chosen = usableSections(sections)
  // Omitted when unset, like the rest, so the saved record of an older service
  // compares equal to what reopening it produces.
  const bgOf = (p: { background?: ChosenBackground }): { background?: ChosenBackground } =>
    p.background ? { background: p.background } : {}
  return {
    version: BUILDER_STATE_VERSION,
    day,
    date,
    ...(usable.length ? { links: usable } : {}),
    // Omitted when there is none, so a service without one stores exactly what
    // it stored before the field existed.
    ...(!isEmptyOutline(outline) ? { outline: outline! } : {}),
    ...(Object.keys(chosen).length ? { sections: chosen } : {}),
    picks: picks.map((p): SavedPick =>
      p.type === 'song'
        ? {
            type: 'song',
            songId: p.song.song_id,
            lang: p.lang,
            role: p.role,
            structure: p.structure ?? null,
            ...bgOf(p)
          }
        : p.type === 'media'
        ? { type: 'media', title: p.title, background: p.background }
        : p.type === 'scripture'
        ? { type: 'scripture', passages: p.passages.map(scriptureRangeOf), lang: p.lang, ...bgOf(p) }
        : {
            type: 'psalm',
            // The Pick keeps resolved verses, not the range that produced them —
            // the ends of each list are that range.
            psalms: p.psalms.map(rangeOf),
            lang: p.lang,
            ...bgOf(p)
          }
    )
  }
}

/** A stored pick's role, migrating the two older offering encodings. */
function readRole(p: { role?: SongRole; offering?: 'only' | 'both' | boolean }): SongRole | undefined {
  if (p.role) return p.role
  if (p.offering === true || p.offering === 'only') return 'offering'
  if (p.offering === 'both') return 'offering+general'
  return undefined
}

/** A saved pick's background, if it still has the shape of one. */
function readBg(p: { background?: unknown }): { background?: ChosenBackground } {
  const bg = p.background as ChosenBackground | undefined
  return bg && typeof bg === 'object' && typeof bg.value === 'string' && bg.value && typeof bg.type === 'string'
    ? { background: bg }
    : {}
}

/** Pull a builder sidecar out of a stored service, if it carries one. */
export function readBuilderState(serviceData: unknown): BuilderState | null {
  if (!serviceData || typeof serviceData !== 'object') return null
  const b = (serviceData as { builder?: unknown }).builder
  if (!b || typeof b !== 'object') return null
  const s = b as Partial<BuilderState>
  if (!Array.isArray(s.picks)) return null
  return {
    version: Number(s.version ?? 1),
    day: String(s.day ?? ''),
    date: String(s.date ?? ''),
    picks: s.picks,
    links: usableLinks(Array.isArray(s.links) ? s.links : []),
    outline: readOutlineValue(s.outline) ?? undefined,
    sections: usableSections(s.sections)
  }
}

/**
 * Which app put a service in the store.
 *
 * Written by the presenter when it publishes its own order; absent on
 * everything this builder saves, and on anything saved before either app knew
 * to say. So "no origin" means "built here", which is the safe reading — a
 * service with a builder sidecar is reopenable whatever it claims, and one
 * without is not.
 */
export interface ServiceOrigin {
  app?: string
  publishedAt?: string
}

export function readOrigin(serviceData: unknown): ServiceOrigin | null {
  if (!serviceData || typeof serviceData !== 'object') return null
  const o = (serviceData as { origin?: unknown }).origin
  if (!o || typeof o !== 'object') return null
  const { app, publishedAt } = o as ServiceOrigin
  return { app: app ? String(app) : undefined, publishedAt: publishedAt ? String(publishedAt) : undefined }
}

/** Assembled on the projection machine and published from there. */
export const isFromPresenter = (serviceData: unknown): boolean =>
  readOrigin(serviceData)?.app === 'lumen-presenter'

/**
 * Rebuild live picks from a sidecar. Anything that no longer resolves — a song
 * dropped from the songbook, a psalm range that doesn't exist — is skipped
 * rather than failing the whole load, and reported so the caller can say what
 * went missing.
 */
export async function fromBuilderState(
  state: BuilderState
): Promise<{ picks: Pick[]; skipped: number }> {
  const picks: Pick[] = []
  let skipped = 0

  // Psalms need both bibles; only pay for them if the service actually has one.
  const needsBible = state.picks.some((p) => p.type === 'psalm' || p.type === 'scripture')
  const [te, en] = needsBible
    ? await Promise.all([loadBible('telugu'), loadBible('web')])
    : [null, null]

  for (const [i, p] of state.picks.entries()) {
    if (p.type === 'song') {
      const song = await getSong(p.songId)
      if (!song) {
        skipped++
        continue
      }
      picks.push({
        key: `s-${p.songId}-${i}`,
        type: 'song',
        song,
        lang: p.lang,
        role: readRole(p),
        structure: p.structure ?? null,
        ...readBg(p)
      })
    } else if (p.type === 'media') {
      // Nothing to look up: the file is wherever it was uploaded, and the
      // background carries that address. A clip whose file has since been
      // deleted still comes back as an item — better a broken picture the
      // operator can see and replace than a silently shorter service.
      picks.push({ key: `m-${i}`, type: 'media', title: p.title, background: p.background })
    } else if (p.type === 'scripture') {
      // Passage by passage, so one that no longer resolves is skipped and
      // counted rather than costing the whole reading.
      const parts: ScripturePart[] = []
      for (const r of p.passages ?? []) {
        const part = resolveScripturePart(te, en, r)
        if (part) parts.push(part)
        else skipped++
      }
      if (parts.length) picks.push({ key: `b-${i}`, type: 'scripture', passages: parts, lang: p.lang, ...readBg(p) })
    } else {
      const saved: SavedPsalm[] = p.psalms ?? (p.chapter != null ? [{ chapter: p.chapter, from: p.from, to: p.to }] : [])
      const parts: PsalmPart[] = []
      for (const r of saved) {
        const part = resolvePsalmPart(te, en, r.chapter, r.from, r.to)
        if (part) parts.push(part)
        else skipped++
      }
      if (!parts.length) continue
      // A service saved while each psalm was its own pick: psalms saved side by
      // side were read as one reading then too, so they come back as one.
      const prev = picks[picks.length - 1]
      const legacy = !p.psalms && state.picks[i - 1]?.type === 'psalm' && !(state.picks[i - 1] as { psalms?: unknown }).psalms
      if (legacy && prev?.type === 'psalm') {
        picks[picks.length - 1] = { ...prev, psalms: [...prev.psalms, ...parts] }
        continue
      }
      picks.push({ key: `p-${parts[0].chapter}-${i}`, type: 'psalm', psalms: parts, lang: p.lang, ...readBg(p) })
    }
  }

  return { picks, skipped }
}
