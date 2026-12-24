import { getStockLogo } from "./logos";
import { SEBI_DISCLAIMER, STUDY_LENS_META, type StudyLens } from "./story";

export interface OpinionCardRenderInput {
  symbol: string;
  companyName: string;
  priceText: string;
  marketCapText: string;
  logoUrl?: string | null;
  artUrl?: string | null;
  lens: StudyLens | null;
  note: string;
  highlight?: string | null;
  quickTakes: { label: string; value: string }[];
  facts: { label: string; value: string }[];
  sparkline: number[];
  handle?: string;
  dateText?: string;
}

const CARD_W = 2400;
const CARD_H = 1350;

const LENS_STYLES: Record<
  StudyLens | "neutral",
  { label: string; fg: string; bg: string; border: string; glow: string }
> = {
  studying: {
    label: STUDY_LENS_META.studying.label.toUpperCase(),
    fg: "#34D399",
    bg: "rgba(52, 211, 153, 0.14)",
    border: "rgba(52, 211, 153, 0.48)",
    glow: "rgba(52, 211, 153, 0.22)",
  },
  watching: {
    label: STUDY_LENS_META.watching.label.toUpperCase(),
    fg: "#FBBF24",
    bg: "rgba(251, 191, 36, 0.14)",
    border: "rgba(251, 191, 36, 0.48)",
    glow: "rgba(251, 191, 36, 0.20)",
  },
  passing: {
    label: STUDY_LENS_META.passing.label.toUpperCase(),
    fg: "#FB7185",
    bg: "rgba(251, 113, 133, 0.14)",
    border: "rgba(251, 113, 133, 0.48)",
    glow: "rgba(251, 113, 133, 0.20)",
  },
  neutral: {
    label: "STUDY NOTE",
    fg: "#DDD4FF",
    bg: "rgba(221, 212, 255, 0.12)",
    border: "rgba(221, 212, 255, 0.36)",
    glow: "rgba(221, 212, 255, 0.14)",
  },
};

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImageSafe(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const isExternal = /^https?:\/\//i.test(url) && typeof window !== "undefined" && !url.startsWith(window.location.origin);
    if (isExternal) {
      img.crossOrigin = "anonymous";
    }
    const timer = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function wrapLinesWithOffsets(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): { line: string; start: number; end: number }[] {
  const clean = text.trim().replace(/\s+/g, " ");
  if (!clean) return [];

  const tokens: { word: string; start: number; end: number }[] = [];
  const regex = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(clean)) !== null) {
    tokens.push({ word: m[0], start: m.index, end: m.index + m[0].length });
  }

  const lines: { line: string; start: number; end: number }[] = [];
  let currentText = "";
  let lineStart = 0;
  let lineEnd = 0;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const candidate = currentText ? `${currentText} ${tok.word}` : tok.word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      if (!currentText) lineStart = tok.start;
      currentText = candidate;
      lineEnd = tok.end;
    } else {
      if (currentText) {
        lines.push({ line: currentText, start: lineStart, end: lineEnd });
      }
      if (lines.length === maxLines - 1) {
        const rest = clean.slice(tok.start);
        let truncated = rest;
        while (truncated.length > 0 && ctx.measureText(`${truncated}…`).width > maxWidth) {
          truncated = truncated.slice(0, -1).trimEnd();
        }
        const wasTruncated = truncated.length < rest.length;
        lines.push({
          line: wasTruncated ? `${truncated}…` : truncated,
          start: tok.start,
          end: tok.start + truncated.length,
        });
        return lines;
      }
      currentText = tok.word;
      lineStart = tok.start;
      lineEnd = tok.end;
    }
  }

  if (currentText) {
    lines.push({ line: currentText, start: lineStart, end: lineEnd });
  }
  return lines.slice(0, maxLines);
}

function drawAtlasMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  roundRectPath(ctx, 0, 0, size, size, size * 0.24);
  ctx.strokeStyle = "rgba(244, 244, 242, 0.28)";
  ctx.lineWidth = 2.4;
  ctx.stroke();

  const c = size / 2;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.26, 0, Math.PI * 2);
  ctx.strokeStyle = "#F4F4F2";
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(size * 0.25, c);
  ctx.quadraticCurveTo(c, size * 0.28, size * 0.75, c);
  ctx.strokeStyle = "rgba(244, 244, 242, 0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(c, c, size * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = "#F4F4F2";
  ctx.fill();
  ctx.restore();
}

function getMonogram(symbol: string, companyName: string): string {
  const cleanSym = symbol.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (cleanSym.length >= 2) return cleanSym.slice(0, 2);
  return (companyName.replace(/[^A-Za-z]/g, "").slice(0, 2) || "SA").toUpperCase();
}

