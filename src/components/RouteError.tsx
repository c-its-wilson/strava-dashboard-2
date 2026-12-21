import { useEffect } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router";

// Chrome, Firefox and Safari wording for a lazy-loaded chunk that is gone.
const STALE_CHUNK = /dynamically imported module|Importing a module script failed/i;
const RELOADED_AT = "stale-chunk-reload";

export function RouteError() {
  const error = useRouteError();
  const staleChunk = error instanceof Error && STALE_CHUNK.test(error.message);

  // Backstop for a page still running a build that a deploy has replaced:
  // reload once to pick up the new one. The timestamp stops a reload loop if
  // the file is genuinely missing.
  useEffect(() => {
    if (!staleChunk) return;
    const last = Number(sessionStorage.getItem(RELOADED_AT) ?? 0);
    if (Date.now() - last < 30_000) return;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    window.location.reload();
  }, [staleChunk]);

  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : "Unknown error";
  return (
    <div role="alert" className="mx-auto mt-24 max-w-lg px-4 text-center">
      <p className="eyebrow">Error</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">This page didn’t load</h1>
      <p className="mt-2 text-sm text-ink-2">{message}</p>
      <Link to="/" className="mt-6 inline-block rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink">
        Back to the dashboard
      </Link>
    </div>
  );
}
