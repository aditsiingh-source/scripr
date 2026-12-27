import type { RevenueSplitResult } from "./revenueSplit";

export interface DeckExportData {
  symbol: string;
  shortName: string;
  industry: string;
  priceText: string;
  estPriceText: string;
  mcapText: string;
  hook: string;
  periodLabel: string;
  isFinancial: boolean;
  logoUrl: string | null;
  dark: boolean;

  // Slide 1
  hookPts: number[];
  hookReturnText: string;
  hookPositive: boolean;
  yearsSpan: number;

  // Slide 2
  metrics: { label: string; value: string; tone?: "bull" | "bear" }[];

  // Slide 3
  revenueSplit: RevenueSplitResult | null;

  // Slide 4
  revPts: number[];
  profitPts: number[];
  isGrowing: boolean;
  isProfitable: boolean;
  latestRevText: string;
  latestProfitText: string;
  revGrowthText: string;
  profitSubText: string;
  phaseNum: number;
  phaseName: string;
  phaseSummary: string;

  // Slide 5
  equityPct: number | null;
  debtPct: number | null;
  equityText: string;
  debtText: string;
  deRatioText: string | null;
  ownership: { label: string; pct: number; color: string }[];

  // Slide 6
  valMetricName: string;
  valMultipleText: string;
  valMedianText: string;
  valLabel: string;
  valPct: number;
  low52: string;
  high52: string;
}

const W = 1080;
const H = 1350;
const SCALE = 2;

const STEPS = ["Business", "Split", "Phase", "Safety", "Price"];
const PHASE_NAMES = ["Startup", "Growth", "Leverage", "Return", "Decline"];

interface Palette {
  bg: string;
  surface: string;
  elevated: string;
  border: string;
  borderStrong: string;
  text: string;
  textSec: string;
  textMuted: string;
  accent: string;
  accentContrast: string;
  bull: string;
  bear: string;
}

