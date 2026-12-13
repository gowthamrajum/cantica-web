import { useState } from 'react'
import { Icon } from './Icons'
import { makeOutline, pointsOf, sectionsOf, type Outline } from '../../lib/outline'

/**
 * The sermon outline, as typed: a title, and the preacher's points one per line
 * — on one slide, or split across a few.
 *
 * A long outline on one slide shrinks until nobody can read it, so the points
 * are written slide by slide: one box per slide, and "Add a slide" for the next
 * section of the sermon. Each becomes its own slide inside the sermon, straight
 * after the card, all carrying the header (the title) above the points. A verse quoted during the sermon comes
 * back to whichever of them was up, and the phone offers "Back to outline".
 *
 * The text is held here, raw, and only the parsed outline goes up: parsing on
 * every keystroke would drop the blank line Enter has just made, and the next
 * point could never be started. So the parent remounts this (by key) when the
 * outline is replaced from outside, rather than pushing a new value in.
 */
export function SermonOutlineFields({
  initial,
  onChange
}: {
  initial: Outline | null
  onChange: (next: Outline | null) => void
}): JSX.Element {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [bodies, setBodies] = useState<string[]>(() =>
    initial ? sectionsOf(initial).map((s) => s.join('\n')) : ['']
  )

  const emit = (t: string, b: string[]): void => onChange(makeOutline(t, b.map(pointsOf)))

  const setBody = (i: number, text: string): void => {
    const next = bodies.map((b, j) => (j === i ? text : b))
    setBodies(next)
    emit(title, next)
  }
  const addSlide = (): void => setBodies((b) => [...b, ''])
  const removeSlide = (i: number): void => {
    const next = bodies.filter((_, j) => j !== i)
    setBodies(next)
    emit(title, next)
  }

  const many = bodies.length > 1

  return (
    <div className="mt-1 space-y-2 px-[var(--gutter)]">
      {/* The header sits above the points on every outline slide. */}
      <label className="block">
        <span className="list-label !p-0">Sermon Outline Header (optional)</span>
        <input
          className="search-field mt-1 w-full"
          type="text"
          placeholder="The Good Shepherd"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            emit(e.target.value, bodies)
          }}
        />
      </label>
      {bodies.map((body, i) => (
        <div key={i}>
          {many && (
            <div className="mb-1 mt-3 flex items-center justify-between">
              <span className="list-label !p-0">Slide {i + 1}</span>
              <button
                type="button"
                className="icon-btn"
                onClick={() => removeSlide(i)}
                aria-label={`Remove slide ${i + 1}`}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          )}
          <textarea
            className="search-field min-h-[10.5rem] w-full"
            rows={6}
            placeholder={
              i === 0
                ? 'Points, one per line\n1. He knows His sheep\n2. He leads His sheep\n3. He lays down His life'
                : 'The next section’s points, one per line'
            }
            value={body}
            onChange={(e) => setBody(i, e.target.value)}
          />
        </div>
      ))}
      <button type="button" className="btn-app btn-app-quiet btn-block text-[15px]" onClick={addSlide}>
        <Icon name="plus" size={17} strokeWidth={2.4} /> Add a slide
      </button>
      <p className="text-[13px] leading-relaxed text-ink-muted">
        A long outline reads better split up — put each section of the sermon on its own slide. They go into the
        Sermon in this order, straight after its card. After a verse, the screen comes back to whichever was up, and
        the operator’s phone says <b>Back to outline</b>.
      </p>
    </div>
  )
}
