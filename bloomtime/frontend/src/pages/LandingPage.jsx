import { Link } from 'react-router-dom';
import heroGarden from '../assets/images/hero-garden.jpg';
import cozyDesk from '../assets/images/cozy-desk.jpg';

const STEPS = [
  { num: '01', title: 'Choose a seed', body: 'Pick from Rose, Sunflower, Tulip, Daisy, or Lavender before you begin.' },
  { num: '02', title: 'Set your focus window', body: 'Select 5, 15, or 25 minutes. Timestamp math keeps your progress exact even across refreshes.' },
  { num: '03', title: 'Watch it bloom', body: 'Your flower moves through five botanical stages and joins your personal garden when finished.' },
];

export function LandingPage() {
  return (
    <div>
      <section className="relative overflow-hidden border-b border-[#49634D]/10">
        <img
          src={heroGarden}
          alt="Sunlit cottagecore flower garden illustration"
          className="h-[520px] w-full object-cover object-right"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#FFF9F0] via-[#FFF9F0]/90 to-transparent" />
        <div className="absolute inset-0 mx-auto flex max-w-6xl items-center px-6">
          <div className="max-w-xl">
            <p className="text-sm font-medium text-[#49634D]">Your little garden of focus</p>
            <h1 className="font-display mt-3 text-4xl font-semibold leading-tight text-[#263328] sm:text-5xl text-balance">
              Grow Your Focus, One Flower at a Time.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#58695B]">
              Turn quiet study and work sessions into a thriving botanical world. Pick a flower,
              focus deeply, and watch each bloom take root in your garden.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                to="/focus"
                className="rounded-full bg-[#49634D] px-7 py-3 text-sm font-medium text-[#FFF9F0] transition-colors hover:bg-[#3B513E]"
              >
                Start Growing
              </Link>
              <Link
                to="/garden"
                className="rounded-full border border-[#49634D]/25 bg-[#FFF9F0]/80 px-6 py-3 text-sm font-medium text-[#49634D] transition-colors hover:bg-white"
              >
                Visit My Garden
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#263328]">How BloomTime works</h2>
          <p className="mt-3 text-[#58695B]">
            Inspired by the Pomodoro rhythm, designed to feel serene rather than urgent.
          </p>
          <div className="mt-8 space-y-6">
            {STEPS.map((step) => (
              <div key={step.num} className="flex gap-4 border-t border-[#49634D]/12 pt-5">
                <span className="font-mono-num text-sm font-medium text-[#49634D]">{step.num}</span>
                <div>
                  <h3 className="font-display text-lg font-medium text-[#263328]">{step.title}</h3>
                  <p className="mt-1 text-sm text-[#58695B]">{step.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <img
          src={cozyDesk}
          alt="Cozy wooden desk beside an open window overlooking a sunlit garden"
          className="h-full max-h-[420px] w-full rounded-3xl object-cover border border-[#49634D]/10"
        />
      </section>
    </div>
  );
}
