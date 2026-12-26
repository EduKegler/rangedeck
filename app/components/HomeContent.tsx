import { HOME_FAQ } from '../lib/homeFaq';

const STEPS = [
  "Click a chart to open it in the editor, or use Add Range to start a new one in any category.",
  "Create labels for your actions, such as raise, call or 3-bet. Each range can have up to 6 labels, each with its own color.",
  "Pick a label and click a hand to paint it. Drag with the mouse to paint several hands, or click a painted hand again with the same label to clear it.",
  "Watch the combo count change as you paint, and use undo or redo to fix mistakes. Each card on this page shows what percentage of the 1,326 possible starting hand combos is in the range.",
];

export default function HomeContent() {
  return (
    <section aria-labelledby="home-title" className="border-t border-white/5 bg-[#0c1220] px-6 py-12 md:py-16">
      <div className="max-w-3xl mx-auto flex flex-col gap-10 text-base leading-relaxed text-slate-300">
        <div className="flex flex-col gap-4">
          <h1 id="home-title" className="text-2xl md:text-3xl font-bold text-white tracking-tight">
            Free poker range builder
          </h1>
          <p>
            RangeDeck is a range builder for Texas Hold&apos;em that runs in your browser. You paint hands on a
            13x13 grid with all 169 starting hands and keep your ranges grouped by position or situation.
          </p>
          <p>
            It starts with 15 empty charts in four categories: Opens, Responses, Blinds and 3Bet. They cover
            spots like UTG, the button and big blind vs button. You can rename them, delete them, drag them into
            a new order or add your own.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <h2 className="text-xl font-bold text-white tracking-tight">How to build a range</h2>
          <ol className="list-decimal pl-5 flex flex-col gap-2 marker:text-slate-400">
            {STEPS.map(step => (
              <li key={step} className="pl-1">{step}</li>
            ))}
          </ol>
        </div>

        <div className="flex flex-col gap-6">
          <h2 className="text-xl font-bold text-white tracking-tight">Questions</h2>
          {HOME_FAQ.map(({ question, answer }) => (
            <div key={question} className="flex flex-col gap-1">
              <h3 className="font-semibold text-white">{question}</h3>
              <p>{answer}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
