import { useEffect, useSyncExternalStore } from 'react'

/**
 * How the operator phones look: a theme and an icon style, chosen on the phone
 * and kept on it.
 *
 * A theme is a whole look: ground, surfaces, accent, corner radius and a matching
 * icon style. The colours themselves live in index.css under
 * `[data-op-theme='…']`; this file only knows each theme's name, tone, swatch
 * for the picker and default icons. The icon style can be set apart from the
 * theme, for an operator who likes the colours of one and the glyphs of another.
 *
 * "Automatic" keeps the arrangement the phones had before themes existed:
 * the service phone dark (read at the back of a dim room, against the slides),
 * the sermon phone light (read and typed on in a lit hall).
 */
export type OpThemeId = 'midnight' | 'graphite' | 'onyx' | 'daylight' | 'porcelain' | 'sage'
export type IconStyle = 'outline' | 'bold' | 'duotone' | 'solid'
export type ThemeChoice = 'auto' | 'system' | OpThemeId
export type IconChoice = 'theme' | IconStyle
/** Which screen is asking: Automatic resolves differently for each. */
export type OpSurface = 'service' | 'sermon' | 'watch' | 'connect'

export type OpTheme = {
  id: OpThemeId
  name: string
  tone: 'dark' | 'light'
  blurb: string
  icons: IconStyle
  /** For the picker's preview tile and the browser chrome. Mirrors index.css. */
  swatch: { bg: string; surface: string; border: string; text: string; accent: string; info: string }
}

export const OP_THEMES: readonly OpTheme[] = [
  {
    id: 'midnight',
    name: 'Midnight',
    tone: 'dark',
    blurb: 'Navy and gold',
    icons: 'outline',
    swatch: { bg: '#070a11', surface: '#0f1522', border: '#263044', text: '#eef1f7', accent: '#f5b544', info: '#38bdf8' }
  },
  {
    id: 'graphite',
    name: 'Graphite',
    tone: 'dark',
    blurb: 'Charcoal and violet',
    icons: 'duotone',
    swatch: { bg: '#0c0c0e', surface: '#141417', border: '#2a2a30', text: '#ededf0', accent: '#8b7cf6', info: '#2dd4bf' }
  },
  {
    id: 'onyx',
    name: 'Onyx',
    tone: 'dark',
    blurb: 'True black, high contrast',
    icons: 'bold',
    swatch: { bg: '#000000', surface: '#0a0a0a', border: '#3a3a3a', text: '#ffffff', accent: '#ffd60a', info: '#00b4ff' }
  },
  {
    id: 'daylight',
    name: 'Daylight',
    tone: 'light',
    blurb: 'Ivory and gold',
    icons: 'outline',
    swatch: { bg: '#f3f0e9', surface: '#ffffff', border: '#e6e0d4', text: '#172033', accent: '#e8a019', info: '#0284c7' }
  },
  {
    id: 'porcelain',
    name: 'Porcelain',
    tone: 'light',
    blurb: 'Cool white and blue',
    icons: 'solid',
    swatch: { bg: '#f4f6f9', surface: '#ffffff', border: '#e3e8ef', text: '#0f172a', accent: '#2563eb', info: '#0891b2' }
  },
  {
    id: 'sage',
    name: 'Sage',
    tone: 'light',
    blurb: 'Soft green and emerald',
    icons: 'duotone',
    swatch: { bg: '#eef2ee', surface: '#fbfcfa', border: '#dde5dc', text: '#14231b', accent: '#0f8a5f', info: '#2563eb' }
  }
]

export const ICON_STYLES: readonly { id: IconStyle; name: string; blurb: string }[] = [
  { id: 'outline', name: 'Outline', blurb: 'Fine lines' },
  { id: 'bold', name: 'Bold', blurb: 'Heavy lines, easiest to see' },
  { id: 'duotone', name: 'Duotone', blurb: 'Lines over a soft tint' },
  { id: 'solid', name: 'Solid', blurb: 'Filled shapes' }
]

const THEME_BY_ID = Object.fromEntries(OP_THEMES.map((t) => [t.id, t])) as Record<OpThemeId, OpTheme>

const KEY = 'cantica-op-appearance'
type Stored = { theme: ThemeChoice; icons: IconChoice }
const DEFAULTS: Stored = { theme: 'auto', icons: 'theme' }

const isTheme = (v: unknown): v is OpThemeId => typeof v === 'string' && v in THEME_BY_ID
const isIcon = (v: unknown): v is IconStyle => ICON_STYLES.some((s) => s.id === v)

function read(): Stored {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null') as Partial<Stored> | null
    if (!raw) return DEFAULTS
    const theme = raw.theme === 'auto' || raw.theme === 'system' || isTheme(raw.theme) ? raw.theme : 'auto'
    const icons = raw.icons === 'theme' || isIcon(raw.icons) ? raw.icons : 'theme'
    return { theme, icons }
  } catch {
    return DEFAULTS
  }
}

// One store for every mounted screen, so the header button, the picker and the
// root all agree without passing the choice down, and a change made on the
// connect screen is already in place on the phone it leads to.
let current: Stored = typeof localStorage === 'undefined' ? DEFAULTS : read()
const listeners = new Set<() => void>()
const emit = (): void => listeners.forEach((l) => l())

function subscribe(l: () => void): () => void {
  listeners.add(l)
  const onStorage = (e: StorageEvent): void => {
    if (e.key !== KEY) return
    current = read()
    emit()
  }
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  window.addEventListener('storage', onStorage)
  mq.addEventListener('change', l)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
    mq.removeEventListener('change', l)
  }
}

function write(next: Stored): void {
  current = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Private mode: the choice holds for this visit.
  }
  emit()
}

const systemDark = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches

export function resolveTheme(choice: ThemeChoice, surface: OpSurface, dark = systemDark()): OpTheme {
  if (isTheme(choice)) return THEME_BY_ID[choice]
  if (choice === 'system') return THEME_BY_ID[dark ? 'midnight' : 'daylight']
  return THEME_BY_ID[surface === 'sermon' ? 'daylight' : 'midnight']
}

export type Appearance = {
  theme: OpTheme
  icons: IconStyle
  themeChoice: ThemeChoice
  iconChoice: IconChoice
  setTheme: (t: ThemeChoice) => void
  setIcons: (i: IconChoice) => void
}

export function useOpAppearance(surface: OpSurface): Appearance {
  const stored = useSyncExternalStore(subscribe, () => current, () => DEFAULTS)
  // Read on every render rather than cached: the media listener above only
  // has to cause the render for "Match phone" to follow the phone.
  const dark = useSyncExternalStore(subscribe, systemDark, () => true)
  const theme = resolveTheme(stored.theme, surface, dark)
  return {
    theme,
    icons: stored.icons === 'theme' ? theme.icons : stored.icons,
    themeChoice: stored.theme,
    iconChoice: stored.icons,
    setTheme: (t) => write({ ...current, theme: t }),
    setIcons: (i) => write({ ...current, icons: i })
  }
}

/**
 * Paint what is outside the screen's own box — the document behind the
 * safe-area insets and the browser's toolbar — in the theme's ground, so a
 * light theme does not sit in a black frame.
 */
export function useThemeChrome(theme: OpTheme): void {
  useEffect(() => {
    const html = document.documentElement
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const was = meta?.content
    html.style.setProperty('--op-doc-bg', theme.swatch.bg)
    html.style.colorScheme = theme.tone
    if (meta) meta.content = theme.swatch.bg
    return () => {
      html.style.removeProperty('--op-doc-bg')
      html.style.colorScheme = ''
      if (meta && was) meta.content = was
    }
  }, [theme])
}
