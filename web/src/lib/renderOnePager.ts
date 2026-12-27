import type { RevenueSplitResult } from "./revenueSplit";

export interface OnePagerData {
  symbol: string;
  shortName: string;
  industry: string;
  priceText: string;
  mcapText: string;
  hook: string;
  valuationLabel: string | null;
  valuationTone: "bull" | "info" | "warn" | "bear" | null;
  periodLabel: string;
  isFinancial: boolean;
  logoUrl: string | null;
  metrics: { label: string; value: string; tone?: "bull" | "bear" | "muted" }[];
  revenueSplit: RevenueSplitResult | null;
  equityPct: number | null;
  debtPct: number | null;
  deRatioText: string | null;
  ownership: { label: string; pct: number; color: string }[];
  sparkPoints: number[];
  sparkPositive: boolean;
  sparkChangeText: string | null;
}

const W = 1080;
const H = 1350;
const SCALE = 2;

function roundRectPath(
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
        lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,;:\s]+$/, "") + "…";
        return lines;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawToneColor(tone: OnePagerData["valuationTone"]): string {
  switch (tone) {
    case "bull":
      return "#52c97a";
    case "warn":
      return "#eab308";
    case "bear":
      return "#ef4444";
    default:
      return "#a1a1aa";
  }
}

export async function renderOnePagerBlob(data: OnePagerData): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.scale(SCALE, SCALE);

  // Background — deep editorial obsidian
  ctx.fillStyle = "#09090b";
  ctx.fillRect(0, 0, W, H);

  // Subtle top-right glow
  const glow = ctx.createRadialGradient(W - 140, 80, 20, W - 140, 80, 560);
  glow.addColorStop(0, "rgba(255, 255, 255, 0.06)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  const pad = 44;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 24);
  ctx.stroke();

  const lx = 84;
  const rx = W - 84;
  const cw = rx - lx;

  // === TOP ROW: Brand & Period ===
  let y = 94;
  ctx.fillStyle = "#a1a1aa";
  ctx.font = "600 18px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textBaseline = "middle";
  ctx.fillText("SCRIPR.IN  ·  ONE-PAGER SNAPSHOT", lx, y);

  ctx.textAlign = "right";
  ctx.fillStyle = "#71717a";
  ctx.fillText(data.periodLabel.toUpperCase(), rx, y);
  ctx.textAlign = "left";

  // === HEADER: Logo + Name + Price/Cap ===
  y = 148;
  const logoSize = 76;
  ctx.fillStyle = "#18181b";
  roundRectPath(ctx, lx, y, logoSize, logoSize, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.stroke();

  if (data.logoUrl) {
    const img = await loadImage(data.logoUrl);
    if (img) {
      ctx.save();
      roundRectPath(ctx, lx + 4, y + 4, logoSize - 8, logoSize - 8, 12);
      ctx.clip();
      ctx.drawImage(img, lx + 6, y + 6, logoSize - 12, logoSize - 12);
      ctx.restore();
    } else {
      ctx.fillStyle = "#f4f4f5";
      ctx.font = "700 26px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(data.symbol.slice(0, 2), lx + logoSize / 2, y + logoSize / 2 + 1);
      ctx.textAlign = "left";
    }
  }

  ctx.fillStyle = "#fafafa";
  ctx.font = "700 42px system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(data.shortName, lx + logoSize + 22, y + 36);

  ctx.fillStyle = "#a1a1aa";
  ctx.font = "500 20px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`${data.symbol}  ·  ${data.industry}`, lx + logoSize + 22, y + 68);

  // Price & MCap right side
  ctx.textAlign = "right";
  ctx.fillStyle = "#fafafa";
  ctx.font = "700 38px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(data.priceText, rx, y + 36);
  ctx.fillStyle = "#a1a1aa";
  ctx.font = "500 18px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`Mkt Cap ${data.mcapText}`, rx, y + 68);
  ctx.textAlign = "left";

  // === 1-LINE HOOK ===
  y = 266;
  ctx.fillStyle = "#d4d4d8";
  ctx.font = "400 24px system-ui, -apple-system, sans-serif";
  const hookLines = wrapText(ctx, data.hook, cw, 2);
  for (const line of hookLines) {
    ctx.fillText(line, lx, y);
    y += 33;
  }

  // Divider
  y = Math.max(y + 12, 336);
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.beginPath();
  ctx.moveTo(lx, y);
  ctx.lineTo(rx, y);
  ctx.stroke();

  // === 2x3 CORE METRICS GRID ===
  y += 28;
  const cols = 3;
  const gapX = 16;
  const gapY = 16;
  const boxW = (cw - gapX * (cols - 1)) / cols;
  const boxH = 104;

  data.metrics.slice(0, 6).forEach((m, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const bx = lx + col * (boxW + gapX);
    const by = y + row * (boxH + gapY);

    ctx.fillStyle = "#121215";
    roundRectPath(ctx, bx, by, boxW, boxH, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.09)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#71717a";
    ctx.font = "500 17px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(m.label.toUpperCase(), bx + 20, by + 36);

    ctx.fillStyle =
      m.tone === "bull"
        ? "#52c97a"
        : m.tone === "bear"
          ? "#f87171"
          : "#fafafa";
    ctx.font = "700 32px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(m.value, bx + 20, by + 80);
  });

  y += boxH * 2 + gapY + 38;

  // === WHERE REVENUE GOES? (Horizontal Stacked Bar) ===
  if (data.revenueSplit && data.revenueSplit.segments.length > 0) {
    ctx.fillStyle = "#fafafa";
    ctx.font = "600 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("Where revenue goes?", lx, y);

    ctx.textAlign = "right";
    ctx.fillStyle = "#71717a";
    ctx.font = "500 17px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("Total Revenue Split (100%)", rx, y);
    ctx.textAlign = "left";

    y += 20;
    const barH = 54;
    const segs = data.revenueSplit.segments;
    const totalW = cw - (segs.length - 1) * 3;
    let cx = lx;
    segs.forEach((seg, idx) => {
      const sw = Math.max(8, (seg.pct / 100) * totalW);
      const isProfit = seg.key === "profit";
      ctx.fillStyle = seg.color;
      roundRectPath(
        ctx,
        cx,
        y,
        idx === segs.length - 1 ? Math.max(8, rx - cx) : sw,
        barH,
        6
      );
      ctx.fill();
      if (isProfit) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (sw >= 66) {
        ctx.fillStyle = seg.textHex;
        ctx.font = "700 19px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${seg.pct.toFixed(1)}%`, cx + sw / 2, y + barH / 2 + 1);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      }
      cx += sw + 3;
    });

    y += barH + 26;
    // Compact legend (up to 4 items per row)
    let legX = lx;
    ctx.font = "500 16px system-ui, -apple-system, sans-serif";
    for (const seg of segs) {
      const txt = `${seg.label} ${seg.pct.toFixed(1)}%`;
      const tw = ctx.measureText(txt).width + 34;
      if (legX + tw > rx) {
        legX = lx;
        y += 28;
      }
      ctx.fillStyle = seg.color;
      roundRectPath(ctx, legX, y - 11, 12, 12, 3);
      ctx.fill();
      ctx.fillStyle = "#d4d4d8";
      ctx.fillText(txt, legX + 18, y);
      legX += tw + 10;
    }
    y += 42;
  }

  // === TWO-COL: DEBT TO EQUITY & OWNERSHIP ===
  const halfGap = 28;
  const halfW = (cw - halfGap) / 2;

  // Left: Debt to Equity
  ctx.fillStyle = "#fafafa";
  ctx.font = "600 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("Debt to Equity", lx, y);
  if (data.deRatioText) {
    ctx.textAlign = "right";
    ctx.fillStyle = "#a1a1aa";
    ctx.font = "600 17px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`D/E ${data.deRatioText}`, lx + halfW, y);
    ctx.textAlign = "left";
  }

  const miniBarY = y + 18;
  const miniBarH = 38;
  if (data.equityPct !== null && data.debtPct !== null) {
    const eqW = (data.equityPct / 100) * (halfW - 2);
    const dbW = halfW - 2 - eqW;
    ctx.fillStyle = "#52c97a";
    roundRectPath(ctx, lx, miniBarY, Math.max(4, eqW), miniBarH, 6);
    ctx.fill();
    if (eqW >= 60) {
      ctx.fillStyle = "#0c0c0e";
      ctx.font = "700 17px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${data.equityPct.toFixed(0)}%`, lx + eqW / 2, miniBarY + miniBarH / 2 + 1);
    }
    ctx.fillStyle = "#ef4444";
    roundRectPath(ctx, lx + eqW + 2, miniBarY, Math.max(4, dbW), miniBarH, 6);
    ctx.fill();
    if (dbW >= 60) {
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 17px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${data.debtPct.toFixed(0)}%`, lx + eqW + 2 + dbW / 2, miniBarY + miniBarH / 2 + 1);
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#a1a1aa";
    ctx.font = "500 15px system-ui, -apple-system, sans-serif";
    ctx.fillText("Equity", lx, miniBarY + miniBarH + 22);
    ctx.textAlign = "right";
    ctx.fillText("Debt", lx + halfW, miniBarY + miniBarH + 22);
    ctx.textAlign = "left";
  }

  // Right: Ownership
  const ox = lx + halfW + halfGap;
  ctx.fillStyle = "#fafafa";
  ctx.font = "600 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("Who owns it?", ox, y);

  if (data.ownership.length > 0) {
    let curX = ox;
    const owTotal = data.ownership.reduce((a, b) => a + b.pct, 0) || 100;
    const usable = halfW - (data.ownership.length - 1) * 2;
    for (const o of data.ownership) {
      const segW = Math.max(3, (o.pct / owTotal) * usable);
      ctx.fillStyle = o.color;
      roundRectPath(ctx, curX, miniBarY, segW, miniBarH, 5);
      ctx.fill();
      curX += segW + 2;
    }
    ctx.fillStyle = "#a1a1aa";
    ctx.font = "500 14px ui-monospace, SFMono-Regular, Menlo, monospace";
    const summary = data.ownership
      .slice(0, 3)
      .map((o) => `${o.label} ${o.pct.toFixed(0)}%`)
      .join(" · ");
    ctx.fillText(summary, ox, miniBarY + miniBarH + 22);
  }

  y = miniBarY + miniBarH + 62;

  // === 1Y PRICE SPARKLINE ===
  if (data.sparkPoints.length >= 2) {
    const boxTop = y;
    const boxHeight = 160;
    ctx.fillStyle = "#121215";
    roundRectPath(ctx, lx, boxTop, cw, boxHeight, 16);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.stroke();

    ctx.fillStyle = "#a1a1aa";
    ctx.font = "500 16px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("1Y PRICE TREND", lx + 24, boxTop + 32);

    if (data.sparkChangeText) {
      ctx.textAlign = "right";
      ctx.fillStyle = data.sparkPositive ? "#52c97a" : "#f87171";
      ctx.font = "700 20px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(data.sparkChangeText, rx - 24, boxTop + 34);
      ctx.textAlign = "left";
    }

    const pts = data.sparkPoints;
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = max - min || 1;
    const sx = lx + 24;
    const sy = boxTop + 56;
    const sw = cw - 48;
    const sh = boxHeight - 78;

    const strokeCol = data.sparkPositive ? "#52c97a" : "#f87171";
    ctx.beginPath();
    pts.forEach((v, i) => {
      const px = sx + (i / (pts.length - 1)) * sw;
      const py = sy + sh - ((v - min) / span) * sh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    // Subtle valuation pill top center of sparkline box
    if (data.valuationLabel) {
      ctx.fillStyle = drawToneColor(data.valuationTone);
      ctx.font = "600 16px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.fillText(data.valuationLabel.toUpperCase(), lx + cw / 2, boxTop + 32);
      ctx.textAlign = "left";
    }
  }

  // === FOOTER WATERMARK ===
  const fy = H - 82;
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.beginPath();
  ctx.moveTo(lx, fy - 34);
  ctx.lineTo(rx, fy - 34);
  ctx.stroke();

  ctx.fillStyle = "#fafafa";
  ctx.font = "700 22px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`scripr.in/stock/${data.symbol}`, lx, fy);

  ctx.textAlign = "right";
  ctx.fillStyle = "#71717a";
  ctx.font = "400 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("Educational snapshot · Not investment advice", rx, fy);
  ctx.textAlign = "left";

  return new Promise((resolve) =>
    canvas.toBlob((blob) => resolve(blob), "image/png", 1)
  );
}
