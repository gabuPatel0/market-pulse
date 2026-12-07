import { useEffect } from 'react';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import Home from './pages/Home.jsx';
import Products from './pages/Products.jsx';
import Pricing from './pages/Pricing.jsx';
import Contact from './pages/Contact.jsx';
import { LogoMark } from './components/Icons.jsx';
import { EvaluatorBar } from './components/EvaluatorBar.jsx';
import { captureCampaignFromSearch } from './tracker/tracker.js';

const ROUTE_TITLES = [
  { path: '/', title: 'NovaERP — Unified Operations, GST Finance & Supply Chain' },
  { path: '/products', title: 'Modules & Architecture — NovaERP' },
  { path: '/pricing', title: 'INR Licensing & SLA Matrix — NovaERP' },
  { path: '/contact', title: 'Request Walkthrough — NovaERP' },
];

function RouteListener() {
  const location = useLocation();
  useEffect(() => {
    captureCampaignFromSearch(location.search);
  }, [location.search]);

  useEffect(() => {
    const match = ROUTE_TITLES.find((item) => item.path === location.pathname);
    document.title = match ? match.title : 'NovaERP — Business Systems';
  }, [location.pathname]);

  return null;
}

const NAV_LINKS = [
  { to: '/', label: 'Overview', end: true },
  { to: '/products', label: 'Modules' },
  { to: '/pricing', label: 'INR Pricing' },
  { to: '/contact', label: 'Contact' },
];

function App() {
  return (
    <BrowserRouter>
      <RouteListener />
      <div className="min-h-screen bg-[#faf9f6] text-[#12181a] flex flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[#0f5c5c] focus:px-3.5 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
        >
          Skip to content
        </a>

        <header className="sticky top-0 z-20 border-b border-stone-200 bg-[#faf9f6]">
          <nav
            aria-label="Primary navigation"
            className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-6"
          >
            <Link
              to="/"
              className="flex items-center gap-2.5 font-display text-base font-semibold tracking-[-0.015em] text-[#12181a]"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#0a3335] text-white">
                <LogoMark className="h-4 w-4" />
              </span>
              <span>NovaERP</span>
            </Link>

            <div className="flex items-center gap-4 sm:gap-6 text-sm">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `py-1 transition-colors ${
                      isActive
                        ? 'font-semibold text-[#0c4a4a] underline decoration-2 underline-offset-8'
                        : 'text-stone-600 hover:text-[#12181a]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <Link
                to="/contact"
                className="hidden sm:inline-flex items-center rounded-lg bg-[#0f5c5c] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#0c4a4a]"
              >
                Schedule walkthrough
              </Link>
            </div>
          </nav>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 mx-auto w-full max-w-6xl px-5 py-10 sm:px-6 sm:py-14 focus:outline-none"
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<Products />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/contact" element={<Contact />} />
          </Routes>
        </main>

        <footer className="border-t border-stone-200 bg-white pb-16 sm:pb-10">
          <div className="mx-auto max-w-6xl px-5 py-8 sm:px-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-xs text-stone-600">
            <div className="space-y-1">
              <p className="font-semibold text-[#12181a]">NovaERP Business Systems Pvt. Ltd.</p>
              <p>GST-compliant general ledger, procurement, BOM manufacturing, and payroll.</p>
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-stone-500">
              <span>ISO-27001 ready controls</span>
              <span>INR annual licensing</span>
              <span>Tracked by MarketPulse</span>
            </div>
          </div>
        </footer>
      </div>
      <EvaluatorBar />
    </BrowserRouter>
  );
}

export default App;
