"use client";

/**
 * @author: @dorianbaffier (customized for scripr.in directional circular reveal)
 * @description: Switch Button
 * @version: 2.1.0
 * @license: MIT
 *
 * - Dark → Light: Light expands smoothly OUT from the exact center of the button.
 * - Light → Dark: Light shrinks smoothly IN back into the exact center of the button.
 *
 * Uses literal pixel coordinates baked into a transient <style> sheet so
 * ::view-transition-old(root) and ::view-transition-new(root) never suffer from
 * CSS custom property non-inheritance, JS transition.ready frame gaps, or flashes.
 */

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";

type Theme = "light" | "dark";

interface SwitchButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: "sm" | "default" | "lg";
  /** Shows "Light" or "Dark" next to the icon. */
  showLabel?: boolean;
  /** Controlled theme value when paired with onThemeChange. */
  theme?: Theme;
  /** Called with the theme to switch to. */
  onThemeChange?: (theme: Theme) => void;
  /** Spreads/collapses the theme from the button as a circle. `false` switches instantly. */
  reveal?: boolean;
}

const SIZES = {
  sm: { button: "h-8 gap-1.5 px-2.5 text-[13px]", square: "w-8", icon: 14 },
  default: { button: "h-9 gap-2 px-3 text-sm", square: "w-9", icon: 16 },
  lg: { button: "h-10 gap-2 px-3.5 text-[15px]", square: "w-10", icon: 18 },
};

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)";
const REVEAL_DURATION_MS = 420;
const REVEAL_EASING = "cubic-bezier(0.55, 0, 0.25, 1)";
const REVEAL_ATTR = "data-theme-reveal";
const REVEAL_STYLE_ID = "kokonut-theme-reveal";

const RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];
const RAYS = RAY_ANGLES.map((deg) => {
  const rad = (deg * Math.PI) / 180;
  const at = (r: number) => ({
    x: Number((12 + r * Math.cos(rad)).toFixed(2)),
    y: Number((12 + r * Math.sin(rad)).toFixed(2)),
  });
  return { deg, from: at(7.5), to: at(10) };
});

const ANIMATED_PROPS = ["opacity", "scale", "translate", "filter"] as const;

type Snapshot = Map<Element, Keyframe>;

