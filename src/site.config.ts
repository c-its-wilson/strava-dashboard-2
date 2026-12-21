/** Site-wide settings you may want to change. */
export const siteConfig = {
  /** Shown in the header and browser tab. Strava's brand rules forbid using "Strava" in it. */
  title: "Training Log",
  /** Source code link in the footer; set to null to hide. */
  sourceUrl: "https://github.com/c-its-wilson" as string | null,
  /** Distance (metres) at which a shoe is considered worn out. */
  shoeLifeMetres: 800_000,
  /**
   * Route art and the "Latest outing" card only appear on the local dev server
   * (`npm run dev`). Production builds - including the deployed site and
   * `npm run preview` - never show them, and the build also strips route
   * shapes from the published data file.
   */
  showRouteArt: import.meta.env.DEV,
  /**
   * Your name, profile photo and "View on Strava" links (to your profile and
   * activities) likewise only appear on the local dev server. Production builds
   * show `publicName` instead and strip the name, photo and Strava ids from the
   * published data file.
   */
  showIdentity: import.meta.env.DEV,
  /** Heading shown in place of your name when `showIdentity` is off. */
  publicName: "My training",
} as const;
