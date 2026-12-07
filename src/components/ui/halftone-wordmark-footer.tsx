"use client";

import * as React from "react";

export interface HalftonePalette {
  /** The footer background. */
  background: string;
  /** The dots at rest, and the text. */
  ink: string;
  /** The colour a dot warms toward as it is pushed off its place. */
  warm: string;
}

export type HalftonePreset = "night" | "paper" | "ember" | "cobalt";

export interface FooterLink {
  label: string;
  href?: string;
}

export interface FooterColumn {
  title: string;
  links: FooterLink[];
}

export interface HalftoneWordmarkFooterProps {
  /** The giant word printed in dots. */
  wordmark?: string;
  /** Top-left studio line. */
  label?: string;
  /** The muted line under it. */
  meta?: string;
  /** Link columns along the top. */
  columns?: FooterColumn[];
  /** Show the back-to-top link. It scrolls the window to 0. Defaults to true. */
  backToTop?: boolean;
  /** Starting colours. Defaults to "night". */
  preset?: HalftonePreset;
  /** Colour overrides, merged over the preset. */
  palette?: { background?: string; ink?: string; warm?: string };
  /** Distance between dot centres, in CSS px. Defaults to 6. */
  dotGap?: number;
  /** How far the pointer pushes, in CSS px. Defaults to 80. */
  radius?: number;
  /** How much of the word's cap height hangs below the bottom edge, 0–0.6. Defaults to 0.14. */
  crop?: number;
  /** Print grain over everything, 0–1. Defaults to 0.45. */
  grain?: number;
  /** Pointer and click response. Defaults to true. */
  interactive?: boolean;
  /** Face for the wordmark. Supports CSS var(--font-...) tokens. */
  fontFamily?: string;
  /** Weight of the wordmark. Defaults to 700. */
  fontWeight?: number;
  /** Face for the small type. */
  monoFamily?: string;
  /** Back-to-top button text. */
  backToTopLabel?: string;
  /** Root height. A definite length, never a percentage. */
  height?: string;
  /** Extra root class names. */
  className?: string;
}

const PRESETS: { [K in HalftonePreset]: HalftonePalette } = {
  night: { background: "#050505", ink: "#F4F1EA", warm: "#FFFFFF" },
  paper: { background: "#efebe3", ink: "#17150f", warm: "#c2361c" },
  ember: { background: "#160a06", ink: "#f2c48c", warm: "#ff5a1f" },
  cobalt: { background: "#0d1b4d", ink: "#dfe7ff", warm: "#ffcd3c" },
};

const DEFAULT_COLUMNS: FooterColumn[] = [
  {
    title: "Work",
    links: [{ label: "Index" }, { label: "Archive" }, { label: "Journal" }],
  },
  {
    title: "Studio",
    links: [{ label: "About" }, { label: "Process" }, { label: "Careers" }],
  },
  {
    title: "Contact",
    links: [
      { label: "manurluconi@gmail.com", href: "mailto:manurluconi@gmail.com" },
    ],
  },
];

const SANS_STACK = "var(--font-display), 'Clash Display', sans-serif";
const MONO_STACK = "var(--font-sans), 'Satoshi', sans-serif";

// #region halftone

/** Hex -> [r, g, b] in 0-255, or null for anything that isn't #rgb / #rrggbb. */
export function hwfHex(hex: string) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((hex || "").trim());
  if (!m) return null;
  const h =
    m[1].length === 3
      ? m[1]
          .split("")
          .map((c) => c + c)
          .join("")
      : m[1];
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

/** Dot radius for a cell coverage in [0, 1]: area-true, so tone stays even. */
export function hwfRadius(coverage: number, gap: number) {
  const c = coverage < 0 ? 0 : coverage > 1 ? 1 : coverage;
  return Math.sqrt(c) * gap * 0.56;
}

