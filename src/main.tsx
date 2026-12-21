import "@fontsource-variable/geist";
import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { DATA_URL } from "./data/training-data.ts";

const root = document.getElementById("root");
if (!root) throw new Error("#root element missing from index.html");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// On the first visit the data file loads before the service worker takes
// control, so the worker never sees (or caches) it and the installed app can't
// open offline. Fetch it once more as soon as the worker takes over.
if (import.meta.env.PROD && "serviceWorker" in navigator && !navigator.serviceWorker.controller) {
  navigator.serviceWorker.addEventListener(
    "controllerchange",
    () => {
      fetch(DATA_URL, { headers: { Accept: "application/json" } }).catch(() => {});
    },
    { once: true },
  );
}
