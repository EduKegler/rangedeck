/** The same heart that shows up on the first screen, one square per hand. */
const HEART = 'M1 1h2v1h1V1h2v1h1v1H6v1H5v1H4v1H3V5H2V4H1V3H0V2h1z';

export default function Footer() {
  return (
    <footer className="wrap flex justify-between pt-18 pb-10 text-small text-quiet max-sm:pt-10 max-sm:pb-7">
      <p>
        Made with{' '}
        <svg viewBox="0 0 7 6" role="img" aria-label="love" className="inline h-2.5 w-[11px] fill-dab align-[-.5px]">
          <path d={HEART} />
        </svg>{' '}
        for poker players
      </p>
      <p>&copy; {new Date().getFullYear()} RangeDeck</p>
    </footer>
  );
}
