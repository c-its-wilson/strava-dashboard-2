import { journal } from "../content/journal.ts";
import { formatDate } from "../lib/format.ts";

export function Journal() {
  const entries = [...journal].sort((a, b) => (a.date < b.date ? 1 : -1));
  return (
    <div className="mx-auto max-w-2xl pt-10 pb-8">
      <p className="eyebrow">Journal</p>
      <h1 className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">Notes from the build</h1>
      <p className="mt-3 text-ink-2">Progress notes on this site, carried over from the original version.</p>
      <ol className="relative mt-10 space-y-10 border-l border-line pl-6">
        {entries.map((e) => (
          <li key={e.date} className="fade-up relative">
            <span aria-hidden className="absolute top-1.5 -left-[1.86rem] size-3 rounded-full border-2 border-page bg-accent" />
            <article aria-labelledby={`entry-${e.date}`}>
              <h2 id={`entry-${e.date}`} className="text-sm font-semibold text-ink-2">
                <time dateTime={e.date}>{formatDate(e.date)}</time>
                {e.title ? <span className="ml-2 text-ink">{e.title}</span> : null}
              </h2>
              <div className="mt-2 space-y-3 leading-relaxed text-ink">
                {e.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </article>
          </li>
        ))}
      </ol>
    </div>
  );
}
