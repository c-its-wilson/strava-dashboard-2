import { QueryErrorResetBoundary } from "@tanstack/react-query";
import { Suspense } from "react";
import { NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";
import { useTheme } from "../data/preferences.ts";
import { siteConfig } from "../site.config.ts";
import { DataErrorBoundary } from "./DataErrorBoundary.tsx";
import { MoonIcon, SunIcon } from "./Icons.tsx";
import { PageSkeleton } from "./PageSkeleton.tsx";

export function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        onClick={(e) => {
          // Hash routing owns the URL fragment, so move focus manually.
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only z-50 rounded-lg bg-accent px-3 py-2 font-medium text-accent-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 outline-none sm:px-6 lg:px-8">
        <QueryErrorResetBoundary>
          {({ reset }) => (
            <DataErrorBoundary key={pathname} onReset={reset}>
              <Suspense fallback={<PageSkeleton />}>
                <Outlet />
              </Suspense>
            </DataErrorBoundary>
          )}
        </QueryErrorResetBoundary>
      </main>
      <SiteFooter />
      <ScrollRestoration />
    </div>
  );
}

function Header() {
  const [theme, toggleTheme] = useTheme();
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
      isActive ? "bg-ink text-page" : "text-ink-2 hover:bg-surface-3 hover:text-ink"
    }`;
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-page/80 backdrop-blur-md supports-[backdrop-filter]:bg-page/70">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <NavLink to="/" className="flex items-center gap-2.5 rounded-lg font-semibold tracking-tight text-ink" viewTransition>
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={28} height={28} className="rounded-lg" />
          {/* Visually hidden on phones so three nav links fit; still names the link. */}
          <span className="max-sm:sr-only">{siteConfig.title}</span>
        </NavLink>
        <nav aria-label="Main" className="flex items-center gap-1">
          <NavLink to="/" end className={linkClass} viewTransition>
            Dashboard
          </NavLink>
          <NavLink to="/journal" className={linkClass} viewTransition>
            Journal
          </NavLink>
          <NavLink to="/about" className={linkClass} viewTransition>
            About
          </NavLink>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center justify-center size-9 ml-1 rounded-full text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink"
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={theme === "dark" ? "Light theme" : "Dark theme"}
          >
            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          </button>
        </nav>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="no-print border-t border-line">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-ink-3 sm:px-6 lg:px-8">
        <p>
          {siteConfig.title} · built with Vite &amp; React
          {siteConfig.sourceUrl ? (
            <>
              {" · "}
              <a
                href={siteConfig.sourceUrl}
                className="underline underline-offset-2 hover:text-ink"
                rel="noopener noreferrer"
                target="_blank"
              >
                Source
              </a>
            </>
          ) : null}
        </p>
        <p>Powered by Strava</p>
      </div>
    </footer>
  );
}
