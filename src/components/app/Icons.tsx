import { createContext, useContext, useId, type SVGProps } from 'react'
import type { IconStyle } from '../../lib/opAppearance'

/**
 * One 24×24 icon set for the whole app, so every glyph shares a weight and
 * optical size.
 *
 * `active` thickens the stroke rather than swapping to a solid variant: these
 * glyphs carry interior detail (the play triangle, the cross on the Bible), and
 * filling them collapses that detail into a blob. Selection is carried by the
 * gold pill and navy tint behind the icon instead.
 *
 * The operator phones can draw the same glyphs in four styles (see
 * opAppearance): Outline is the set as drawn; Bold is the same lines heavier;
 * Duotone lays a soft tint of the glyph's body under its lines; Solid fills the
 * body and cuts its interior detail OUT of the fill, so the cross on the Bible
 * survives as a gap rather than being painted over. The body and the detail
 * for each glyph are in FILLS and CUTS below. A glyph with no body (a chevron,
 * a cross) has nothing to tint or fill, and is drawn Bold in those styles.
 */
export type IconName =
  | 'image'
  | 'home'
  | 'watch'
  | 'bible'
  | 'songs'
  | 'more'
  | 'chevron'
  | 'back'
  | 'close'
  | 'search'
  | 'give'
  | 'pin'
  | 'calendar'
  | 'globe'
  | 'people'
  | 'text'
  | 'external'
  | 'check'
  | 'eye'
  | 'remote'
  | 'plus'
  | 'minus'
  | 'info'
  | 'sparkle'
  | 'gear'
  | 'offering'
  | 'communion'
  | 'broadcast'
  | 'grip'
  | 'copy'
  | 'list'
  | 'power'
  | 'bell'
  | 'next'
  | 'present'
  | 'broadcast-off'
  | 'book-add'
  | 'chapter-add'
  | 'no-entry'
  | 'palette'
  | 'sun'
  | 'moon'

const IconStyleContext = createContext<IconStyle>('outline')
/** Draw every Icon inside in this style. Outside one, icons are Outline. */
export const IconStyleProvider = IconStyleContext.Provider

type Props = SVGProps<SVGSVGElement> & { name: IconName; size?: number; active?: boolean; iconStyle?: IconStyle }

const WEIGHT: Record<IconStyle, [number, number]> = {
  outline: [1.8, 2.15],
  bold: [2.3, 2.6],
  duotone: [1.8, 2.15],
  solid: [2, 2.3]
}

export function Icon({ name, size = 22, active = false, iconStyle, ...rest }: Props): JSX.Element {
  const ctx = useContext(IconStyleContext)
  const mask = useId()
  const style = iconStyle ?? ctx
  const fill = FILLS[name]
  // No body to tint or fill: draw it Bold, so a row of mixed glyphs still
  // reads as one weight.
  const look: IconStyle = (style === 'duotone' || style === 'solid') && !fill ? 'bold' : style
  const [w, wActive] = WEIGHT[look]
  const cut = look === 'solid' ? CUTS[name] : undefined
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? wActive : w}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-icon-style={look}
      {...rest}
    >
      {cut && (
        <defs>
          <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="#fff" stroke="none" />
            <g stroke="#000" fill="none" strokeWidth={active ? 2.3 : 2}>
              {cut}
            </g>
          </mask>
        </defs>
      )}
      <g mask={cut ? `url(#${mask})` : undefined}>
        {fill && look === 'duotone' && (
          // The second tone is the theme's accent where there is a theme
          // (--op-icon-tint), and a tint of the line colour where there is not.
          <g style={{ fill: 'var(--op-icon-tint, currentColor)' }} fillOpacity={0.32} stroke="none">
            {fill}
          </g>
        )}
        {fill && look === 'solid' && (
          <g fill="currentColor" stroke="none">
            {fill}
          </g>
        )}
        {PATHS[name]}
      </g>
    </svg>
  )
}

