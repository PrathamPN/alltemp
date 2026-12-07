import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { DAKSHINA_KANNADA_TALUKS } from '../types/directory';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/explore', label: 'Explore Temples', end: false },
  { to: '/map', label: 'Map', end: false },
  { to: '/calendar', label: 'Events Calendar', end: false },
  { to: '/about', label: 'About', end: false },
];

export function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const isFullMap = location.pathname === '/map';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1E1815]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E2D9CB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 text-[#1E1815] hover:text-[#7C1D26] transition-colors whitespace-nowrap shrink-0"
          >
            <svg
              className="w-6 h-6 text-[#7C1D26] shrink-0"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M14 3L4.5 10.5H23.5L14 3Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M7.5 10.5V21.5M14 10.5V21.5M20.5 10.5V21.5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path d="M4 21.5H24M6 25H22" stroke="#9A6B2F" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="font-serif text-xl sm:text-2xl font-semibold tracking-tight whitespace-nowrap">
              Tulunadu Devasthana
            </span>
          </Link>

          {/* Zone 2: 5 Single-Line Navigation Links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C514A]"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    isActive
                      ? 'text-[#7C1D26] border-[#7C1D26]'
                      : 'border-transparent hover:text-[#1E1815] hover:border-[#9A6B2F]/50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/contribute"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] hover:bg-[#5F141C] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Contribute
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#1E1815] hover:bg-[#F2ECE2] transition-colors"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#E2D9CB] bg-[#FAF7F2] px-4 py-4 space-y-2">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-md text-sm font-medium ${
                    isActive
                      ? 'bg-[#F2ECE2] text-[#7C1D26]'
                      : 'text-[#1E1815] hover:bg-[#F2ECE2]/60'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 border-t border-[#E2D9CB] flex flex-wrap items-center gap-2">
              <Link
                to="/contribute"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center px-4 py-2.5 text-sm font-medium text-[#FAF7F2] bg-[#7C1D26] rounded-md"
              >
                Contribute
              </Link>
              <Link
                to="/representative"
                onClick={() => setMobileOpen(false)}
                className="px-3.5 py-2.5 text-sm font-medium text-[#1E1815] border border-[#E2D9CB] rounded-md"
              >
                Temple Rep Portal
              </Link>
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="px-3.5 py-2.5 text-sm font-medium text-[#5C514A] border border-[#E2D9CB] rounded-md"
              >
                Admin
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {!isFullMap && (
        <footer className="border-t border-[#E2D9CB] bg-[#F2ECE2]/70 mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
              <div className="md:col-span-5">
                <h2 className="font-serif text-2xl font-semibold text-[#1E1815]">
                  Tulunadu Devasthana &amp; Daivasthana Directory
                </h2>
                <p className="mt-3 text-sm text-[#5C514A] leading-relaxed max-w-md">
                  An open digital heritage atlas documenting verified temples, Daivasthanas,
                  Nagabanas, Jain Basadis, and seasonal religious calendars across Mangalore and
                  Dakshina Kannada.
                </p>
                <p className="mt-4 text-xs text-[#5C514A]">
                  Verified entries cite sources and last-verified dates. OpenStreetMap imports and
                  community submissions remain marked clearly until reviewed by administrators.
                </p>
              </div>

              <div className="md:col-span-3">
                <h3 className="font-sans text-xs font-semibold tracking-wider text-[#5C514A] uppercase">
                  Directory
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-[#1E1815]">
                  <li>
                    <Link to="/explore" className="hover:text-[#7C1D26] transition-colors">
                      Explore Temples
                    </Link>
                  </li>
                  <li>
                    <Link to="/map" className="hover:text-[#7C1D26] transition-colors">
                      Interactive District Map
                    </Link>
                  </li>
                  <li>
                    <Link to="/calendar" className="hover:text-[#7C1D26] transition-colors">
                      Temple Events Calendar
                    </Link>
                  </li>
                  <li>
                    <Link to="/representative" className="hover:text-[#7C1D26] transition-colors">
                      Temple Representative Portal
                    </Link>
                  </li>
                  <li>
                    <Link to="/contribute" className="hover:text-[#7C1D26] transition-colors">
                      Submit a Site or Event
                    </Link>
                  </li>
                  <li>
                    <Link to="/about" className="hover:text-[#7C1D26] transition-colors">
                      About &amp; Verification Policy
                    </Link>
                  </li>
                  <li>
                    <Link to="/admin" className="hover:text-[#7C1D26] transition-colors">
                      Admin Dashboard
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="md:col-span-4">
                <h3 className="font-sans text-xs font-semibold tracking-wider text-[#5C514A] uppercase">
                  Dakshina Kannada Taluks
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-y-2 gap-x-4 text-sm text-[#1E1815]">
                  {DAKSHINA_KANNADA_TALUKS.map((taluk) => (
                    <Link
                      key={taluk}
                      to={`/explore?taluk=${encodeURIComponent(taluk)}`}
                      className="hover:text-[#7C1D26] transition-colors"
                    >
                      {taluk}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-[#E2D9CB] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5C514A]">
              <span>
                © {new Date().getFullYear()} Tulunadu Devasthana &amp; Daivasthana Directory · Dakshina Kannada, Karnataka
              </span>
              <span>Map data © OpenStreetMap contributors</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
