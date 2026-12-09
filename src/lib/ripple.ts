/**
 * Material 3 touch ripple — ONE delegated listener for the whole app.
 *
 * A real M3 control answers a press with a wave that grows from the pointer
 * inside the control's own shape. Doing that per component would mean React
 * state and a re-render on every mousedown; instead any element carrying
 * `data-ripple` gets a decorative <span> appended (no React involvement) that
 * removes itself when the animation ends. The CSS lives in index.css
 * (`.m3-ripple-wave`) and is disabled under reduced motion / micro-motion OFF.
 *
 * Hosts must clip: the `.m3-state` utility already sets `overflow: hidden` +
 * `position: relative`, and every primitive using ripple carries it.
 */
export function installRipple(): void {
  if (typeof document === "undefined") return;

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0) return;
      const target = e.target instanceof Element ? e.target : null;
      const host = target?.closest<HTMLElement>("[data-ripple]");
      if (!host) return;
      if (host.hasAttribute("disabled") || host.getAttribute("aria-disabled") === "true") return;

      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      // 2.2× the longer side: the wave covers the farthest corner from anywhere
      // inside the control without a second measurement pass
      const size = Math.max(rect.width, rect.height) * 2.2;
      const wave = document.createElement("span");
      wave.className = "m3-ripple-wave";
      wave.style.width = `${size}px`;
      wave.style.height = `${size}px`;
      wave.style.left = `${e.clientX - rect.left - size / 2}px`;
      wave.style.top = `${e.clientY - rect.top - size / 2}px`;
      host.appendChild(wave);
      window.setTimeout(() => wave.remove(), 900);
    },
    { capture: true, passive: true },
  );
}