/** The glyph's body: the closed shapes Duotone tints and Solid fills. */
const FILLS: Partial<Record<IconName, JSX.Element>> = {
  home: <path d="M5 9.4 12 3.5l7 5.9v11.1H5z" />,
  watch: <rect x="2.5" y="4.5" width="19" height="13" rx="2.6" />,
  bible: <path d="M4 4.6A1.6 1.6 0 0 1 5.6 3H19v15.6H5.6A1.6 1.6 0 0 0 4 20.2z" />,
  'book-add': <path d="M4 4.6A1.6 1.6 0 0 1 5.6 3H19v15.6H5.6A1.6 1.6 0 0 0 4 20.2z" />,
  'chapter-add': (
    <path d="M12 6.2C10.3 4.9 7.6 4.4 3 4.6v13.2c4.6-.2 7.3.3 9 1.6 1.7-1.3 4.4-1.8 9-1.6V4.6c-4.6-.2-7.3.3-9 1.6z" />
  ),
  songs: (
    <>
      <circle cx="6.6" cy="18" r="2.6" />
      <circle cx="16.6" cy="15.8" r="2.6" />
      <path d="M9 5.8l10-2v3.4l-10 2z" />
    </>
  ),
  eye: <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />,
  remote: <rect x="6.4" y="2.4" width="11.2" height="19.2" rx="3" />,
  info: <circle cx="12" cy="12" r="9" />,
  'no-entry': <circle cx="12" cy="12" r="9" />,
  sparkle: <path d="M12 3l2.1 5.6L20 10.5l-5.9 1.9L12 18l-2.1-5.6L4 10.5l5.9-1.9z" />,
  next: <path d="M5.5 5.8 15 12l-9.5 6.2z" />,
  present: <rect x="2.5" y="3.5" width="19" height="12.5" rx="2" />,
  broadcast: <circle cx="12" cy="12" r="2.1" />,
  'broadcast-off': <circle cx="12" cy="12" r="2.1" />,
  calendar: <rect x="3.4" y="5" width="17.2" height="16" rx="2.6" />,
  give: <path d="M12 20.4S3.8 14.2 3.8 9.1A4.6 4.6 0 0 1 12 6.3a4.6 4.6 0 0 1 8.2 2.8c0 5.1-8.2 11.3-8.2 11.3z" />,
  pin: <path d="M12 21.2s7-6.4 7-11.2a7 7 0 1 0-14 0c0 4.8 7 11.2 7 11.2z" />,
  bell: <path d="M18 15.5V11a6 6 0 1 0-12 0v4.5L4.5 18h15L18 15.5Z" />,
  copy: <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.2" />,
  search: <circle cx="11" cy="11" r="7" />,
  gear: (
    <path d="M13.95 3.1h-3.9l-.42 2.05a6.9 6.9 0 0 0-1.62.94L6.05 5.4 4.1 8.78l1.55 1.4a7 7 0 0 0 0 1.87l-1.55 1.4 1.95 3.38 1.96-.69c.5.4 1.04.71 1.62.94l.42 2.05h3.9l.42-2.05a6.9 6.9 0 0 0 1.62-.94l1.96.69 1.95-3.38-1.55-1.4a7 7 0 0 0 0-1.87l1.55-1.4-1.95-3.38-1.96.69a6.9 6.9 0 0 0-1.62-.94z" />
  ),
  palette: <path d="M12 3a9 9 0 0 0 0 18c1.4 0 2.2-1 2.2-2.1 0-.6-.3-1.1-.6-1.5-.3-.4-.6-.9-.6-1.5 0-1.1.9-1.9 2-1.9h2.2A3.8 3.8 0 0 0 21 10.2C21 6.2 17 3 12 3z" />,
  sun: <circle cx="12" cy="12" r="4" />,
  moon: <path d="M20.3 14.6A8.4 8.4 0 1 1 9.4 3.7a6.8 6.8 0 0 0 10.9 10.9z" />,
  image: <rect x="3" y="4.5" width="18" height="15" rx="2.4" />
}

