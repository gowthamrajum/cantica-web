import type { ReactNode } from 'react'
import { ConfidenceCard } from './ConfidenceCard'
import type { LiveState } from '../lib/relay'

/**
 * What is on the screen, and what is coming — the pair, stacked.
 *
 * Shared by the operator remote and the audience channel so the two cannot
 * drift: the sizing rules, the label placement and the way a card gives up its
 * caption before it gives up words are decided once, here and in ConfidenceCard,
 * rather than twice in two routes that look the same until one is edited.
 *
 * The next card is rendered from a copy of the live state with the blank/logo
 * flags cleared, so it previews the actual upcoming content rather than
 * inheriting a blackout that applies only to what is on screen now.
 */
/** The label chip's height plus its 8px inset — kept clear above the words. */
export const LABEL_SPACE = 30

export function ConfidenceDeck({
  state,
  /**
   * What to say when there is no next slide.
   *
   * The operator can be told "End of service" because for them an absent next
   * means exactly that. For the audience it does not: the desktop can hold an
   * item back from the users channel, so `next` is also null for a slide that
   * exists but is not theirs to see. Saying the service had ended would be a
   * plain lie, so that caller passes something that claims nothing.
   */
  emptyNext = 'End of service',
  /** Under the Next card, in its column — the operator's Back / Next. The
   *  Next card only has to be recognised, so the room comes out of it and
   *  never out of the slide being read. */
  nextFooter,
  /** The Current card is on air: it gets the live ring. */
  onAir = false
}: {
  state: LiveState | null
  emptyNext?: string
  nextFooter?: ReactNode
  onAir?: boolean
}): JSX.Element {
  const next = state?.next
    ? { ...state, slide: state.next, next: null, blackout: false, clearText: false, showLogo: false }
    : null

  // Own wrapper, because the two cards turn side by side on a wide screen and
  // the operator's sermon nav and take-off-stream button — siblings in
  // .op2-body — must not turn with them.
  return (
    <div className="op2-deck">
      <section className="op2-section op2-section-current">
        <div className="op2-label">{onAir && <i className="op2-label-dot" aria-hidden="true" />}Current</div>
        <div className={`op2-card${onAir ? ' is-air' : ''}`}>
          <ConfidenceCard state={state} reserveTop={LABEL_SPACE} />
        </div>
      </section>
      <section className="op2-section op2-section-next">
        <div className="op2-label">Next</div>
        <div className="op2-card">
          {next ? <ConfidenceCard state={next} reserveTop={LABEL_SPACE} /> : <div className="op2-end">{emptyNext}</div>}
        </div>
        {nextFooter}
      </section>
    </div>
  )
}
