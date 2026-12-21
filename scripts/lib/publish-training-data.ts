/**
 * Every production build rewrites the copied data file with toPublicData,
 * so a deployed site (or anything built from `dist/`) never contains route
 * shapes or the athlete's name, photo and Strava ids, whatever the training data on
 * disk holds. Those only ever appear on the local dev server.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { toPublicData } from "../../src/lib/public-data.ts";
import { DATA_FILENAME, type TrainingData } from "../../src/types/training-data.ts";

/** Returns the training data JSON with everything private removed. */
export function publicDataJson(json: string): string {
  const trainingData = JSON.parse(json) as TrainingData;
  if (!Array.isArray(trainingData.activities) || typeof trainingData.athlete !== "object" || trainingData.athlete === null) {
    throw new Error(`${DATA_FILENAME} has an unexpected shape; refusing to publish it.`);
  }
  return JSON.stringify(toPublicData(trainingData, { routes: true, identity: true }));
}

/** Vite plugin: after `vite build`, sanitise <outDir>/data/training-data.json. */
export function publishDataOnBuild(): Plugin {
  let file = "";
  return {
    name: "training-log:publish-training-data",
    apply: "build",
    configResolved(config) {
      file = resolve(config.root, config.build.outDir, "data", DATA_FILENAME);
    },
    closeBundle() {
      if (!existsSync(file)) return;
      writeFileSync(file, publicDataJson(readFileSync(file, "utf8")));
    },
  };
}