/** Interior detail Solid cuts out of the filled body, so it survives as a gap. */
const CUTS: Partial<Record<IconName, JSX.Element>> = {
  home: <path d="M9.9 21v-6.4a2.1 2.1 0 0 1 4.2 0V21z" fill="#000" stroke="none" />,
  watch: <path d="M10.2 8.6l4.6 2.4-4.6 2.4z" fill="#000" />,
  bible: <path d="M11.6 6.6v6.4M9.2 9h4.8" />,
  'book-add': <path d="M11.5 7v6.5M8.25 10.25h6.5" />,
  'chapter-add': <path d="M12 6.6v12.4M16.5 9v4.4M14.3 11.2h4.4" />,
  eye: <circle cx="12" cy="12" r="3.4" />,
  remote: (
    <>
      <path d="M12 6.4v4.4" />
      <circle cx="12" cy="17" r="1.5" fill="#000" stroke="none" />
    </>
  ),
  info: <path d="M12 11v5.4M12 7.8v.2" />,
  'no-entry': <path d="M7.5 12h9" strokeWidth="3" />,
  present: <path d="M12 13V7M9.2 9.6 12 6.8l2.8 2.8" />,
  calendar: <path d="M3.4 10h17.2" />,
  gear: <circle cx="12" cy="12" r="2.6" fill="#000" stroke="none" />,
  image: (
    <>
      <circle cx="8.6" cy="9.4" r="1.6" fill="#000" stroke="none" />
      <path d="m4 17.6 5-5 3.4 3.4 2.6-2.6 4.6 4.6" />
    </>
  ),
  palette: (
    <g fill="#000" stroke="none">
      <circle cx="7.6" cy="11.4" r="1.45" />
      <circle cx="10.4" cy="7.4" r="1.45" />
      <circle cx="15.2" cy="7.6" r="1.45" />
    </g>
  )
}

