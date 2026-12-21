import { Link } from "react-router";

export function NotFound() {
  return (
    <div className="mx-auto mt-24 max-w-lg text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Wrong turn</h1>
      <p className="mt-2 text-sm text-ink-2">This page isn’t on the route map.</p>
      <Link to="/" className="mt-6 inline-block rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink">
        Back to the dashboard
      </Link>
    </div>
  );
}