async function buildOpinionCardCanvas(opts: OpinionCardRenderInput): Promise<HTMLCanvasElement> {
  if ("fonts" in document) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 900)),
      ]);
    } catch {
      // proceed with fallbacks
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  // 1. Solid opaque obsidian canvas (#0B0B0C) — clean for both JPEG and PNG
  ctx.fillStyle = "#0B0B0C";
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Subtle top studio ambient glow
  const topGlow = ctx.createRadialGradient(CARD_W * 0.28, -90, 120, CARD_W * 0.28, 0, 1450);
  topGlow.addColorStop(0, "rgba(221, 212, 255, 0.06)");
  topGlow.addColorStop(0.55, "rgba(255, 255, 255, 0.025)");
  topGlow.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Preload local artwork & stock logo in parallel
  const resolvedLogoUrl = opts.logoUrl ?? getStockLogo(opts.symbol);
  const [art, logoImg] = await Promise.all([
    opts.artUrl ? loadImageSafe(opts.artUrl) : Promise.resolve(null),
    resolvedLogoUrl ? loadImageSafe(resolvedLogoUrl) : Promise.resolve(null),
  ]);

  // Blended sector artwork on the right side
  if (art) {
    ctx.save();
    const targetX = CARD_W * 0.44;
    const targetW = CARD_W - targetX;
    const scale = Math.max(targetW / art.width, CARD_H / art.height);
    const drawW = art.width * scale;
    const drawH = art.height * scale;
    const drawX = targetX + (targetW - drawW) / 2;
    const drawY = (CARD_H - drawH) / 2;
    ctx.globalAlpha = 0.44;
    ctx.drawImage(art, drawX, drawY, drawW, drawH);
    ctx.restore();

    const fadeLeft = ctx.createLinearGradient(CARD_W * 0.4, 0, CARD_W * 0.92, 0);
    fadeLeft.addColorStop(0, "rgba(11, 11, 12, 1)");
    fadeLeft.addColorStop(0.38, "rgba(11, 11, 12, 0.84)");
    fadeLeft.addColorStop(0.78, "rgba(11, 11, 12, 0.48)");
    fadeLeft.addColorStop(1, "rgba(11, 11, 12, 0.62)");
    ctx.fillStyle = fadeLeft;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    const fadeBottom = ctx.createLinearGradient(0, CARD_H * 0.56, 0, CARD_H);
    fadeBottom.addColorStop(0, "rgba(11, 11, 12, 0)");
    fadeBottom.addColorStop(1, "rgba(11, 11, 12, 0.94)");
    ctx.fillStyle = fadeBottom;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    const fadeTop = ctx.createLinearGradient(0, 0, 0, 240);
    fadeTop.addColorStop(0, "rgba(11, 11, 12, 0.8)");
    fadeTop.addColorStop(1, "rgba(11, 11, 12, 0)");
    ctx.fillStyle = fadeTop;
    ctx.fillRect(0, 0, CARD_W, 240);
  }

  // 2. Crisp outer studio hairline border
  const inset = 44;
  roundRectPath(ctx, inset, inset, CARD_W - inset * 2, CARD_H - inset * 2, 34);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const padX = 112;

  // Top bar: StoicStock | @handle · date
  ctx.textBaseline = "middle";
  ctx.font = '600 25px "Inter Tight", "Libre Franklin", system-ui, sans-serif';
  ctx.fillStyle = "#F4F4F2";
  ctx.fillText("scripr.in", padX, 126);

  const dateStr =
    opts.dateText ||
    new Date().toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const handleStr = opts.handle ? `@${opts.handle.replace(/^@+/, "").trim()}` : "";
  const rightMeta = handleStr ? `${handleStr}  ·  ${dateStr}` : dateStr;
  ctx.font = '500 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#8E8E8A";
  ctx.textAlign = "right";
  ctx.fillText(rightMeta, CARD_W - padX, 126);
  ctx.textAlign = "left";

  // Top hairline divider
  ctx.beginPath();
  ctx.moveTo(padX, 180);
  ctx.lineTo(CARD_W - padX, 180);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 3. Study Lens pill (top right)
  const lStyle = LENS_STYLES[opts.lens ?? "neutral"];
  ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
  const lTextW = ctx.measureText(lStyle.label).width;
  const pillW = lTextW + 84;
  const pillH = 60;
  const pillX = CARD_W - padX - pillW;
  const pillY = 236;

  ctx.save();
  ctx.shadowColor = lStyle.glow;
  ctx.shadowBlur = 28;
  roundRectPath(ctx, pillX, pillY, pillW, pillH, 999);
  ctx.fillStyle = lStyle.bg;
  ctx.fill();
  ctx.restore();

  roundRectPath(ctx, pillX, pillY, pillW, pillH, 999);
  ctx.strokeStyle = lStyle.border;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(pillX + 30, pillY + pillH / 2, 7, 0, Math.PI * 2);
  ctx.fillStyle = lStyle.fg;
  ctx.fill();

  ctx.fillStyle = lStyle.fg;
  ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = "middle";
  ctx.fillText(lStyle.label, pillX + 52, pillY + pillH / 2 + 1);

  // 4. Local Logo Badge (112×112 px rounded white studio plate)
  const badgeSize = 112;
  const badgeX = padX;
  const badgeY = 228;

  if (logoImg) {
    ctx.save();
    roundRectPath(ctx, badgeX, badgeY, badgeSize, badgeSize, 22);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();

    const innerPad = 14;
    const avail = badgeSize - innerPad * 2;
    const iw = logoImg.naturalWidth || logoImg.width || avail;
    const ih = logoImg.naturalHeight || logoImg.height || avail;
    const fit = Math.min(avail / iw, avail / ih);
    const dw = iw * fit;
    const dh = ih * fit;
    ctx.drawImage(
      logoImg,
      badgeX + (badgeSize - dw) / 2,
      badgeY + (badgeSize - dh) / 2,
      dw,
      dh
    );
    ctx.restore();
  } else {
    roundRectPath(ctx, badgeX, badgeY, badgeSize, badgeSize, 22);
    ctx.fillStyle = "#1C1C1F";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#F4F4F2";
    ctx.font = '700 34px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      getMonogram(opts.symbol, opts.companyName),
      badgeX + badgeSize / 2,
      badgeY + badgeSize / 2 + 2
    );
    ctx.textAlign = "left";
  }

  // Tight-tracked "What I think of {Company}" headline next to the 112x112 badge
  const headlineX = badgeX + badgeSize + 38;
  const maxHeadlineW = pillX - headlineX - 36;
  const headlineText = `What I think of ${opts.companyName}`;

  let headlineSize = 68;
  ctx.font = `600 ${headlineSize}px "Inter Tight", "Libre Franklin", system-ui, sans-serif`;
  while (headlineSize > 42 && ctx.measureText(headlineText).width > maxHeadlineW) {
    headlineSize -= 3;
    ctx.font = `600 ${headlineSize}px "Inter Tight", "Libre Franklin", system-ui, sans-serif`;
  }

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#F4F4F2";
  // Apply subtle negative tracking visually for display crispness when supported
  const ctxAny = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if (typeof ctxAny.letterSpacing === "string") {
    ctxAny.letterSpacing = "-2px";
  }
  ctx.fillText(headlineText, headlineX, 286);
  if (typeof ctxAny.letterSpacing === "string") {
    ctxAny.letterSpacing = "0px";
  }

  // Sub-row: SYMBOL · ₹Price · Market Cap
  ctx.font = '500 25px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#8E8E8A";
  ctx.fillText(
    `NSE: ${opts.symbol.toUpperCase()}   ·   ${opts.priceText}   ·   ${opts.marketCapText}`,
    headlineX,
    330
  );

  // Subtle horizontal hairline before serif reflection
  ctx.beginPath();
  ctx.moveTo(padX, 386);
  ctx.lineTo(CARD_W - padX, 386);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 5. Multi-line Newsreader serif reflection paragraph (up to 6 lines) with lavender highlighter
  const rawNote =
    opts.note.trim().replace(/\s+/g, " ") ||
    `Tracking ${opts.companyName} (${opts.symbol.toUpperCase()}) in my personal Nifty 50 study notebook — watching business quality, patience, and valuation discipline over time.`;

  const maxTextW = CARD_W - padX * 2 - 40;
  let serifSize = rawNote.length > 340 ? 40 : rawNote.length > 260 ? 44 : 48;
  ctx.font = `400 ${serifSize}px "Newsreader", Georgia, "Times New Roman", serif`;
  let wrapped = wrapLinesWithOffsets(ctx, rawNote, maxTextW, 6);
  if (wrapped.length >= 6 && serifSize > 38) {
    serifSize = 38;
    ctx.font = `400 ${serifSize}px "Newsreader", Georgia, "Times New Roman", serif`;
    wrapped = wrapLinesWithOffsets(ctx, rawNote, maxTextW, 6);
  }

  const lineH = Math.round(serifSize * 1.42);
  const startY = wrapped.length <= 3 ? 496 : 458;

  const hlRaw = opts.highlight?.trim().replace(/\s+/g, " ") || "";
  const hlIdx = hlRaw ? rawNote.toLowerCase().indexOf(hlRaw.toLowerCase()) : -1;
  const hlStart = hlIdx >= 0 ? hlIdx : -1;
  const hlEnd = hlIdx >= 0 ? hlIdx + hlRaw.length : -1;

  ctx.textBaseline = "alphabetic";
  for (let i = 0; i < wrapped.length; i++) {
    const entry = wrapped[i];
    const baselineY = startY + i * lineH;

    // Draw lavender highlighter backing if this line intersects the highlight substring
    if (hlStart >= 0 && entry.end > hlStart && entry.start < hlEnd) {
      const ovStart = Math.max(0, hlStart - entry.start);
      const ovEnd = Math.min(entry.line.length, hlEnd - entry.start);
      if (ovEnd > ovStart) {
        const prefixW = ctx.measureText(entry.line.slice(0, ovStart)).width;
        const spanW = ctx.measureText(entry.line.slice(ovStart, ovEnd)).width;
        roundRectPath(
          ctx,
          padX + prefixW - 8,
          baselineY - serifSize * 0.86,
          spanW + 16,
          serifSize * 1.12,
          8
        );
        ctx.fillStyle = "rgba(221, 212, 255, 0.24)";
        ctx.fill();
      }
    }

    ctx.fillStyle = "#F4F4F2";
    ctx.fillText(entry.line, padX, baselineY);
  }

  // 6. Quick-take tags (3 matte pills)
  const pillRowY = Math.min(
    Math.max(startY + wrapped.length * lineH + 18, 760),
    828
  );
  let cursorX = padX;
  for (const qt of opts.quickTakes.slice(0, 3)) {
    const labelText = qt.label.toUpperCase();
    const valText = qt.value;
    ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
    const lw = ctx.measureText(labelText).width;
    ctx.font = '600 22px "Libre Franklin", system-ui, sans-serif';
    const vw = ctx.measureText(valText).width;
    const chipW = lw + vw + 68;
    const chipH = 54;

    roundRectPath(ctx, cursorX, pillRowY, chipW, chipH, 10);
    ctx.fillStyle = "rgba(20, 20, 22, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textBaseline = "middle";
    ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = "#6E6E6A";
    ctx.fillText(labelText, cursorX + 24, pillRowY + chipH / 2 + 1);

    ctx.font = '600 22px "Libre Franklin", system-ui, sans-serif';
    ctx.fillStyle = "#F4F4F2";
    ctx.fillText(valText, cursorX + 24 + lw + 18, pillRowY + chipH / 2 + 1);

    cursorX += chipW + 18;
  }

  // 7. Bottom Band: 4 Verified Fact Tiles (left) + 26-Week Sparkline (right)
  const bottomY = 936;
  const bottomH = 252;
  const sparkPanelW = 680;
  const tilesAreaW = CARD_W - padX * 2 - sparkPanelW - 34;
  const tileGap = 18;
  const tileW = (tilesAreaW - tileGap * 3) / 4;

  const facts = opts.facts.slice(0, 4);
  for (let i = 0; i < facts.length; i++) {
    const f = facts[i];
    const tx = padX + i * (tileW + tileGap);
    roundRectPath(ctx, tx, bottomY, tileW, bottomH, 24);
    ctx.fillStyle = "rgba(20, 20, 22, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const sheen = ctx.createLinearGradient(tx, bottomY, tx, bottomY + 80);
    sheen.addColorStop(0, "rgba(255,255,255,0.03)");
    sheen.addColorStop(1, "rgba(255,255,255,0)");
    roundRectPath(ctx, tx, bottomY, tileW, bottomH, 24);
    ctx.fillStyle = sheen;
    ctx.fill();

    ctx.textBaseline = "alphabetic";
    ctx.font = '600 19px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = "#6E6E6A";
    ctx.fillText(f.label.toUpperCase(), tx + 30, bottomY + 68);

    const displayVal = f.value;
    let valFontSize = 46;
    ctx.font = `600 ${valFontSize}px "Inter Tight", "Libre Franklin", system-ui, sans-serif`;
    while (valFontSize > 28 && ctx.measureText(displayVal).width > tileW - 56) {
      valFontSize -= 3;
      ctx.font = `600 ${valFontSize}px "Inter Tight", "Libre Franklin", system-ui, sans-serif`;
    }
    ctx.fillStyle = "#F4F4F2";
    ctx.fillText(displayVal, tx + 30, bottomY + 170);
  }

  // Sparkline Studio Panel (right)
  const spX = CARD_W - padX - sparkPanelW;
  roundRectPath(ctx, spX, bottomY, sparkPanelW, bottomH, 24);
  ctx.fillStyle = "rgba(20, 20, 22, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const cleanSpark = opts.sparkline.filter((v) => typeof v === "number" && Number.isFinite(v));
  const sparkPositive =
    cleanSpark.length >= 2 ? cleanSpark[cleanSpark.length - 1] >= cleanSpark[0] : true;
  const sparkColor =
    opts.lens === "passing"
      ? "#FB7185"
      : opts.lens === "watching"
        ? "#FBBF24"
        : sparkPositive
          ? "#34D399"
          : "#FB7185";
  const pctChange =
    cleanSpark.length >= 2 && cleanSpark[0] > 0
      ? ((cleanSpark[cleanSpark.length - 1] - cleanSpark[0]) / cleanSpark[0]) * 100
      : null;

  ctx.textBaseline = "alphabetic";
  ctx.font = '600 19px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "#6E6E6A";
  ctx.fillText("26-WEEK PRICE WAVE", spX + 34, bottomY + 56);

  if (pctChange !== null) {
    ctx.textAlign = "right";
    ctx.fillStyle = sparkPositive ? "#34D399" : "#FB7185";
    ctx.font = '600 24px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(
      `${pctChange >= 0 ? "+" : ""}${pctChange.toFixed(1)}%`,
      spX + sparkPanelW - 34,
      bottomY + 56
    );
    ctx.textAlign = "left";
  }

  if (cleanSpark.length >= 2) {
    const plotX = spX + 34;
    const plotY = bottomY + 84;
    const plotW = sparkPanelW - 68;
    const plotH = 130;

    const minV = Math.min(...cleanSpark);
    const maxV = Math.max(...cleanSpark);
    const span = Math.max(maxV - minV, 0.001);

    const pts = cleanSpark.map((v, i) => ({
      x: plotX + (i / (cleanSpark.length - 1)) * plotW,
      y: plotY + plotH - ((v - minV) / span) * (plotH - 18) - 9,
    }));

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, plotY + plotH);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.lineTo(pts[pts.length - 1].x, plotY + plotH);
    ctx.closePath();
    const areaGrad = ctx.createLinearGradient(0, plotY, 0, plotY + plotH);
    areaGrad.addColorStop(0, `${sparkColor}34`);
    areaGrad.addColorStop(1, `${sparkColor}00`);
    ctx.fillStyle = areaGrad;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = sparkColor;
    ctx.lineWidth = 4.5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.shadowColor = `${sparkColor}70`;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();

    const last = pts[pts.length - 1];
    ctx.beginPath();
    ctx.arc(last.x, last.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = `${sparkColor}3E`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(last.x, last.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = sparkColor;
    ctx.fill();
  }

  // 8. SEBI-safe footer
  ctx.textBaseline = "middle";
  ctx.font = '500 19px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = "rgba(142, 142, 138, 0.85)";
  ctx.fillText(SEBI_DISCLAIMER, padX, CARD_H - 92);

  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(244, 244, 242, 0.72)";
  ctx.fillText("scripr.in", CARD_W - padX, CARD_H - 92);
  ctx.textAlign = "left";

  return canvas;
}