const PATHS: Record<IconName, JSX.Element> = {
  // A lancet-arch church door — echoes the TCC emblem rather than a generic house.
  home: (
    <>
      <path d="M3 10.6 12 3l9 7.6" />
      <path d="M5 10v10.5h14V10" />
      <path d="M9.2 20.5v-6a2.8 2.8 0 0 1 5.6 0v6" />
    </>
  ),
  watch: (
    <>
      <rect x="2.5" y="4.5" width="19" height="13" rx="2.6" />
      <path d="M10.2 8.6l4.6 2.4-4.6 2.4z" />
      <path d="M8 21h8" />
    </>
  ),
  bible: (
    <>
      <path d="M4 4.6A1.6 1.6 0 0 1 5.6 3H19v15.6H5.6A1.6 1.6 0 0 0 4 20.2z" />
      <path d="M19 18.6v2.6H5.6" />
      <path d="M11.6 6.6v6.4M9.2 9h4.8" />
    </>
  ),
  songs: (
    <>
      <path d="M9 18V5.8l10-2v12" />
      <circle cx="6.6" cy="18" r="2.6" />
      <circle cx="16.6" cy="15.8" r="2.6" />
    </>
  ),
  more: (
    <>
      <path d="M4 7h16M4 12h16M4 17h10" />
    </>
  ),
  chevron: <path d="M9 5.5 15.5 12 9 18.5" />,
  back: <path d="M15 5.5 8.5 12 15 18.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20.5 20.5 16.2 16.2" />
    </>
  ),
  give: <path d="M12 20.4S3.8 14.2 3.8 9.1A4.6 4.6 0 0 1 12 6.3a4.6 4.6 0 0 1 8.2 2.8c0 5.1-8.2 11.3-8.2 11.3z" />,
  pin: (
    <>
      <path d="M12 21.2s7-6.4 7-11.2a7 7 0 1 0-14 0c0 4.8 7 11.2 7 11.2z" />
      <circle cx="12" cy="10" r="2.6" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.4" y="5" width="17.2" height="16" rx="2.6" />
      <path d="M3.4 10h17.2M8.4 3v4M15.6 3v4" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.2 9.6h17.6M3.2 14.4h17.6" />
      <path d="M12 3c2.4 2.6 3.6 5.6 3.6 9s-1.2 6.4-3.6 9c-2.4-2.6-3.6-5.6-3.6-9S9.6 5.6 12 3z" />
    </>
  ),
  people: (
    <>
      <circle cx="9.2" cy="8.4" r="3.4" />
      <path d="M2.8 20c0-3.5 2.9-6 6.4-6s6.4 2.5 6.4 6" />
      <path d="M16.4 5.5a3.4 3.4 0 0 1 0 6.6M17.6 14.4c2.2.6 3.8 2.5 3.8 5" />
    </>
  ),
  text: (
    <>
      <path d="M3 19 8.2 6h1.4L15 19" />
      <path d="M5.4 14.6h7" />
      <path d="M16.4 19 19.6 11h.9L23 19" />
      <path d="M17.8 16.4h4" />
    </>
  ),
  external: (
    <>
      <path d="M14 4h6v6" />
      <path d="M19.4 4.6 11 13" />
      <path d="M18 14.4V19a1.6 1.6 0 0 1-1.6 1.6H5A1.6 1.6 0 0 1 3.4 19V7.6A1.6 1.6 0 0 1 5 6h4.6" />
    </>
  ),
  check: <path d="M4.8 12.5 9.8 17.5 19.2 6.8" />,
  eye: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  remote: (
    <>
      <rect x="6.4" y="2.4" width="11.2" height="19.2" rx="3" />
      <path d="M12 6.4v4.4" />
      <circle cx="12" cy="17" r="1.4" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  // Skip forward: on to the next section of the service.
  next: (
    <>
      <path d="M5.5 5.8 15 12l-9.5 6.2z" />
      <path d="M18.5 5.5v13" />
    </>
  ),
  // A screen with something going up onto it — Put on screen.
  present: (
    <>
      <rect x="2.5" y="3.5" width="19" height="12.5" rx="2" />
      <path d="M12 13V7M9.2 9.6 12 6.8l2.8 2.8" />
      <path d="M8.5 20.5h7M12 16v4.5" />
    </>
  ),
  // A closed book with a plus on its cover — another reference in this book.
  'book-add': (
    <>
      <path d="M4 4.6A1.6 1.6 0 0 1 5.6 3H19v15.6H5.6A1.6 1.6 0 0 0 4 20.2z" />
      <path d="M19 18.6v2.6H5.6" />
      <path d="M11.5 7v6.5M8.25 10.25h6.5" />
    </>
  ),
  // An open book's two pages, with a plus — another verse in this chapter.
  'chapter-add': (
    <>
      <path d="M12 6.2C10.3 4.9 7.6 4.4 3 4.6v13.2c4.6-.2 7.3.3 9 1.6 1.7-1.3 4.4-1.8 9-1.6V4.6c-4.6-.2-7.3.3-9 1.6z" />
      <path d="M12 6.2v13.2" />
      <path d="M16.5 9v4.4M14.3 11.2h4.4" />
    </>
  ),
  // A no-entry sign — take it off the live stream.
  'no-entry': (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M7.5 12h9" strokeWidth="3" />
    </>
  ),
  // The broadcast mark, struck through — off the live stream.
  'broadcast-off': (
    <>
      <circle cx="12" cy="12" r="2.1" />
      <path d="M8.3 15.7a5.2 5.2 0 0 1 0-7.4M15.7 8.3a5.2 5.2 0 0 1 0 7.4" />
      <path d="M5.3 18.7a9.5 9.5 0 0 1 0-13.4M18.7 5.3a9.5 9.5 0 0 1 0 13.4" />
      <path d="M3.5 3.5l17 17" />
    </>
  ),
  minus: <path d="M5 12h14" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.4M12 7.8v.2" />
    </>
  ),
  sparkle: <path d="M12 3l2.1 5.6L20 10.5l-5.9 1.9L12 18l-2.1-5.6L4 10.5l5.9-1.9z" />,
  // A collection box with a slot, a coin, and a hand reaching over to post it.
  // The hand is what says "giving"; the slot is what says this is the offering
  // box and not a drawer, so the hand is placed to the right of it rather than
  // across it.
  offering: (
    <>
      <path d="M2.9 14.2h18.2v5.6a1.8 1.8 0 0 1-1.8 1.8H4.7a1.8 1.8 0 0 1-1.8-1.8z" />
      <path d="M8.4 17.4h7.2" />
      <circle cx="7.2" cy="8.4" r="2.2" />
      <path d="M12.2 12.1V7.4a1.5 1.5 0 0 1 3 0v3.1M15.2 9.6a1.4 1.4 0 0 1 2.8 0v1.4M18 10.4a1.35 1.35 0 0 1 2.7 0v1.7c0 1.9-1.5 3.2-3.4 3.2h-1.9" />
    </>
  ),
  // The cup and the bread. The line across the bowl is the wine: without it the
  // glass reads as an empty goblet, or a trophy.
  communion: (
    <>
      <path d="M3.6 3.4h6.8v3.4a3.4 3.4 0 0 1-6.8 0z" />
      <path d="M3.9 5.6h6.2" />
      <path d="M7 10.2v7.4M4.5 18.2h5" />
      <path d="M12.6 18.2v-3a4.9 3.9 0 0 1 9.8 0v3z" />
      <path d="M15.4 13.6l1-1.5M18.6 13.4l1-1.5" />
    </>
  ),
  // Six teeth rather than the usual eight or twelve: at the ~17px this renders
  // at, finer teeth close up into a solid ring.
  gear: (
    <>
      <path d="M13.95 3.1h-3.9l-.42 2.05a6.9 6.9 0 0 0-1.62.94L6.05 5.4 4.1 8.78l1.55 1.4a7 7 0 0 0 0 1.87l-1.55 1.4 1.95 3.38 1.96-.69c.5.4 1.04.71 1.62.94l.42 2.05h3.9l.42-2.05a6.9 6.9 0 0 0 1.62-.94l1.96.69 1.95-3.38-1.55-1.4a7 7 0 0 0 0-1.87l1.55-1.4-1.95-3.38-1.96.69a6.9 6.9 0 0 0-1.62-.94z" />
      <circle cx="12" cy="12" r="2.9" />
    </>
  ),
  // Signal radiating from a point. Two arcs a side rather than three: the outer
  // pair carries the "going out" and a third only thickens the silhouette.
  // A bell, for notifications: the body as one stroke over a straight lip, and
  // the clapper as a small arc under it. Same 24x24 box and stroke weight as
  // the rest, so it sits level beside them in a list row.
  bell: (
    <>
      <path d="M18 15.5V11a6 6 0 1 0-12 0v4.5L4.5 18h15L18 15.5Z" />
      <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  broadcast: (
    <>
      <circle cx="12" cy="12" r="2.1" />
      <path d="M8.3 15.7a5.2 5.2 0 0 1 0-7.4M15.7 8.3a5.2 5.2 0 0 1 0 7.4" />
      <path d="M5.4 18.6a9.3 9.3 0 0 1 0-13.2M18.6 5.4a9.3 9.3 0 0 1 0 13.2" />
    </>
  ),
  grip: <path d="M6 9.5h12M6 14.5h12" />,
  // Two sheets, one behind the other — "another one of these", which a plus
  // does not say: a plus is what adds something new.
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.2" />
      <path d="M15.5 5.4A2.2 2.2 0 0 0 13.4 4H6.2A2.2 2.2 0 0 0 4 6.2v7.2a2.2 2.2 0 0 0 1.4 2.1" />
    </>
  ),
  list: <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />,
  power: (
    <>
      <path d="M12 3.5v8" />
      <path d="M7.1 6.6a7.5 7.5 0 1 0 9.8 0" />
    </>
  ),
  // An artist's palette: the theme picker.
  palette: (
    <>
      <path d="M12 3a9 9 0 0 0 0 18c1.4 0 2.2-1 2.2-2.1 0-.6-.3-1.1-.6-1.5-.3-.4-.6-.9-.6-1.5 0-1.1.9-1.9 2-1.9h2.2A3.8 3.8 0 0 0 21 10.2C21 6.2 17 3 12 3z" />
      <circle cx="7.6" cy="11.4" r="1" />
      <circle cx="10.4" cy="7.4" r="1" />
      <circle cx="15.2" cy="7.6" r="1" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  moon: <path d="M20.3 14.6A8.4 8.4 0 1 1 9.4 3.7a6.8 6.8 0 0 0 10.9 10.9z" />,
  // A framed picture: a slide's background.
  image: (
    <>
      <rect x="3" y="4.5" width="18" height="15" rx="2.4" />
      <circle cx="8.6" cy="9.4" r="1.6" />
      <path d="m3.4 17.6 5.6-5.6 3.4 3.4 2.6-2.6 5.6 5.6" />
    </>
  )
}