function getPalette(dark: boolean): Palette {
  if (dark) {
    return {
      bg: "#09090b",
      surface: "#101013",
      elevated: "#18181c",
      border: "rgba(255,255,255,0.10)",
      borderStrong: "rgba(255,255,255,0.20)",
      text: "#fafafa",
      textSec: "#d4d4d8",
      textMuted: "#71717a",
      accent: "#fafafa",
      accentContrast: "#09090b",
      bull: "#52c97a",
      bear: "#f87171",
    };
  }
  return {
    bg: "#fafafa",
    surface: "#ffffff",
    elevated: "#f4f4f5",
    border: "rgba(0,0,0,0.09)",
    borderStrong: "rgba(0,0,0,0.18)",
    text: "#09090b",
    textSec: "#3f3f46",
    textMuted: "#71717a",
    accent: "#09090b",
    accentContrast: "#fafafa",
    bull: "#16a34a",
    bear: "#dc2626",
  };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) {
        lines[maxLines - 1] =
          lines[maxLines - 1].replace(/[.,;:\s]+$/, "") + "…";
        return lines;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function drawSmoothLine(
  ctx: CanvasRenderingContext2D,
  pts: number[],
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  lineWidth: number,
  showDot: boolean
) {
  if (pts.length < 2) return;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const coords = pts.map((v, i) => ({
    x: x + (i / (pts.length - 1)) * w,
    y: y + h - ((v - min) / span) * h,
  }));

  ctx.beginPath();
  ctx.moveTo(coords[0].x, coords[0].y);
  for (let i = 1; i < coords.length - 1; i++) {
    const xc = (coords[i].x + coords[i + 1].x) / 2;
    const yc = (coords[i].y + coords[i + 1].y) / 2;
    ctx.quadraticCurveTo(coords[i].x, coords[i].y, xc, yc);
  }
  const last = coords[coords.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();

  if (showDot) {
    ctx.beginPath();
    ctx.arc(last.x, last.y, Math.max(6, lineWidth * 1.4), 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function loadImage(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawFrame(ctx: CanvasRenderingContext2D, p: Palette, bgOverride?: string) {
  ctx.fillStyle = bgOverride ?? p.surface;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = p.borderStrong;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);
}

function drawStepper(
  ctx: CanvasRenderingContext2D,
  p: Palette,
  logoImg: HTMLImageElement | null,
  activeStep: number
) {
  const lx = 76;
  const cy = 96;
  if (logoImg) {
    ctx.save();
    roundRect(ctx, lx, cy - 22, 44, 44, 10);
    ctx.clip();
    ctx.drawImage(logoImg, lx, cy - 22, 44, 44);
    ctx.restore();
  }
  let x = lx + 62;
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "middle";
  STEPS.forEach((label, i) => {
    const tw = ctx.measureText(label).width + 32;
    const active = i === activeStep;
    if (active) {
      ctx.fillStyle = p.accent;
      roundRect(ctx, x, cy - 18, tw, 36, 18);
      ctx.fill();
      ctx.fillStyle = p.accentContrast;
    } else {
      ctx.fillStyle = p.textMuted;
    }
    ctx.fillText(label, x + 16, cy + 1);
    x += tw + 12;
  });
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  p: Palette,
  d: DeckExportData
) {
  const fy = H - 88;
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(76, fy - 36);
  ctx.lineTo(W - 76, fy - 36);
  ctx.stroke();

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = p.text;
  ctx.font = "600 28px system-ui, -apple-system, sans-serif";
  ctx.fillText("scripr.in", 76, fy);

  ctx.textAlign = "right";
  ctx.fillStyle = p.textMuted;
  ctx.font = "500 22px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`${d.symbol} · ${d.periodLabel}`, W - 76, fy);
  ctx.textAlign = "left";
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png", 1));
}

export async function renderAllDeckSlides(
  d: DeckExportData
): Promise<{ filename: string; blob: Blob }[]> {
  const p = getPalette(d.dark);
  const logoImg = await loadImage(d.logoUrl);
  const results: { filename: string; blob: Blob }[] = [];

  const makeCanvas = () => {
    const c = document.createElement("canvas");
    c.width = W * SCALE;
    c.height = H * SCALE;
    const ctx = c.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable");
    }
    ctx.scale(SCALE, SCALE);
    return { c, ctx };
  };

  // SLIDE 1: HOOK
  {
    const { c, ctx } = makeCanvas();
    drawFrame(ctx, p);
    ctx.fillStyle = p.text;
    ctx.font = "600 32px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("scripr.in", 76, 108);

    // Logo
    const lSize = 112;
    if (logoImg) {
      ctx.save();
      roundRect(ctx, (W - lSize) / 2, 230, lSize, lSize, 22);
      ctx.clip();
      ctx.drawImage(logoImg, (W - lSize) / 2, 230, lSize, lSize);
      ctx.restore();
    }

    // Headline (kept strictly to 2 crisp balanced lines)
    ctx.fillStyle = p.text;
    ctx.font = "700 58px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    const line1 = `Is ${d.shortName} cheap or`;
    ctx.fillText(line1, W / 2, 446);
    const prefix = "expensive at ";
    ctx.font = "700 58px system-ui, -apple-system, sans-serif";
    const prefW = ctx.measureText(prefix).width;
    ctx.font = "700 56px ui-monospace, SFMono-Regular, Menlo, monospace";
    const priceW = ctx.measureText(d.estPriceText).width + 36;
    ctx.font = "700 58px system-ui, -apple-system, sans-serif";
    const qW = ctx.measureText("?").width;
    const totalW = prefW + priceW + qW + 10;
    const startX = (W - totalW) / 2;
    ctx.textAlign = "left";
    ctx.fillStyle = p.text;
    ctx.fillText(prefix, startX, 530);
    ctx.fillStyle = p.accent;
    roundRect(ctx, startX + prefW, 476, priceW, 70, 12);
    ctx.fill();
    ctx.fillStyle = p.accentContrast;
    ctx.font = "700 56px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(d.estPriceText, startX + prefW + 18, 530);
    ctx.fillStyle = p.text;
    ctx.font = "700 58px system-ui, -apple-system, sans-serif";
    ctx.fillText("?", startX + prefW + priceW + 8, 530);

    // Gridded 5Y line chart
    if (d.hookPts.length >= 2) {
      const gx = 76;
      const gy = 840;
      const gw = W - 152;
      const gh = 300;
      const hMin = Math.min(...d.hookPts);
      const hMax = Math.max(...d.hookPts);
      const hMid = (hMin + hMax) / 2;
      const est = (v: number) => {
        const s = v >= 10000 ? 100 : v >= 1000 ? 50 : v >= 100 ? 10 : 5;
        return `₹${(Math.floor(v / s) * s).toLocaleString("en-IN")}`;
      };
      ctx.font = "500 22px ui-monospace, SFMono-Regular, Menlo, monospace";
      [
        { y: gy + 16, v: hMax },
        { y: gy + gh / 2, v: hMid },
        { y: gy + gh - 16, v: hMin },
      ].forEach((t) => {
        ctx.strokeStyle = p.border;
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(gx + 130, t.y);
        ctx.lineTo(gx + gw, t.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = p.textMuted;
        ctx.fillText(est(t.v), gx, t.y + 7);
      });
      drawSmoothLine(
        ctx,
        d.hookPts,
        gx + 138,
        gy + 16,
        gw - 138,
        gh - 32,
        d.hookPositive ? p.bull : p.bear,
        6,
        true
      );
    }

    // Bottom row
    ctx.font = "700 28px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = d.hookPositive ? p.bull : p.bear;
    ctx.fillText(d.hookReturnText, 76, H - 90);
    const rw = ctx.measureText(d.hookReturnText).width;
    ctx.fillStyle = p.textMuted;
    ctx.font = "500 28px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(` over ${d.yearsSpan}Y`, 76 + rw, H - 90);

    ctx.textAlign = "right";
    ctx.fillText("Swipe →", W - 76, H - 90);
    ctx.textAlign = "left";

    const b = await toBlob(c);
    if (b) results.push({ filename: `${d.symbol}-01-hook.png`, blob: b });
  }

  // SLIDE 2: OVERVIEW
  {
    const { c, ctx } = makeCanvas();
    drawFrame(ctx, p);
    drawStepper(ctx, p, logoImg, 0);

    let y = 210;
    ctx.fillStyle = p.text;
    ctx.font = "700 68px system-ui, -apple-system, sans-serif";
    ctx.fillText("Overview", 76, y);
    y += 44;

    ctx.fillStyle = p.elevated;
    roundRect(ctx, 76, y, W - 152, 200, 20);
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = p.textMuted;
    ctx.font = "600 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`WHAT DOES ${d.shortName.toUpperCase()} DO?`, 112, y + 52);

    ctx.fillStyle = p.textSec;
    ctx.font = "400 30px system-ui, -apple-system, sans-serif";
    const hLines = wrapText(ctx, d.hook, W - 224, 3);
    hLines.forEach((ln, idx) => ctx.fillText(ln, 112, y + 102 + idx * 40));

    y += 242;
    const cols = 2;
    const gx = 24;
    const gy = 24;
    const bw = (W - 152 - gx) / cols;
    const bh = 180;
    d.metrics.slice(0, 6).forEach((m, i) => {
      const bx = 76 + (i % cols) * (bw + gx);
      const by = y + Math.floor(i / cols) * (bh + gy);
      ctx.fillStyle = p.elevated;
      roundRect(ctx, bx, by, bw, bh, 20);
      ctx.fill();
      ctx.strokeStyle = p.border;
      ctx.stroke();

      ctx.fillStyle = p.textMuted;
      ctx.font = "600 22px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(m.label.toUpperCase(), bx + 32, by + 62);

      ctx.fillStyle =
        m.tone === "bull" ? p.bull : m.tone === "bear" ? p.bear : p.text;
      ctx.font = "700 48px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(m.value, bx + 32, by + 132);
    });

    drawFooter(ctx, p, d);
    const b = await toBlob(c);
    if (b) results.push({ filename: `${d.symbol}-02-overview.png`, blob: b });
  }

  // SLIDE 3: WHERE REVENUE GOES?
  {
    const { c, ctx } = makeCanvas();
    drawFrame(ctx, p);
    drawStepper(ctx, p, logoImg, 1);

    ctx.fillStyle = p.text;
    ctx.font = "700 62px system-ui, -apple-system, sans-serif";
    ctx.fillText("Where revenue goes?", 76, 210);
    ctx.fillStyle = p.textMuted;
    ctx.font = "500 26px system-ui, -apple-system, sans-serif";
    ctx.fillText(`Total Revenue Split (${d.periodLabel})`, 76, 258);

    if (d.revenueSplit && d.revenueSplit.segments.length > 0) {
      const topSegs = d.revenueSplit.segments.filter((s) => s.key !== "profit");
      const profitSeg = d.revenueSplit.segments.find((s) => s.key === "profit");
      const bx = 76;
      const bw = 280;
      let by = 320;
      const totalBarH = 740;
      const profitH = profitSeg ? Math.max(120, Math.round((profitSeg.pct / 100) * totalBarH)) : 0;
      const topH = totalBarH - profitH - (profitSeg ? 20 : 0);

      if (topSegs.length > 0) {
        const sumTop = topSegs.reduce((a, s) => a + s.flexGrow, 0) || 1;
        topSegs.forEach((seg, idx) => {
          const sh = Math.max(54, (seg.flexGrow / sumTop) * (topH - (topSegs.length - 1) * 4));
          ctx.fillStyle = seg.color;
          ctx.beginPath();
          const tr = idx === 0 ? 24 : 0;
          ctx.moveTo(bx + tr, by);
          ctx.lineTo(bx + bw - tr, by);
          ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + tr);
          ctx.lineTo(bx + bw, by + sh);
          ctx.lineTo(bx, by + sh);
          ctx.lineTo(bx, by + tr);
          ctx.quadraticCurveTo(bx, by, bx + tr, by);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = seg.textHex;
          ctx.font = "700 32px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`${seg.pct.toFixed(1)}%`, bx + bw / 2, by + sh / 2);
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
          by += sh + 4;
        });
      }

      if (profitSeg) {
        by += 16;
        ctx.fillStyle = profitSeg.color;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + bw, by);
        ctx.lineTo(bx + bw, by + profitH - 24);
        ctx.quadraticCurveTo(bx + bw, by + profitH, bx + bw - 24, by + profitH);
        ctx.lineTo(bx + 24, by + profitH);
        ctx.quadraticCurveTo(bx, by + profitH, bx, by + profitH - 24);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = p.text;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = profitSeg.textHex;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "700 36px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(`${profitSeg.pct.toFixed(1)}%`, bx + bw / 2, by + profitH / 2 - 14);
        ctx.font = "700 24px system-ui, -apple-system, sans-serif";
        ctx.fillText("Remains", bx + bw / 2, by + profitH / 2 + 22);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      }

      // Labels column
      const lx = bx + bw + 60;
      let ly = 430;
      d.revenueSplit.segments.forEach((seg) => {
        ctx.fillStyle = seg.color;
        roundRect(ctx, lx, ly - 18, 22, 22, 5);
        ctx.fill();
        ctx.fillStyle = p.text;
        ctx.font = "600 30px system-ui, -apple-system, sans-serif";
        ctx.fillText(seg.label, lx + 38, ly + 2);
        ly += 86;
      });
    }

    drawFooter(ctx, p, d);
    const b = await toBlob(c);
    if (b) results.push({ filename: `${d.symbol}-03-revenue-split.png`, blob: b });
  }

  // SLIDE 4: PHASE
  {
    const { c, ctx } = makeCanvas();
    drawFrame(ctx, p);
    drawStepper(ctx, p, logoImg, 2);

    const bw = (W - 152 - 28) / 2;
    const drawMetricCard = (
      x: number,
      title: string,
      yes: boolean,
      val: string,
      pts: number[],
      sub: string
    ) => {
      const y = 190;
      const h = 380;
      ctx.fillStyle = p.elevated;
      roundRect(ctx, x, y, bw, h, 22);
      ctx.fill();
      ctx.strokeStyle = p.border;
      ctx.stroke();

      ctx.fillStyle = p.textMuted;
      ctx.font = "600 22px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(title.toUpperCase(), x + 32, y + 54);

      const badge = yes ? "YES" : "NO";
      ctx.fillStyle = yes ? p.bull : p.bear;
      roundRect(ctx, x + bw - 108, y + 26, 76, 38, 19);
      ctx.fill();
      ctx.fillStyle = "#09090b";
      ctx.font = "700 20px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.fillText(badge, x + bw - 70, y + 52);
      ctx.textAlign = "left";

      ctx.fillStyle = p.text;
      ctx.font = "700 44px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(val, x + 32, y + 118);

      if (pts.length >= 2) {
        drawSmoothLine(
          ctx,
          pts,
          x + 32,
          y + 160,
          bw - 64,
          130,
          yes ? p.bull : p.bear,
          5.5,
          true
        );
      }

      ctx.fillStyle = p.textMuted;
      ctx.font = "500 22px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(sub, x + 32, y + 344);
    };

    drawMetricCard(76, "Growing?", d.isGrowing, d.latestRevText, d.revPts, d.revGrowthText);
    drawMetricCard(
      76 + bw + 28,
      "Profitable?",
      d.isProfitable,
      d.latestProfitText,
      d.profitPts,
      d.profitSubText
    );

    // Lifecycle Phase Rail Card
    const py = 610;
    const ph = 490;
    ctx.fillStyle = p.elevated;
    roundRect(ctx, 76, py, W - 152, ph, 24);
    ctx.fill();
    ctx.strokeStyle = p.borderStrong;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = p.textMuted;
    ctx.font = "600 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("LIFECYCLE PHASE", 116, py + 62);

    ctx.fillStyle = p.accent;
    roundRect(ctx, W - 296, py + 32, 180, 44, 22);
    ctx.fill();
    ctx.fillStyle = p.accentContrast;
    ctx.font = "700 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`Phase ${d.phaseNum} of 5`, W - 206, py + 61);
    ctx.textAlign = "left";

    ctx.fillStyle = p.text;
    ctx.font = "700 58px system-ui, -apple-system, sans-serif";
    ctx.fillText(d.phaseName, 116, py + 150);

    ctx.fillStyle = p.textSec;
    ctx.font = "400 28px system-ui, -apple-system, sans-serif";
    const sLines = wrapText(ctx, d.phaseSummary, W - 232, 2);
    sLines.forEach((ln, idx) => ctx.fillText(ln, 116, py + 206 + idx * 38));

    // 5-step connected rail
    const railY = py + 350;
    const railW = W - 260;
    const stepW = railW / 4;
    ctx.strokeStyle = p.borderStrong;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(130, railY);
    ctx.lineTo(130 + railW, railY);
    ctx.stroke();

    PHASE_NAMES.forEach((name, idx) => {
      const cx = 130 + idx * stepW;
      const num = idx + 1;
      const active = num === d.phaseNum;
      const done = num < d.phaseNum;
      ctx.beginPath();
      ctx.arc(cx, railY, active ? 30 : 22, 0, Math.PI * 2);
      ctx.fillStyle = active ? p.accent : done ? p.textSec : p.surface;
      ctx.fill();
      ctx.strokeStyle = active ? p.accent : p.borderStrong;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = active ? p.accentContrast : done ? p.surface : p.textMuted;
      ctx.font = "700 24px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(num), cx, railY + 1);

      ctx.fillStyle = active ? p.text : p.textMuted;
      ctx.font = active
        ? "700 24px system-ui, -apple-system, sans-serif"
        : "500 22px system-ui, -apple-system, sans-serif";
      ctx.fillText(name, cx, railY + 62);
    });
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    drawFooter(ctx, p, d);
    const b = await toBlob(c);
    if (b) results.push({ filename: `${d.symbol}-04-phase.png`, blob: b });
  }

  // SLIDE 5: SAFETY & OWNERSHIP
  {
    const { c, ctx } = makeCanvas();
    drawFrame(ctx, p);
    drawStepper(ctx, p, logoImg, 3);

    let y = 250;
    ctx.fillStyle = p.text;
    ctx.font = "700 50px system-ui, -apple-system, sans-serif";
    ctx.fillText("Debt to Equity", 76, y);
    if (d.deRatioText) {
      ctx.textAlign = "right";
      ctx.fillStyle = p.textSec;
      ctx.font = "700 30px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(`D/E ${d.deRatioText}`, W - 76, y);
      ctx.textAlign = "left";
    }

    y += 40;
    if (d.equityPct !== null && d.debtPct !== null) {
      const ew = ((d.equityPct / 100) * (W - 156));
      ctx.fillStyle = p.bull;
      roundRect(ctx, 76, y, Math.max(8, ew), 96, 14);
      ctx.fill();
      if (d.equityPct >= 16) {
        ctx.fillStyle = "#09090b";
        ctx.font = "700 34px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${d.equityPct.toFixed(0)}%`, 76 + ew / 2, y + 48);
      }
      ctx.fillStyle = p.bear;
      roundRect(ctx, 80 + ew, y, Math.max(8, W - 156 - ew), 96, 14);
      ctx.fill();
      if (d.debtPct >= 16) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 34px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${d.debtPct.toFixed(0)}%`, 80 + ew + (W - 156 - ew) / 2, y + 48);
      }
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = p.textMuted;
      ctx.font = "500 24px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(`Equity (${d.equityText})`, 76, y + 138);
      ctx.textAlign = "right";
      ctx.fillText(`Debt (${d.debtText})`, W - 76, y + 138);
      ctx.textAlign = "left";
    }

    y = 620;
    ctx.strokeStyle = p.border;
    ctx.beginPath();
    ctx.moveTo(76, y - 60);
    ctx.lineTo(W - 76, y - 60);
    ctx.stroke();

    ctx.fillStyle = p.text;
    ctx.font = "700 50px system-ui, -apple-system, sans-serif";
    ctx.fillText("Who owns it?", 76, y);
    y += 40;
    if (d.ownership.length > 0) {
      let ox = 76;
      const tot = d.ownership.reduce((a, b) => a + b.pct, 0) || 100;
      const usable = W - 152 - (d.ownership.length - 1) * 4;
      d.ownership.forEach((o) => {
        const sw = Math.max(6, (o.pct / tot) * usable);
        ctx.fillStyle =
          o.label === "Promoters"
            ? p.text
            : o.label === "DIIs"
              ? "#60a5fa"
              : o.label === "FIIs"
                ? p.bull
                : o.label === "Govt"
                  ? "#c89f54"
                  : p.textMuted;
        roundRect(ctx, ox, y, sw, 48, 8);
        ctx.fill();
        ox += sw + 4;
      });

      y += 110;
      d.ownership.forEach((o, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const rx = 76 + col * ((W - 152) / 2 + 24);
        const ry = y + row * 68;
        const colHex =
          o.label === "Promoters"
            ? p.text
            : o.label === "DIIs"
              ? "#60a5fa"
              : o.label === "FIIs"
                ? p.bull
                : o.label === "Govt"
                  ? "#c89f54"
                  : p.textMuted;
        ctx.fillStyle = colHex;
        roundRect(ctx, rx, ry - 16, 18, 18, 4);
        ctx.fill();
        ctx.fillStyle = p.textSec;
        ctx.font = "500 28px system-ui, -apple-system, sans-serif";
        ctx.fillText(o.label, rx + 30, ry + 2);
        ctx.fillStyle = p.text;
        ctx.font = "700 28px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(`${o.pct.toFixed(1)}%`, rx + 220, ry + 2);
      });
    }

    drawFooter(ctx, p, d);
    const b = await toBlob(c);
    if (b) results.push({ filename: `${d.symbol}-05-safety.png`, blob: b });
  }

  // SLIDE 6: VALUATION
  {
    const { c, ctx } = makeCanvas();
    drawFrame(ctx, p);
    drawStepper(ctx, p, logoImg, 4);

    ctx.fillStyle = p.text;
    ctx.font = "700 68px system-ui, -apple-system, sans-serif";
    ctx.fillText("Valuation", 76, 260);

    ctx.fillStyle = p.textMuted;
    ctx.font = "500 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Current ${d.valMetricName}: ${d.valMultipleText} vs median ${d.valMedianText}`,
      76,
      320
    );

    // Gauge card
    const gy = 390;
    ctx.fillStyle = p.elevated;
    roundRect(ctx, 76, gy, W - 152, 320, 24);
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.stroke();

    ctx.fillStyle = p.textSec;
    ctx.font = "700 28px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`Now ${d.priceText}`, 116, gy + 72);

    ctx.font = "700 24px ui-monospace, SFMono-Regular, Menlo, monospace";
    const vw = ctx.measureText(d.valLabel).width + 48;
    ctx.fillStyle = p.accent;
    roundRect(ctx, W - 116 - vw, gy + 42, vw, 48, 24);
    ctx.fill();
    ctx.fillStyle = p.accentContrast;
    ctx.textAlign = "center";
    ctx.fillText(d.valLabel, W - 116 - vw / 2, gy + 74);
    ctx.textAlign = "left";

    const barX = 116;
    const barW = W - 232;
    const barY = gy + 148;
    const cols4 = ["#52c97a", "#a3e635", "#eab308", "#ef4444"];
    cols4.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(barX + i * (barW / 4), barY, barW / 4, 44);
    });
    const markerX = barX + (Math.max(4, Math.min(96, d.valPct)) / 100) * barW;
    ctx.fillStyle = p.text;
    roundRect(ctx, markerX - 4, barY - 14, 8, 72, 4);
    ctx.fill();

    ctx.fillStyle = p.textMuted;
    ctx.font = "600 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ["Cheap", "Fair", "Rich", "Pricey"].forEach((lbl, i) => {
      ctx.fillText(lbl, barX + i * (barW / 4) + barW / 8, barY + 90);
    });
    ctx.textAlign = "left";

    // 52W Low / High
    const hw = (W - 152 - 28) / 2;
    const hy = 760;
    [
      { label: "52W LOW", val: d.low52, x: 76 },
      { label: "52W HIGH", val: d.high52, x: 76 + hw + 28 },
    ].forEach((item) => {
      ctx.fillStyle = p.elevated;
      roundRect(ctx, item.x, hy, hw, 180, 20);
      ctx.fill();
      ctx.strokeStyle = p.border;
      ctx.stroke();
      ctx.fillStyle = p.textMuted;
      ctx.font = "600 22px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(item.label, item.x + 36, hy + 64);
      ctx.fillStyle = p.text;
      ctx.font = "700 44px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(item.val, item.x + 36, hy + 130);
    });

    drawFooter(ctx, p, d);
    const b = await toBlob(c);
    if (b) results.push({ filename: `${d.symbol}-06-valuation.png`, blob: b });
  }

  // SLIDE 7: CTA
  {
    const { c, ctx } = makeCanvas();
    drawFrame(ctx, p, p.bg);

    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = p.text;
    ctx.font = "600 48px system-ui, -apple-system, sans-serif";
    ctx.fillText("scripr.in", 84, 130);

    ctx.fillStyle = p.text;
    ctx.font = "700 88px system-ui, -apple-system, sans-serif";
    ctx.fillText("Read any stock", 84, 480);
    ctx.fillStyle = p.textMuted;
    ctx.fillText("in 60 seconds.", 84, 580);
    ctx.fillStyle = p.text;
    ctx.fillText("Free.", 84, 680);

    const ctaText = `scripr.in/stock/${d.symbol}  →`;
    ctx.font = "700 32px system-ui, -apple-system, sans-serif";
    const btnW = ctx.measureText(ctaText).width + 80;
    ctx.fillStyle = p.accent;
    roundRect(ctx, 84, 790, btnW, 84, 42);
    ctx.fill();
    ctx.fillStyle = p.accentContrast;
    ctx.textBaseline = "middle";
    ctx.fillText(ctaText, 124, 832);
    ctx.textBaseline = "alphabetic";

    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(84, H - 154);
    ctx.lineTo(W - 84, H - 154);
    ctx.stroke();

    ctx.fillStyle = p.textSec;
    ctx.font = "600 26px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("Bookmark it for your next stock check.", 84, H - 108);

    ctx.fillStyle = p.textMuted;
    ctx.font = "400 21px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      "Personal study notes only · Not SEBI-registered investment advice.",
      84,
      H - 68
    );

    const b = await toBlob(c);
    if (b) results.push({ filename: `${d.symbol}-07-cta.png`, blob: b });
  }

  return results;
}
