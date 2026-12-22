import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Flower2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/garden', label: 'My Garden' },
  { to: '/select', label: 'Flowers' },
  { to: '/focus', label: 'Focus Timer' },
  { to: '/collection', label: 'Collection' },
  { to: '/stats', label: 'Statistics' },
];

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#49634D]/12 bg-[#FFF9F0]/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
        <Link
          to="/"
          className="font-display flex items-center gap-2 text-xl font-semibold tracking-tight text-[#49634D] whitespace-nowrap shrink-0"
        >
          <Flower2 className="h-5 w-5 text-[#C97A95]" aria-hidden="true" />
          BloomTime
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#58695B]">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 transition-colors hover:text-[#49634D] ${
                  isActive ? 'text-[#49634D] underline underline-offset-8 decoration-[#A8BFA0] decoration-2' : ''
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {isAuthenticated ? (
            <>
              <span className="hidden sm:inline text-sm text-[#49634D] whitespace-nowrap">
                {user.displayName}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-full border border-[#49634D]/25 px-4 py-2 text-sm font-medium text-[#49634D] whitespace-nowrap shrink-0 hover:bg-white"
              >
                Sign Out
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="rounded-full bg-[#49634D] px-5 py-2 text-sm font-medium text-[#FFF9F0] whitespace-nowrap shrink-0 transition-colors hover:bg-[#3B513E]"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
