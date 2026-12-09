import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter, Route, Routes } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import App from "./App";
import StylePage from "./pages/StylePage";
import OnboardingPage from "./pages/OnboardingRoute";
import { SetupWizard } from "./pages/SetupWizard";
import SettingsPage from "./pages/SettingsPage";
import SlideshowPage from "./pages/SlideshowPage";
import PlayPage from "./pages/PlayPage";
import DuplicatesPage from "./pages/DuplicatesPage";
import ToolsPage from "./pages/ToolsPage";
import DiskSpacePage from "./pages/DiskSpacePage";
import AssetTest from "./pages/AssetTest";
import GridDemo from "./pages/GridDemo";
import MiniPlayer from "./components/miniplayer/MiniPlayer";
import { invoke } from "@tauri-apps/api/core";
import { initI18n, readSavedLang, applyCursorPreference, applyCustomCursorPreference } from "./i18n";
import { tauriAvailable } from "./lib/assets";
import { applyCachedAccent } from "./lib/accent";
import { installRipple } from "./lib/ripple";
import { initScanListener, initOfflineListener } from "./state/library";
import { queryClient } from "./lib/queryClient";
import { useAppSettings } from "./lib/settings";
import { MotionConfig } from "framer-motion";
import { startPerfWatchdog } from "./lib/perf";
import { ProfilerOverlay } from "./components/settings/ProfilerOverlay";
import { ScanHud } from "./components/library/ScanStatus";
import { initExternalOpen } from "./lib/externalOpen";
import "./index.css";

// frame-rate + long-task watchdog: an "it froze" report should come with numbers
startPerfWatchdog();

// P7 F1: kill the browser context menu app-wide — the app ships its own
// right-click menus (cards, folders, tree rows, viewer). Native editing menu
// stays on text inputs so copy/paste keeps working in search and settings.
// Capture phase = nothing downstream can re-open it.
document.addEventListener(
  "contextmenu",
  (e) => {
    const el = e.target instanceof Element ? e.target : null;
    if (
      el?.closest(
        "input, textarea, [contenteditable=''], [contenteditable='true'], [contenteditable='plaintext-only']",
      )
    )
      return;
    e.preventDefault();
  },
  true,
);

// accent BEFORE the first paint (SQLite is the source of truth, the cached hex
// only prevents a default-colour flash on launch — FIX 4a)
applyCachedAccent();
// Material 3 press ripple: one delegated listener for every [data-ripple] control
installRipple();

// subscribe to Rust scan-progress / root-offline events for the whole session
// (a plain browser preview has no IPC — surface it, never leave it unhandled)
initScanListener().catch((e) => console.warn("scan listener unavailable:", e));
initOfflineListener().catch((e) => console.warn("offline listener unavailable:", e));
// P7 F2: resolve the CLI file BEFORE the first paint. With a boot file the
// html gets `boot-viewer` (pure black, #root hidden) so the gallery never
// flashes for even one frame — the viewer opens as a portal over the black
// surface and removes the class when it mounts.
const bootFile = await resolveBootFile();
if (bootFile) document.documentElement.classList.add("boot-viewer");

// file from Explorer / second launch / drag onto the window → fullscreen viewer
initExternalOpen(bootFile);

async function resolveBootFile(): Promise<string | null> {
  if (!tauriAvailable()) return null;
  try {
    const args: string[] = await invoke("cli_args");
    return args.find((a) => a !== "lumen" && /^[A-Za-z]:\\/.test(a)) ?? null;
  } catch {
    return null; // browser QA — no IPC
  }
}

/**
 * One switch for every Framer animation in the app (Settings › micro-motion).
 * "user" honours the OS preference, "always" pins the reduced mode on — which
 * is exactly the still UI the switch promises. The CSS layer reads the same
 * flag through `html[data-motion-off]`.
 */
function MotionScope({ children }: { children: React.ReactNode }) {
  const uiMotion = useAppSettings((s) => s.uiMotion);
  return (
    <MotionConfig reducedMotion={uiMotion ? "user" : "always"}>{children}</MotionConfig>
  );
}

async function bootstrap() {
  // apply the persisted/system language BEFORE the first render
  const saved = await readSavedLang();
  await initI18n(saved);
  await applyCursorPreference().catch(() => undefined);
  await applyCustomCursorPreference().catch(() => undefined);

  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <HashRouter>
          <MotionScope>
          {/* dev-only FPS/heap overlay: every route (the main App mounts its
              own copy; this one covers the standalone pages like /settings) */}
          <ProfilerOverlay />
          <Routes>
            <Route path="/" element={<App />} />
            {/* hidden living style sheet */}
            <Route path="/style" element={<StylePage />} />
            {/* onboarding is also reachable directly for QA/screenshots */}
            <Route path="/onboarding" element={<OnboardingPage />} />
            {/* first-run personalization wizard (QA: full walkthrough, no Tauri) */}
            <Route
              path="/setup"
              element={
                <SetupWizard
                  // the QA route ends back at the app root (history.back() could
                  // leave the browser window entirely)
                  onDone={() => {
                    window.location.hash = "#/";
                  }}
                />
              }
            />
            <Route path="/settings" element={<SettingsPage />} />
            {/* hands-off playback of the current view (photos only) */}
            <Route path="/slideshow" element={<SlideshowPage />} />
            {/* easter egg: the photo memory game (Tools card, dev-unlocked) */}
            <Route path="/play" element={<PlayPage />} />
            {/* read-only duplicate finder, with the recycle-bin cleanup */}
            <Route path="/duplicates" element={<DuplicatesPage />} />
            {/* instruments hub: every tool gets a card here */}
            <Route path="/tools" element={<ToolsPage />} />
            {/* disk space: heaviest files / formats / libraries */}
            <Route path="/disk" element={<DiskSpacePage />} />
            <Route path="/asset-test" element={<AssetTest />} />
            {/* dev-only grid QA surface (synthetic rows, no Tauri calls) */}
            <Route path="/grid-demo" element={<GridDemo />} />
            {/* F5: the custom mini-player lives in its own frameless window */}
            <Route path="/miniplayer" element={<MiniPlayer />} />
          </Routes>
          {/* right-side scan notification: every route, including Settings,
              where a manual rescan used to give no feedback at all */}
          <ScanHud />
          </MotionScope>
        </HashRouter>
        {/* P9 motion/density: three toasts is a stack, four is a wall. Older
            ones collapse behind the newest (sonner's own spring), and the panel
            matches the app's control tokens instead of the library default. */}
        <Toaster
          position="bottom-right"
          visibleToasts={3}
          gap={10}
          offset={18}
          closeButton={false}
          toastOptions={{
            // M3 snackbar: the highest tonal container, shape small, elevation 3
            style: {
              background: "var(--md-surface-container-highest)",
              border: "1px solid var(--md-outline-variant)",
              color: "var(--md-on-surface)",
              borderRadius: "var(--md-shape-m)",
              boxShadow:
                "0 4px 8px 3px rgba(0,0,0,.15), 0 1px 3px rgba(0,0,0,.3)",
              padding: "12px 16px",
              fontSize: "13px",
            },
          }}
        />
      </QueryClientProvider>
    </React.StrictMode>,
  );
}

void bootstrap();