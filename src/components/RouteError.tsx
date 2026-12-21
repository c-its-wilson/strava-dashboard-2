import { isRouteErrorResponse, Link, useRouteError } from "react-router";

export function RouteError() {
  const error = useRouteError();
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