/**
 * One step of a dot's spring back to home, plus the push from a pointer at
 * (px, py) within radius r. Returns [x, y, vx, vy].
 */
export function hwfStep(
  x: number,
  y: number,
  vx: number,
  vy: number,
  hx: number,
  hy: number,
  px: number,
  py: number,
  r: number
) {
  const dx = x - px;
  const dy = y - py;
  const d2 = dx * dx + dy * dy;
  if (r > 0 && d2 < r * r) {
    const d = Math.sqrt(d2) + 0.001;
    const f = (1 - d / r) * 2.6;
    vx += (dx / d) * f;
    vy += (dy / d) * f;
  }
  vx = (vx + (hx - x) * 0.05) * 0.84;
  vy = (vy + (hy - y) * 0.05) * 0.84;
  return [x + vx, y + vy, vx, vy];
}

/** How warm a dot is drawn: 0 at home, 1 once it is `span` px or more away. */
export function hwfWarmth(
  x: number,
  y: number,
  hx: number,
  hy: number,
  span: number
) {
  const d = Math.hypot(x - hx, y - hy);
  return span > 0 ? Math.min(1, d / span) : 0;
}

/** Font size that sets `measured` (width at 100px) to fill `width` exactly. */
export function hwfFitSize(measured: number, width: number) {
  return measured > 0 ? (width / measured) * 100 : 0;
}
// #endregion

const HWF_CSS = `
.hwf-root {
  position: relative; width: 100%; overflow: hidden; isolation: isolate;
  background: var(--hwf-bg); color: var(--hwf-ink); -webkit-font-smoothing: antialiased;
}
.hwf-root canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; max-width: none; }
.hwf-top {
  position: relative; z-index: 1; display: grid; grid-template-columns: minmax(0, 1.35fr) repeat(3, minmax(0, 1fr));
  gap: 24px; padding: clamp(20px, 3vw, 40px) clamp(20px, 3.4vw, 44px) 0;
  font-family: var(--hwf-mono); font-size: 11px; letter-spacing: .16em; text-transform: uppercase; line-height: 1.5;
}
.hwf-brand strong { display: block; font-weight: 500; color: #FFFFFF; }
.hwf-brand span { display: block; margin-top: 4px; opacity: .48; }
.hwf-col h3 { margin: 0 0 2px; font: inherit; opacity: .45; font-weight: 500; }
.hwf-col ul { list-style: none; margin: 0; padding: 0; }
.hwf-col a, .hwf-up {
  display: inline-flex; align-items: center; min-height: 44px; min-width: 44px;
  color: inherit; text-decoration: none; opacity: .78; background: none; border: 0; padding: 0;
  font: inherit; letter-spacing: inherit; text-transform: inherit; cursor: pointer;
  background-image: linear-gradient(currentColor, currentColor); background-size: 0% 1px;
  background-repeat: no-repeat; background-position: 0 calc(100% - 11px); transition: opacity .25s ease, background-size .35s cubic-bezier(.2,.7,.1,1);
}
.hwf-col a:hover, .hwf-up:hover { opacity: 1; background-size: 100% 1px; color: #FFFFFF; }
.hwf-col a:focus-visible, .hwf-up:focus-visible { outline: 1px solid currentColor; outline-offset: 3px; opacity: 1; }
.hwf-rule {
  position: relative; z-index: 1; display: flex; justify-content: flex-end; align-items: center; gap: 16px;
  margin: clamp(10px, 1.8vw, 20px) clamp(20px, 3.4vw, 44px) 0; padding-top: 4px;
  border-top: 0.5px solid color-mix(in srgb, var(--hwf-ink) 18%, transparent);
  font-family: var(--hwf-mono); font-size: 10.5px; letter-spacing: .18em; text-transform: uppercase;
}
.hwf-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (min-width: 1024px) {
  .hwf-top { padding-right: 112px; }
  .hwf-rule { margin-right: 112px; }
}
@media (max-width: 1023px) {
  .hwf-top { padding-top: 84px; }
}
@media (max-width: 720px) {
  .hwf-root { height: 680px !important; }
  .hwf-top { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); row-gap: 12px; padding-top: 76px; font-size: 10px; }
  .hwf-brand { grid-column: 1 / -1; }
}
@media (prefers-reduced-motion: reduce) {
  .hwf-col a, .hwf-up { transition: none; }
}
`;

