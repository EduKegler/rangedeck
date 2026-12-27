'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { trackRangeCreated } from '@/lib/analytics';
import { prefersReducedMotion } from '../lib/reducedMotion';
import { isUntouched } from '../lib/untouched';
import { useFirstChartStore } from '../stores/firstChartStore';
import { useRangesStore } from '../stores/rangesStore';
import { STARTER_DECK } from '../types/range';
import { PALETTE } from '../utils/colors';
import { ALL_COMBOS, applyStroke, calculateTotalCombos, getHandAtPosition, startStroke } from '../utils/pokerHands';
import type { Stroke } from '../utils/pokerHands';
import PokerGrid from './PokerGrid';
import { Button } from './ui/Button';

const CHART_NAME = 'My first chart';
const LABEL = { name: 'Raise', color: PALETTE[0].value };
// On this screen a hand is either painted or not. The label gets its real name when the chart is kept.
const PAINT = { id: 'paint', name: 'painted', color: LABEL.color };
const LABELS = [PAINT];

const HEART_TOP = 3;
const HEART_LEFT = 3;
/** The hands of a pixel heart, in the order they show up: one row to the right, the next one back. */
const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].flatMap((pixels, row) => {
  const hands = [...pixels].flatMap((pixel, col) =>
    pixel === '#' ? [getHandAtPosition(HEART_TOP + row, HEART_LEFT + col)] : []
  );
  return row % 2 ? hands.reverse() : hands;
});
const HEART_STARTS_MS = 900;
const HEART_STEP_MS = 90;

/** The script in the page does the same before the first paint. This one follows the moves inside the app. */
function markReturning() {
  const isReturning = !isUntouched(useRangesStore.getState(), STARTER_DECK);
  document.documentElement.toggleAttribute('data-returning', isReturning);
  return isReturning;
}

/** A grid to paint right away. Someone with charts of their own sees only the name and the headline. */
export default function FirstScreen() {
  const router = useRouter();
  const hasHydrated = useRangesStore((state) => state._hasHydrated);
  const createPaintedRange = useRangesStore((state) => state.createPaintedRange);
  const { steps, add, undo, reset } = useFirstChartStore();
  const [heartSize, setHeartSize] = useState(0);
  const [stroke, setStroke] = useState<Stroke | null>(null);
  const strokeRef = useRef<Stroke | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [isKeeping, setIsKeeping] = useState(false);
  const isKeptRef = useRef(false);

  const hasOwnPaint = steps.length > 0;
  const isHeart = !hasOwnPaint && !stroke;

  useLayoutEffect(() => {
    if (!hasHydrated) return;
    markReturning();
    // Safari can bring the page back as it was, from before the person painted a chart somewhere else.
    const handleShow = async (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      await useRangesStore.persist.rehydrate();
      markReturning();
    };
    window.addEventListener('pageshow', handleShow);
    return () => window.removeEventListener('pageshow', handleShow);
  }, [hasHydrated]);

  useEffect(() => {
    if (!hasHydrated || hasOwnPaint || document.documentElement.hasAttribute('data-returning')) return;
    let timer = 0;
    const drawNext = (size: number) => {
      setHeartSize(size);
      if (size < HEART.length) timer = window.setTimeout(drawNext, HEART_STEP_MS, size + 1);
    };
    timer = window.setTimeout(drawNext, prefersReducedMotion() ? 0 : HEART_STARTS_MS, prefersReducedMotion() ? HEART.length : 1);
    return () => clearTimeout(timer);
  }, [hasHydrated, hasOwnPaint]);

  // Not right after keeping it, or the grid would go blank before the editor opens.
  useEffect(() => () => {
    if (isKeptRef.current) reset();
  }, [reset]);

  const paintedHands = steps.at(-1) ?? {};
  const heartHands = Object.fromEntries(HEART.slice(0, heartSize).map(hand => [hand, PAINT.id]));
  const hands = stroke ? applyStroke(paintedHands, stroke) : hasOwnPaint ? paintedHands : heartHands;
  const combos = calculateTotalCombos(hands);
  const frequency = ((combos / ALL_COMBOS) * 100).toFixed(1);
  const isBlank = combos === 0;

  const handlePaint = (path: string[]) => {
    const current = strokeRef.current;
    const next = current
      ? { ...current, path: [...current.path, ...path] }
      : startStroke(useFirstChartStore.getState().steps.at(-1) ?? {}, PAINT.id, path);
    strokeRef.current = next;
    setStroke(next);
  };

  const handlePaintEnd = (isCancelled = false) => {
    const finished = strokeRef.current;
    if (!finished) return;
    strokeRef.current = null;
    setStroke(null);
    // The first touch of a pinch isn't paint.
    if (isCancelled && finished.path.length === 1) return;
    add(applyStroke(useFirstChartStore.getState().steps.at(-1) ?? {}, finished));
  };

  const handleKeep = () => {
    if (isKeptRef.current) return;
    isKeptRef.current = true;
    setIsKeeping(true);
    const { id, categoryName } = createPaintedRange(CHART_NAME, LABEL, Object.keys(hands));
    trackRangeCreated({ range_name: CHART_NAME, category: categoryName, method: 'from_scratch' });
    router.push(`/edit/${id}`);
  };

  return (
    <div className="first">
      <div className="stage">
        <div className="first-head stage-head">
          <h1>Free poker range builder</h1>
          <p className="first-only mt-1.5 text-quiet max-sm:text-balance">
            Drag across the hands you play and keep a chart for every seat, no account needed.
          </p>
        </div>

        <p className="stage-count">
          <span className="text-heading font-medium leading-[1.3]">{frequency}%</span>
          <span className="combos text-small text-quiet">{combos.toLocaleString('en-US')} of 1,326 combos</span>
          <span aria-hidden="true" className="at min-h-[21px] truncate text-small">
            {/* The space keeps the line's height, or the grid moves when a hand shows up here. */}
            {!isHeart && pointed ? `${pointed}, ${hands[pointed] ? 'painted' : 'not painted'}` : '\u00a0'}
          </span>
        </p>

        <div className={isHeart ? 'stage-board drawing-heart' : 'stage-board'}>
          <PokerGrid
            isPageScrollable
            name="New chart"
            labels={LABELS}
            hands={hands}
            activeLabelId={PAINT.id}
            onPaint={handlePaint}
            onPaintEnd={handlePaintEnd}
            onPoint={setPointed}
          />
        </div>

        <div className="stage-side">
          {isHeart ? (
            <p className="first-note text-small text-quiet">
              {heartSize === HEART.length && "This one is a heart. Please don't play it."}
            </p>
          ) : (
            <div className="first-actions">
              <Button variant="text" disabled={isBlank || isKeeping} onClick={handleKeep}>
                Keep this chart
              </Button>
              <Button variant="text" disabled={steps.length < 2 || isKeeping} onClick={undo}>
                Undo
              </Button>
              <Button variant="text" disabled={isBlank || isKeeping} onClick={() => add({})}>
                Clear
              </Button>
            </div>
          )}
        </div>
      </div>
      <p role="status" className="sr-only">
        {hasOwnPaint && `${combos.toLocaleString('en-US')} of 1,326 combos, ${frequency} percent`}
      </p>
    </div>
  );
}
