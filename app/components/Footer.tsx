import { Heart } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-white/5 bg-[#0c1220] px-6 py-3">
      <div className="max-w-[1800px] mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-2 text-slate-400">
          <span>Made with</span>
          <Heart size={14} className="text-red-500" fill="currentColor" />
          <span>for poker players</span>
        </div>

        <div className="text-slate-500 text-xs">
          © {new Date().getFullYear()} RangeDeck
        </div>
      </div>
    </footer>
  );
}