export default function HalftoneWordmarkFooter({
  wordmark = "ELLIK",
  label = "ELLIK — DISEÑO & DESARROLLO WEB",
  meta = "© 2026 ELLIK — OPERANDO EN PRODUCCIÓN",
  columns = DEFAULT_COLUMNS,
  backToTop = true,
  preset = "night",
  palette,
  dotGap = 5,
  radius = 85,
  crop = 0.1,
  grain = 0.45,
  interactive = true,
  fontFamily = SANS_STACK,
  fontWeight = 700,
  monoFamily = MONO_STACK,
  backToTopLabel = "VOLVER ARRIBA ↑",
  height = "560px",
  className = "",
}: HalftoneWordmarkFooterProps) {
  const colors = { ...(PRESETS[preset] || PRESETS.night), ...(palette || {}) };
  const rootRef = React.useRef<HTMLElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const ruleRef = React.useRef<HTMLDivElement | null>(null);
  const opts = React.useRef({
    colors,
    dotGap,
    radius,
    crop,
    grain,
    interactive,
    fontFamily,
    fontWeight,
    wordmark,
  });
  opts.current = {
    colors,
    dotGap,
    radius,
    crop,
    grain,
    interactive,
    fontFamily,
    fontWeight,
    wordmark,
  };
  const key = [
    wordmark,
    dotGap,
    crop,
    grain,
    fontFamily,
    fontWeight,
    colors.background,
    colors.ink,
    colors.warm,
  ].join("|");

  React.useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let px = -1e5;
    let py = -1e5;
    let raf = 0;
    let visible = false;
    let awake = true;
    let ring = { x: 0, y: 0, t: -1 };
    let dots = new Float32Array(0);
    let count = 0;
    let grainTile: HTMLCanvasElement | null = null;
    let grainPattern: CanvasPattern | null = null;
    const ink = hwfHex(opts.current.colors.ink) || [244, 241, 234];
    const warm = hwfHex(opts.current.colors.warm) || [255, 255, 255];

    const resolveCanvasFontFamily = (family: string): string => {
      const rootStyle = getComputedStyle(root);
      return family.replace(/var\((--[^),\s]+)\)/g, (_, varName: string) => {
        const resolved = rootStyle.getPropertyValue(varName).trim();
        return resolved || "sans-serif";
      });
    };

    const layout = () => {
      const o = opts.current;
      const rect = root.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      const ruleBottom = ruleRef.current
        ? Math.max(0, ruleRef.current.getBoundingClientRect().bottom - rect.top)
        : Math.min(h * 0.42, 200);
      const availableHeight = Math.max(72, h - ruleBottom - 14);

      const mask = document.createElement("canvas");
      mask.width = w;
      mask.height = h;
      const m = mask.getContext("2d", { willReadFrequently: true });
      if (!m) return;

      const resolvedFamily = resolveCanvasFontFamily(o.fontFamily);
      const word = o.wordmark || " ";
      const c = Math.max(0, Math.min(0.6, o.crop));

      m.font = `${o.fontWeight} 100px ${resolvedFamily}`;
      const metricsAt100 = m.measureText(word);
      const widthAt100 = Math.max(metricsAt100.width, 1);
      const capAt100 = Math.max(metricsAt100.actualBoundingBoxAscent || 72, 1);

      const fitByWidth = hwfFitSize(widthAt100, w * 0.96);
      const fitByHeight =
        (availableHeight * 0.94) / ((capAt100 / 100) * Math.max(1 - c, 0.35));
      const fit = Math.max(24, Math.min(fitByWidth, fitByHeight));

      m.font = `${o.fontWeight} ${fit}px ${resolvedFamily}`;
      const box = m.measureText(word);
      const cap = box.actualBoundingBoxAscent || fit * 0.72;
      m.fillStyle = "#000";
      m.textBaseline = "alphabetic";
      m.fillText(word, (w - box.width) / 2, h + cap * c);
      const img = m.getImageData(0, 0, w, h).data;

      const gap = Math.max(3, o.dotGap);
      const cols = Math.ceil(w / gap);
      const rows = Math.ceil(h / gap);
      const tmp: number[] = [];
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          let sum = 0;
          for (let sy = 0; sy < 3; sy++) {
            for (let sx = 0; sx < 3; sx++) {
              const x = Math.min(
                w - 1,
                Math.floor(gx * gap + ((sx + 0.5) * gap) / 3)
              );
              const y = Math.min(
                h - 1,
                Math.floor(gy * gap + ((sy + 0.5) * gap) / 3)
              );
              sum += img[(y * w + x) * 4 + 3];
            }
          }
          const cov = sum / (9 * 255);
          if (cov < 0.06) continue;
          const hx = gx * gap + gap / 2;
          const hy = gy * gap + gap / 2;
          tmp.push(hx, hy, 0, 0, hx, hy, hwfRadius(cov, gap));
        }
      }
      dots = new Float32Array(tmp);
      count = tmp.length / 7;

      grainTile = document.createElement("canvas");
      grainTile.width = 256;
      grainTile.height = 256;
      const g = grainTile.getContext("2d");
      if (g) {
        const id = g.createImageData(256, 256);
        for (let i = 0; i < id.data.length; i += 4) {
          const v = Math.random() * 255;
          id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
          id.data[i + 3] = Math.random() < 0.5 ? 0 : 255;
        }
        g.putImageData(id, 0, 0);
      }
      grainPattern = grainTile ? ctx.createPattern(grainTile, "repeat") : null;
      awake = true;
    };

    const draw = (now: number) => {
      const o = opts.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = o.colors.background;
      ctx.fillRect(0, 0, w, h);

      const r = o.interactive && !reduced ? Math.max(0, o.radius) : 0;
      const ringAge = ring.t < 0 ? 1e9 : now - ring.t;
      const ringR = ringAge * 0.9;
      let moving = false;
      const warmIndices: number[] = [];
      const warmValues: number[] = [];

      ctx.fillStyle = o.colors.ink;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const j = i * 7;
        let x = dots[j];
        let y = dots[j + 1];
        let vx = dots[j + 2];
        let vy = dots[j + 3];
        const hx = dots[j + 4];
        const hy = dots[j + 5];
        if (!reduced) {
          if (ringAge < 900) {
            const dx = hx - ring.x;
            const dy = hy - ring.y;
            const d = Math.sqrt(dx * dx + dy * dy) + 0.001;
            const band = 1 - Math.min(1, Math.abs(d - ringR) / 26);
            if (band > 0) {
              const f = band * 3.2 * (1 - ringAge / 900);
              vx += (dx / d) * f;
              vy += (dy / d) * f;
            }
          }
          const s = hwfStep(x, y, vx, vy, hx, hy, px, py, r);
          x = s[0];
          y = s[1];
          vx = s[2];
          vy = s[3];
          if (
            Math.abs(vx) + Math.abs(vy) > 0.02 ||
            Math.abs(x - hx) + Math.abs(y - hy) > 0.05
          )
            moving = true;
          else {
            x = hx;
            y = hy;
            vx = 0;
            vy = 0;
          }
          dots[j] = x;
          dots[j + 1] = y;
          dots[j + 2] = vx;
          dots[j + 3] = vy;
        }
        const k = hwfWarmth(x, y, hx, hy, 28);
        if (k > 0.02) {
          warmIndices.push(j);
          warmValues.push(k);
        } else {
          const rDot = dots[j + 6];
          ctx.moveTo(x + rDot, y);
          ctx.arc(x, y, rDot, 0, 6.2832);
        }
      }
      ctx.fill();

      for (let m = 0; m < warmIndices.length; m++) {
        const j = warmIndices[m];
        const k = warmValues[m];
        ctx.fillStyle = `rgb(${Math.round(ink[0] + (warm[0] - ink[0]) * k)},${Math.round(
          ink[1] + (warm[1] - ink[1]) * k
        )},${Math.round(ink[2] + (warm[2] - ink[2]) * k)})`;
        ctx.beginPath();
        ctx.arc(dots[j], dots[j + 1], dots[j + 6], 0, 6.2832);
        ctx.fill();
      }

      if (grainPattern && o.grain > 0) {
        ctx.globalAlpha = Math.min(1, o.grain) * 0.055;
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = grainPattern;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      awake = moving || ringAge < 900 || px > -1e4;
    };

    const loop = (now: number) => {
      raf = 0;
      if (!visible) return;
      draw(now);
      if (awake) raf = requestAnimationFrame(loop);
    };
    const wake = () => {
      awake = true;
      if (!raf && visible) raf = requestAnimationFrame(loop);
    };

    const toLocal = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    };
    const onMove = (e: PointerEvent) => {
      if (!opts.current.interactive) return;
      const p = toLocal(e);
      px = p[0];
      py = p[1];
      wake();
    };
    const onLeave = () => {
      px = -1e5;
      py = -1e5;
      wake();
    };
    const onDown = (e: PointerEvent) => {
      if (!opts.current.interactive || reduced) return;
      if ((e.target as HTMLElement).closest("a,button")) return;
      const p = toLocal(e);
      ring = { x: p[0], y: p[1], t: performance.now() };
      wake();
    };

    layout();
    draw(performance.now());
    wake();

    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerdown", onDown);
    const ro = new ResizeObserver(() => {
      layout();
      wake();
    });
    ro.observe(root);
    const io = new IntersectionObserver((entries) => {
      visible = entries[0] ? entries[0].isIntersecting : false;
      if (visible) wake();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    io.observe(root);

    let alive = true;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!alive) return;
        layout();
        wake();
      });
    }

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointerdown", onDown);
    };
  }, [key]);

  const toTop = () => {
    const l = window.__ellikLenis;
    if (l) {
      l.scrollTo(0, { duration: 1.05 });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <footer
      ref={rootRef}
      className={`hwf-root ${className}`}
      style={
        {
          height,
          "--hwf-bg": colors.background,
          "--hwf-ink": colors.ink,
          "--hwf-mono": monoFamily,
        } as React.CSSProperties
      }
    >
      <style>{HWF_CSS}</style>
      <canvas ref={canvasRef} aria-hidden="true" />
      <span className="hwf-sr">{wordmark}</span>
      <div className="hwf-top">
        <div className="hwf-brand">
          <strong>{label}</strong>
          <span>{meta}</span>
        </div>
        {columns.map((col) => (
          <nav className="hwf-col" key={col.title} aria-label={col.title}>
            <h3>{col.title}</h3>
            <ul>
              {col.links.map((l) => {
                const href = l.href || "#";
                const isExternal = href.startsWith("http");
                return (
                  <li key={l.label}>
                    <a
                      href={href}
                      data-cursor="action"
                      {...(isExternal
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                    >
                      {l.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        ))}
      </div>
      <div ref={ruleRef} className="hwf-rule">
        {backToTop ? (
          <button
            type="button"
            className="hwf-up"
            data-cursor="action"
            onClick={toTop}
          >
            {backToTopLabel}
          </button>
        ) : null}
      </div>
    </footer>
  );
}
