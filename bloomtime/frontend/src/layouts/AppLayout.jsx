import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { useGarden } from '../context/GardenContext';

export function AppLayout() {
  const { error, refresh } = useGarden();

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F0] text-[#263328]">
      <Navbar />
      {error && (
        <div className="border-b border-[#DC85A4]/30 bg-[#F4C6D7]/35 px-6 py-3 text-sm text-[#4A2535]">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <span>{error}</span>
            <button
              type="button"
              onClick={refresh}
              className="rounded-lg border border-[#4A2535]/25 px-3 py-1 text-xs font-medium hover:bg-white/60 whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        </div>
      )}
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