export async function renderOpinionCardBlob(
  opts: OpinionCardRenderInput,
  format: "jpeg" | "png" = "jpeg"
): Promise<Blob> {
  if (typeof document === "undefined") {
    throw new Error("Opinion card rendering requires a browser environment");
  }
  const canvas = await buildOpinionCardCanvas(opts);
  const mime = format === "png" ? "image/png" : "image/jpeg";
  const quality = format === "png" ? undefined : 0.96;

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), mime, quality)
  );
  if (!blob) {
    throw new Error(`Failed to encode ${format.toUpperCase()} image`);
  }
  return blob;
}

export async function downloadOpinionCard(
  opts: OpinionCardRenderInput,
  format: "jpeg" | "png" = "jpeg"
): Promise<void> {
  const blob = await renderOpinionCardBlob(opts, format);
  const ext = format === "png" ? "png" : "jpg";
  const safeSym = opts.symbol.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  const filename = `${safeSym}-what-i-think.${ext}`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function copyOpinionCardToClipboard(
  opts: OpinionCardRenderInput
): Promise<boolean> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== "function" ||
    typeof ClipboardItem === "undefined"
  ) {
    return false;
  }
  try {
    const pngBlob = await renderOpinionCardBlob(opts, "png");
    await navigator.clipboard.write([
      new ClipboardItem({ "image/png": pngBlob }),
    ]);
    return true;
  } catch {
    return false;
  }
}