function snapshot(elements: Element[]): Snapshot {
  const map: Snapshot = new Map();
  for (const el of elements) {
    const style = getComputedStyle(el);
    const frame: Keyframe = { offset: 0 };
    for (const prop of ANIMATED_PROPS) {
      frame[prop] = style.getPropertyValue(prop);
    }
    map.set(el, frame);
    for (const animation of el.getAnimations()) {
      animation.cancel();
    }
  }
  return map;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function timing(el: Element, toDark: boolean): KeyframeAnimationOptions {
  const { part, index = "0" } = (el as HTMLElement | SVGElement).dataset;
  const i = Number(index);
  switch (part) {
    case "ray":
      return {
        delay: toDark ? i * 18 : 140 + i * 22,
        duration: 260,
        easing: EASE_OUT,
      };
    case "bite":
      return { delay: toDark ? 60 : 0, duration: 380, easing: EASE_IN_OUT };
    case "disc":
      return { delay: toDark ? 40 : 0, duration: 380, easing: EASE_OUT };
    default:
      return { duration: 240, easing: EASE_OUT };
  }
}

function morph(from: Snapshot, toDark: boolean) {
  if (prefersReducedMotion()) {
    return;
  }
  for (const [el, frame] of from) {
    el.animate([frame, {}], { ...timing(el, toDark), fill: "backwards" });
  }
}

/**
 * Builds compositor-only CSS with exact literal pixel coordinates baked in.
 * Zero custom-property inheritance issues on ::view-transition-* pseudo-elements.
 */
function buildRevealCss(x: number, y: number, radius: number, toDark: boolean): string {
  const cx = `${x.toFixed(1)}px`;
  const cy = `${y.toFixed(1)}px`;
  const r = `${radius.toFixed(1)}px`;

  if (toDark) {
    // Light → Dark: the old light snapshot sits on top and collapses smoothly INTO the button
    return `
@keyframes scripr-vt-collapse {
  0% { clip-path: circle(${r} at ${cx} ${cy}); }
  100% { clip-path: circle(0px at ${cx} ${cy}); }
}
::view-transition {
  pointer-events: none !important;
}
::view-transition-group(root) {
  animation-duration: 0s !important;
}
::view-transition-image-pair(root) {
  isolation: auto !important;
}
::view-transition-new(root) {
  animation: none !important;
  mix-blend-mode: normal !important;
  z-index: 1 !important;
}
::view-transition-old(root) {
  mix-blend-mode: normal !important;
  z-index: 2 !important;
  will-change: clip-path;
  animation: scripr-vt-collapse ${REVEAL_DURATION_MS}ms ${REVEAL_EASING} both !important;
}
`;
  }

  // Dark → Light: the new light snapshot sits on top and blooms smoothly OUT from the button
  return `
@keyframes scripr-vt-expand {
  0% { clip-path: circle(0px at ${cx} ${cy}); }
  100% { clip-path: circle(${r} at ${cx} ${cy}); }
}
::view-transition {
  pointer-events: none !important;
}
::view-transition-group(root) {
  animation-duration: 0s !important;
}
::view-transition-image-pair(root) {
  isolation: auto !important;
}
::view-transition-old(root) {
  animation: none !important;
  mix-blend-mode: normal !important;
  z-index: 1 !important;
}
::view-transition-new(root) {
  mix-blend-mode: normal !important;
  z-index: 2 !important;
  will-change: clip-path;
  animation: scripr-vt-expand ${REVEAL_DURATION_MS}ms ${REVEAL_EASING} both !important;
}
`;
}

function setRevealStyle(css: string) {
  let style = document.getElementById(REVEAL_STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = REVEAL_STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = css;
}

function clearRevealStyle() {
  const style = document.getElementById(REVEAL_STYLE_ID);
  if (style) {
    style.remove();
  }
}

let revealRunning = false;
let heroArtPreloaded = false;

function revealFrom(
  button: HTMLElement,
  toDark: boolean,
  apply: () => void
) {
  const doc = document as Document & { activeViewTransition?: unknown };
  if (
    typeof doc.startViewTransition !== "function" ||
    prefersReducedMotion() ||
    revealRunning ||
    doc.activeViewTransition
  ) {
    apply();
    return;
  }

  const rect = button.getBoundingClientRect();
  // Exact center of the button itself in viewport coordinates
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;

  // Measure the exact View Transition snapshot containing block (100lvw × 100lvh)
  // so mobile address bars, scrollbars, and zoomed viewports NEVER leave an
  // uncovered triangle in the bottom-left corner that snaps/flickers at the end.
  let snapW = Math.max(window.innerWidth, document.documentElement.clientWidth);
  let snapH = Math.max(window.innerHeight, document.documentElement.clientHeight);
  try {
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:fixed;left:0;top:0;width:100lvw;height:100lvh;pointer-events:none;visibility:hidden";
    document.documentElement.appendChild(probe);
    const pr = probe.getBoundingClientRect();
    probe.remove();
    if (pr.width > snapW) snapW = pr.width;
    if (pr.height > snapH) snapH = pr.height;
  } catch {
    // Fallback to window/client dimensions above
  }

  const maxX = Math.max(x, snapW - x);
  const maxY = Math.max(y, snapH - y);
  // +36px guarantees the circle cleanly clears the farthest bottom-left pixel before 100%
  const radius = Math.ceil(Math.hypot(maxX, maxY)) + 36;

  const root = document.documentElement;
  setRevealStyle(buildRevealCss(x, y, radius, toDark));
  root.setAttribute(REVEAL_ATTR, toDark ? "in" : "out");
  revealRunning = true;

  let transition: ViewTransition;
  try {
    transition = doc.startViewTransition(() => {
      flushSync(apply);
    });
  } catch {
    root.removeAttribute(REVEAL_ATTR);
    clearRevealStyle();
    revealRunning = false;
    apply();
    return;
  }

  const cleanup = () => {
    root.removeAttribute(REVEAL_ATTR);
    clearRevealStyle();
    revealRunning = false;
  };
  const safetyTimer = window.setTimeout(cleanup, REVEAL_DURATION_MS + 350);

  transition.finished
    .catch(() => {
      // The theme is already applied even if the transition is interrupted.
    })
    .finally(() => {
      window.clearTimeout(safetyTimer);
      cleanup();
    });
}

export default function SwitchButton({
  className,
  size = "default",
  showLabel = true,
  theme,
  onThemeChange,
  reveal = true,
  onClick,
  ...props
}: SwitchButtonProps) {
  const maskId = `${useId()}-moon`;
  const iconRef = useRef<SVGSVGElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const [observed, setObserved] = useState<Theme | null>(null);

  // Sync aria-pressed with <html> class / data-theme after mount
  useEffect(() => {
    const root = document.documentElement;
    const read = () => {
      const attr = root.getAttribute("data-theme");
      if (attr === "light" || attr === "dark") {
        setObserved(attr);
      } else {
        setObserved(root.classList.contains("dark") ? "dark" : "light");
      }
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  // Pre-decode hidden alternate-theme hero images once idle ONLY on homepage (never on /stock or /search)
  useEffect(() => {
    if (heroArtPreloaded || typeof window === "undefined" || window.location.pathname !== "/") {
      return;
    }
    const preload = () => {
      if (heroArtPreloaded) return;
      heroArtPreloaded = true;
      const urls = [
        "/art/the-thinker-light.webp",
        "/art/obsidian-side-left-light.webp",
        "/art/obsidian-side-right-light.webp",
      ];
      for (const src of urls) {
        const img = new Image();
        img.src = src;
        void img.decode?.().catch(() => {});
      }
    };
    const id = window.setTimeout(preload, 900);
    return () => window.clearTimeout(id);
  }, []);

  const current = observed && (theme ?? observed);
  const sizing = SIZES[size];

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) {
      return;
    }
    const root = document.documentElement;
    const attrTheme = root.getAttribute("data-theme");
    const from: Theme =
      theme ??
      (attrTheme === "light" || attrTheme === "dark"
        ? attrTheme
        : root.classList.contains("dark")
          ? "dark"
          : "light");
    const next: Theme = from === "dark" ? "light" : "dark";
    const toDark = next === "dark";
    const button = e.currentTarget;

    const getParts = () => [
      ...(iconRef.current?.querySelectorAll("[data-part]") ?? []),
      ...(labelRef.current?.querySelectorAll("[data-part]") ?? []),
    ];

    const apply = () => {
      const before = snapshot(getParts());
      root.setAttribute("data-theme", next);
      root.classList.toggle("dark", toDark);
      root.style.colorScheme = next;
      onThemeChange?.(next);
      morph(before, toDark);
    };

    if (reveal) {
      revealFrom(button, toDark, apply);
    } else {
      apply();
    }
  };

  return (
    <button
      aria-label={current === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={current ? current === "dark" : undefined}
      className={cn(
        "group/switch relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center rounded-lg font-medium",
        "border border-zinc-200 bg-white text-zinc-900 shadow-xs",
        "dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100",
        "hover:border-zinc-300 hover:bg-zinc-50 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/70",
        "active:bg-zinc-100 dark:active:bg-zinc-800",
        "transition-[background-color,border-color] duration-150 ease-out",
        "outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-zinc-500 dark:focus-visible:ring-offset-zinc-950",
        "disabled:pointer-events-none disabled:opacity-50",
        sizing.button,
        !showLabel && cn(sizing.square, "px-0"),
        className
      )}
      type="button"
      {...props}
      onClick={handleClick}
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none shrink-0 overflow-visible"
        fill="none"
        height={sizing.icon}
        ref={iconRef}
        viewBox="0 0 24 24"
        width={sizing.icon}
      >
        <mask id={maskId}>
          <rect fill="white" height="32" width="32" x="-4" y="-4" />
          <circle
            className="translate-x-[10px] -translate-y-[10px] dark:translate-x-0 dark:translate-y-0"
            cx="17"
            cy="7"
            data-part="bite"
            fill="black"
            r="7.5"
          />
        </mask>
        <g mask={`url(#${maskId})`}>
          <circle
            className="origin-[12px_12px] [transform-box:view-box] dark:scale-[1.8]"
            cx="12"
            cy="12"
            data-part="disc"
            fill="currentColor"
            r="4.75"
          />
        </g>
        <g stroke="currentColor" strokeLinecap="round" strokeWidth="2">
          {RAYS.map((ray, index) => (
            <line
              className="origin-[12px_12px] [transform-box:view-box] dark:scale-50 dark:opacity-0"
              data-index={index}
              data-part="ray"
              key={ray.deg}
              x1={ray.from.x}
              x2={ray.to.x}
              y1={ray.from.y}
              y2={ray.to.y}
            />
          ))}
        </g>
      </svg>
      {showLabel && (
        <span aria-hidden="true" className="grid leading-none" ref={labelRef}>
          <span
            className="col-start-1 row-start-1 dark:opacity-0 dark:blur-[3px]"
            data-part="label"
          >
            Light
          </span>
          <span
            className="col-start-1 row-start-1 opacity-0 blur-[3px] dark:opacity-100 dark:blur-none"
            data-part="label"
          >
            Dark
          </span>
        </span>
      )}
    </button>
  );
}
