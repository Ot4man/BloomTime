import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-[#49634D]/10 bg-[#FFF9F0] py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-sm text-[#58695B] sm:flex-row">
        <p className="font-display text-base text-[#49634D]">BloomTime</p>
        <p>Grow your focus, one flower at a time.</p>
        <div className="flex items-center gap-5">
          <Link to="/garden" className="hover:text-[#49634D]">Garden</Link>
          <Link to="/focus" className="hover:text-[#49634D]">Timer</Link>
          <Link to="/stats" className="hover:text-[#49634D]">Statistics</Link>
        </div>
      </div>
    </footer>
  );
}
