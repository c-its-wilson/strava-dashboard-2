import type { ReactNode } from "react";
import { Link } from "react-router";
import { siteConfig } from "../site.config.ts";

const linkClass = "font-medium underline underline-offset-2 hover:decoration-2";

export function About() {
  return (
    <div className="mx-auto max-w-2xl pt-10 pb-8">
      <p className="eyebrow">About</p>
      <h1 className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">About this site</h1>
      <p className="mt-3 text-ink-2">A personal training log, built from my Strava activities and rebuilt every night.</p>

      <div className="mt-10 space-y-10">
        <Section title="Where the data comes from">
          <p>
            Once a night a GitHub Actions job asks Strava for my activities, keeps only the fields the dashboard needs, and
            publishes them as a single file alongside the site. Your browser only ever loads that file: it never talks to Strava,
            and no keys or tokens reach it.
          </p>
          <ul>
            <li>Only activities shared with everyone are included. Private ones are never requested.</li>
            <li>No maps, routes or start and finish locations are published.</li>
            <li>
              Strava allows its data to be kept for 7 days at most. If the nightly refresh ever stops, the dashboard hides the
              data once it is more than a week old rather than show something stale.
            </li>
          </ul>
        </Section>

        <Section title="Reading the dashboard">
          <dl className="space-y-4">
            <Term name="Streaks">
              Days in a row with at least one activity. A streak is still current if the last activity was yesterday. Days are
              counted in my timezone, so everyone sees the same numbers.
            </Term>
            <Term name="Eddington number">
              The largest number <i>E</i> such that I've covered at least <i>E</i> kilometres (or miles) on <i>E</i> different
              days.
            </Term>
            <Term name="Fastest runs">
              Whole runs close to each race distance, ranked by average pace. They aren't split times, so a quick 5K in the middle
              of a longer run doesn't count.
            </Term>
            <Term name="Units">Distances follow the unit setting on my Strava account, and the dashboard lets you switch.</Term>
          </dl>
        </Section>

        <Section title="How it's built">
          <p>
            The first version, from 2022, called Strava on every visit and was hosted on Vercel. The{" "}
            <Link to="/journal" className={linkClass}>
              journal
            </Link>{" "}
            has the story. In 2026 it was rewritten from scratch by Claude as a static site on GitHub Pages: Vite, React and
            TypeScript, with hand-drawn SVG charts that work with a keyboard and have a table view.
          </p>
          <p>It works offline once you've visited, and it can be installed on a phone like an app.</p>
          {siteConfig.sourceUrl ? (
            <p>
              The code is{" "}
              <a href={siteConfig.sourceUrl} className={linkClass} rel="noopener noreferrer" target="_blank">
                on GitHub
              </a>
              .
            </p>
          ) : null}
        </Section>

        <Section title="Strava">
          <p>Powered by Strava. This is a personal project, not made or endorsed by Strava.</p>
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="fade-up">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-ink [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">{children}</div>
    </section>
  );
}

function Term({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-semibold">{name}</dt>
      <dd className="mt-0.5 text-ink-2">{children}</dd>
    </div>
  );
}
