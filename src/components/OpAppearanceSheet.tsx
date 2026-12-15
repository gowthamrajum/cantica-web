import { Icon, IconStyleProvider, type IconName } from './app/Icons'
import { ICON_STYLES, OP_THEMES, type Appearance, type OpSurface, type OpTheme, resolveTheme } from '../lib/opAppearance'

/** The glyphs an operator actually meets, so the sample is the real thing. */
const SAMPLE: IconName[] = ['bible', 'songs', 'present', 'remote', 'eye']

/**
 * Theme and icon style, for this phone. Slides in over the screen like the
 * order of service, and changes take effect behind it as they are tapped: the
 * screen IS the preview, so there is no Save.
 */
export function OpAppearanceSheet({
  look,
  surface,
  onClose
}: {
  look: Appearance
  surface: OpSurface
  onClose: () => void
}): JSX.Element {
  const auto = resolveTheme('auto', surface)
  const system = resolveTheme('system', surface)
  return (
    <div className="op2-drawer-wrap" role="dialog" aria-label="Appearance">
      <button className="op2-drawer-scrim" aria-label="Close" onClick={onClose} />
      <div className="op2-drawer op2-look">
        <div className="op2-drawer-head">
          <div className="op2-drawer-titles">
            <span className="op2-drawer-title-main">Appearance</span>
            <span className="op2-drawer-sub">Kept on this phone</span>
          </div>
          <button className="op2-iconbtn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} active />
          </button>
        </div>

        <div className="op2-look-body">
          <p className="op2-look-h">Theme</p>
          <div className="op2-look-modes" role="radiogroup" aria-label="Theme">
            <ModeOption
              on={look.themeChoice === 'auto'}
              icon="sparkle"
              name="Automatic"
              hint="Service dark, sermon light"
              current={auto}
              onPick={() => look.setTheme('auto')}
            />
            <ModeOption
              on={look.themeChoice === 'system'}
              icon={system.tone === 'dark' ? 'moon' : 'sun'}
              name="Match phone"
              hint="Follows light and dark mode"
              current={system}
              onPick={() => look.setTheme('system')}
            />
          </div>

          {(['dark', 'light'] as const).map((tone) => (
            <div key={tone} className="op2-look-group">
              <p className="op2-look-sub">
                <Icon name={tone === 'dark' ? 'moon' : 'sun'} size={14} />
                {tone === 'dark' ? 'Dark' : 'Light'}
              </p>
              <div className="op2-look-themes" role="radiogroup" aria-label={`${tone} themes`}>
                {OP_THEMES.filter((t) => t.tone === tone).map((t) => (
                  <ThemeTile
                    key={t.id}
                    theme={t}
                    on={look.themeChoice === t.id}
                    onPick={() => look.setTheme(t.id)}
                  />
                ))}
              </div>
            </div>
          ))}

          <p className="op2-look-h">Icons</p>
          <div className="op2-look-icons" role="radiogroup" aria-label="Icon style">
            <IconOption
              on={look.iconChoice === 'theme'}
              name="Match theme"
              hint={`${ICON_STYLES.find((s) => s.id === look.theme.icons)?.name ?? ''} for ${look.theme.name}`}
              style={look.theme.icons}
              onPick={() => look.setIcons('theme')}
            />
            {ICON_STYLES.map((s) => (
              <IconOption
                key={s.id}
                on={look.iconChoice === s.id}
                name={s.name}
                hint={s.blurb}
                style={s.id}
                onPick={() => look.setIcons(s.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function ModeOption({
  on,
  icon,
  name,
  hint,
  current,
  onPick
}: {
  on: boolean
  icon: IconName
  name: string
  hint: string
  current: OpTheme
  onPick: () => void
}): JSX.Element {
  return (
    <button type="button" role="radio" aria-checked={on} className={`op2-look-mode${on ? ' is-on' : ''}`} onClick={onPick}>
      <span className="op2-look-mode-icon" aria-hidden="true">
        <Icon name={icon} size={18} />
      </span>
      <span className="op2-look-text">
        <span className="op2-look-name">{name}</span>
        <span className="op2-look-hint">{on ? `Now ${current.name}` : hint}</span>
      </span>
      {on && <Check />}
    </button>
  )
}

/** A miniature of the screen in that theme: header, the two cards, the Next button. */
function ThemeTile({ theme, on, onPick }: { theme: OpTheme; on: boolean; onPick: () => void }): JSX.Element {
  const c = theme.swatch
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      aria-label={`${theme.name}: ${theme.blurb}`}
      className={`op2-look-theme${on ? ' is-on' : ''}`}
      onClick={onPick}
    >
      <span className="op2-look-mini" style={{ background: c.bg, borderColor: c.border }} aria-hidden="true">
        <span className="op2-look-mini-head">
          <i style={{ background: '#ef4444' }} />
          <b style={{ background: c.text, opacity: 0.75 }} />
          <em style={{ background: c.surface, borderColor: c.border }} />
        </span>
        <span className="op2-look-mini-deck">
          <span className="op2-look-mini-card" style={{ borderColor: c.border }}>
            <b />
            <b />
          </span>
          <span className="op2-look-mini-side">
            <span className="op2-look-mini-card is-next" style={{ borderColor: c.border }} />
            <span className="op2-look-mini-go" style={{ background: c.accent }} />
          </span>
        </span>
      </span>
      <span className="op2-look-theme-foot">
        <span className="op2-look-name">{theme.name}</span>
        {on && <Check />}
      </span>
      <span className="op2-look-hint">{theme.blurb}</span>
    </button>
  )
}

function IconOption({
  on,
  name,
  hint,
  style,
  onPick
}: {
  on: boolean
  name: string
  hint: string
  style: Parameters<typeof IconStyleProvider>[0]['value']
  onPick: () => void
}): JSX.Element {
  return (
    <button type="button" role="radio" aria-checked={on} className={`op2-look-iconrow${on ? ' is-on' : ''}`} onClick={onPick}>
      <span className="op2-look-text">
        <span className="op2-look-name">{name}</span>
        <span className="op2-look-hint">{hint}</span>
      </span>
      <IconStyleProvider value={style}>
        <span className="op2-look-sample" aria-hidden="true">
          {SAMPLE.map((n) => (
            <Icon key={n} name={n} size={20} />
          ))}
        </span>
      </IconStyleProvider>
      <span className="op2-look-radio" aria-hidden="true" />
    </button>
  )
}

function Check(): JSX.Element {
  return (
    <span className="op2-look-check" aria-hidden="true">
      <Icon name="check" size={12} active iconStyle="bold" />
    </span>
  )
}
