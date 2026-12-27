import { HOME_FAQ } from '../lib/homeFaq';

const STEPS = [
  'RangeDeck starts with 15 charts in four categories (Opens, Responses, Blinds and 3Bet). They cover spots like opening from UTG or playing the big blind against the button. Open one or add your own. You can rename, move or delete any of them.',
  'Make a label for each action, like raise, call or 3-bet. A chart takes up to six, each with its own color.',
  'Pick a label and drag across the hands. Start on a hand that already has that label and you clear it instead.',
  "Watch the percentage as you paint. It's how much of the 1,326 possible starting hand combos you've painted. Undo and redo cover painting and clearing hands.",
];

/** Server-rendered on purpose: this is the text search engines read. */
export default function HomeContent() {
  return (
    <>
      <section aria-labelledby="how-title" className="page-row wrap">
        <h2 id="how-title">How to build a range</h2>
        <div>
          <p>
            RangeDeck is a range builder for Texas Hold&apos;em that runs in your browser. Every chart is a 13x13
            grid with all 169 starting hands.
          </p>
          <ol role="list" className="mt-6 grid gap-5">
            {STEPS.map(step => (
              <li
                key={step}
                className="relative pl-8 [counter-increment:step] before:absolute before:left-0 before:text-quiet before:content-[counter(step)]"
              >
                {step}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="questions-title" className="page-row wrap">
        <h2 id="questions-title">Questions</h2>
        <div className="-mt-1.5">
          {HOME_FAQ.map(({ question, answer }) => (
            <details key={question}>
              <summary className="min-h-10 cursor-pointer list-none rounded-lg py-1.5 hover:text-quiet [&::-webkit-details-marker]:hidden">
                {question}
              </summary>
              <p className="pb-4.5 text-quiet">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
