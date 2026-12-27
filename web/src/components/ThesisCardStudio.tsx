"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Check, Copy, Download, Image as ImageIcon, Sparkles } from "lucide-react";
import { CompanyLogo } from "@/components/CompanyLogo";
import { Sparkline } from "@/components/Sparkline";
import { fmtCroreCompact, fmtPct, fmtPrice, fmtShortDate } from "@/lib/format";
import { getStockLogo } from "@/lib/logos";
import {
  copyOpinionCardToClipboard,
  downloadOpinionCard,
  type OpinionCardRenderInput,
} from "@/lib/renderThesisCard";
import {
  SEBI_DISCLAIMER,
  STUDY_LENS_META,
  type PriceTagVerdict,
  type StudyLens,
  type TrendMoodVerdict,
  type WordyReflection,
} from "@/lib/story";
import type { StockDetail } from "@/lib/types";

const MAX_NOTE_LEN = 520;

const LENS_ORDER: StudyLens[] = ["studying", "watching", "passing"];

const LENS_BADGE_DARK: Record<StudyLens, string> = {
  studying: "bg-emerald-500/15 text-emerald-300 border-emerald-400/35",
  watching: "bg-amber-400/15 text-amber-200 border-amber-300/35",
  passing: "bg-rose-500/15 text-rose-300 border-rose-400/35",
};

const LENS_BTN_ACTIVE: Record<StudyLens, string> = {
  studying: "bg-[var(--teal-soft)] text-[var(--signal-bull)] border-[var(--signal-bull)]/40",
  watching: "bg-[var(--ochre-soft)] text-[var(--signal-warn)] border-[var(--signal-warn)]/40",
  passing: "bg-[var(--crimson-soft)] text-[var(--signal-bear)] border-[var(--signal-bear)]/40",
};

const LENS_DOT: Record<StudyLens, string> = {
  studying: "#34D399",
  watching: "#FBBF24",
  passing: "#FB7185",
};

function renderHighlightedParagraph(text: string, phrase?: string | null): ReactNode {
  const cleanPhrase = phrase?.trim();
  if (!cleanPhrase) return text;
  const idx = text.toLowerCase().indexOf(cleanPhrase.toLowerCase());
  if (idx === -1) return text;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + cleanPhrase.length);
  const after = text.slice(idx + cleanPhrase.length);
  return (
    <>
      {before}
      <mark className="atlas-mark">{match}</mark>
      {after}
    </>
  );
}

function countWords(text: string): number {
  const clean = text.trim();
  return clean ? clean.split(/\s+/).length : 0;
}

export function ThesisCardStudio({
  stock,
  shortName,
  artUrl,
  priceTag,
  trendMood,
  reflections,
  businessTake,
  momentumTake,
  priceTake,
  lens,
  note,
  handle,
  onLensChange,
  onNoteChange,
  onHandleChange,
}: {
  stock: StockDetail;
  shortName: string;
  artUrl: string;
  priceTag: PriceTagVerdict;
  trendMood: TrendMoodVerdict;
  reflections: WordyReflection[];
  businessTake: string | null;
  momentumTake: string | null;
  priceTake: string | null;
  lens: StudyLens | null;
  note: string;
  handle: string;
  onLensChange: (l: StudyLens) => void;
  onNoteChange: (text: string) => void;
  onHandleChange: (h: string) => void;
}) {
  const [exportingJpg, setExportingJpg] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [copyingImg, setCopyingImg] = useState(false);
  const [imgCopyState, setImgCopyState] = useState<"idle" | "done" | "fallback">("idle");
  const [jpgState, setJpgState] = useState<"idle" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [customHighlight, setCustomHighlight] = useState<string | null>(
    reflections[0]?.highlight ?? null
  );

  const defaultReflection = reflections[0] ?? {
    lens: "watching" as StudyLens,
    angle: "Patience Lens",
    highlight: `${shortName}`,
    body: `${shortName} is one of India’s flagship Nifty 50 businesses, currently trading around ${fmtPrice(stock.market.current_price)} with a ${priceTag.multipleText} valuation multiple. My notes stay focused on business quality, margin steadiness, and whether the current price tag leaves enough room for long-term patience.`,
  };

  const activeLens: StudyLens = lens ?? defaultReflection.lens;
  const lensMeta = STUDY_LENS_META[activeLens];
  const displayNote = note.trim() || defaultReflection.body;

  const activeHighlight = useMemo(() => {
    if (customHighlight && displayNote.toLowerCase().includes(customHighlight.toLowerCase())) {
      return customHighlight;
    }
    const matched = reflections.find(
      (r) => r.highlight && displayNote.toLowerCase().includes(r.highlight.toLowerCase())
    );
    return matched?.highlight ?? null;
  }, [customHighlight, displayNote, reflections]);

  const cleanHandle = handle.trim().replace(/^@+/, "");
  const formattedHandle = cleanHandle ? `@${cleanHandle}` : "";
  const logoUrl = useMemo(() => getStockLogo(stock.meta.symbol), [stock.meta.symbol]);

  const sparkline = useMemo(
    () =>
      stock.price_history_weekly
        .map((b) => b.close)
        .filter((v): v is number => v !== null && v > 0)
        .slice(-26),
    [stock.price_history_weekly]
  );

  const sparkPositive =
    sparkline.length >= 2 ? sparkline[sparkline.length - 1] >= sparkline[0] : true;

  const sparkChangePct =
    sparkline.length >= 2
      ? ((sparkline[sparkline.length - 1] - sparkline[0]) / sparkline[0]) * 100
      : null;

  const rs6m = stock.stage_analysis.weinstein.rs_6m_vs_nifty_pct;
  const roe = stock.health.roe_pct;
  const asOfDate = stock.price_history_weekly.length
    ? fmtShortDate(stock.price_history_weekly[stock.price_history_weekly.length - 1].date)
    : fmtShortDate(stock.meta.fetched_at.slice(0, 10));

  const factTiles = useMemo(
    () => [
      { label: priceTag.metricName || "Valuation", value: priceTag.multipleText },
      { label: "Price Tag", value: priceTag.label },
      { label: "6M vs Nifty", value: rs6m !== null ? fmtPct(rs6m, true, 1) : "—" },
      { label: "ROE", value: roe !== null ? fmtPct(roe, false, 1) : "—" },
    ],
    [priceTag.metricName, priceTag.multipleText, priceTag.label, rs6m, roe]
  );

  const quickTakes = useMemo(
    () => [
      { label: "Business", value: businessTake ?? "Unrated" },
      { label: "Momentum", value: momentumTake ?? trendMood.mood },
      { label: "Price", value: priceTake ?? priceTag.label },
    ],
    [businessTake, momentumTake, priceTake, trendMood.mood, priceTag.label]
  );

  const buildRenderOpts = (): OpinionCardRenderInput => ({
    symbol: stock.meta.symbol,
    companyName: shortName,
    priceText: fmtPrice(stock.market.current_price),
    marketCapText: fmtCroreCompact(stock.market.market_cap_cr),
    logoUrl,
    artUrl,
    lens: activeLens,
    note: displayNote,
    highlight: activeHighlight,
    quickTakes,
    facts: factTiles,
    sparkline,
    handle: formattedHandle || undefined,
    dateText: asOfDate,
  });

  const handleCopyImage = async () => {
    setCopyingImg(true);
    setErrorMsg(null);
    setImgCopyState("idle");
    try {
      const ok = await copyOpinionCardToClipboard(buildRenderOpts());
      if (ok) {
        setImgCopyState("done");
        window.setTimeout(() => setImgCopyState("idle"), 3000);
      } else {
        setImgCopyState("fallback");
        setErrorMsg("Clipboard image copy is blocked in this browser — use Download JPG instead.");
      }
    } catch {
      setImgCopyState("fallback");
      setErrorMsg("Could not copy image to clipboard — use Download JPG instead.");
    } finally {
      setCopyingImg(false);
    }
  };

  const handleDownload = async (format: "jpeg" | "png") => {
    if (format === "jpeg") {
      setExportingJpg(true);
      setJpgState("idle");
    } else {
      setExportingPng(true);
    }
    setErrorMsg(null);
    try {
      await downloadOpinionCard(buildRenderOpts(), format);
      if (format === "jpeg") {
        setJpgState("done");
        window.setTimeout(() => setJpgState("idle"), 2600);
      }
    } catch (err) {
      if (format === "jpeg") setJpgState("error");
      setErrorMsg(
        err instanceof Error ? err.message : `Could not export ${format.toUpperCase()}. Try again.`
      );
    } finally {
      setExportingJpg(false);
      setExportingPng(false);
    }
  };

  const handleCopyText = async () => {
    const statLine = [
      `Price: ${fmtPrice(stock.market.current_price)}`,
      `${priceTag.metricName}: ${priceTag.multipleText} (${priceTag.label})`,
      rs6m !== null ? `6M vs Nifty: ${fmtPct(rs6m, true, 1)}` : null,
      roe !== null ? `ROE: ${fmtPct(roe, false, 1)}` : null,
    ]
      .filter(Boolean)
      .join(" · ");

    const lines = [
      `What I think of ${shortName} (${stock.meta.symbol}) — ${lensMeta.label}`,
      "",
      displayNote,
      "",
      statLine,
      "",
      `${SEBI_DISCLAIMER} · scripr.in`,
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 2400);
    } catch {
      setCopiedText(false);
    }
  };

  const wordCount = countWords(note);

  return (
    <div className="space-y-8">
      {/* Live 16:9 Studio Preview (always obsidian #0B0B0C to match 2400x1350 export) */}
      <div className="relative overflow-hidden rounded-[22px] border border-white/14 bg-[#0B0B0C] text-[#F4F4F2] shadow-[0_32px_90px_-32px_rgba(0,0,0,0.85)] sm:aspect-[16/9]">
        {/* Right-blended sector art */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={artUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 h-full w-full sm:w-[60%] object-cover opacity-35 mix-blend-lighten"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(100deg, #0B0B0C 0%, #0B0B0C 44%, rgba(11,11,12,0.82) 72%, rgba(11,11,12,0.48) 100%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(11,11,12,0.68) 0%, transparent 28%, rgba(11,11,12,0.92) 100%)",
          }}
        />

        <div className="relative z-10 flex h-full flex-col justify-between gap-3.5 p-4 sm:gap-4 sm:p-7 lg:p-9">
          {/* Top Brand Meta */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[9px] sm:text-[11px] font-mono uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#8E8E8A]">
            <span className="inline-flex items-center">
              scripr.in
            </span>
            <span className="tabular-nums">
              {formattedHandle ? `${formattedHandle} · ` : ""}
              {asOfDate}
            </span>
          </div>

          {/* Identity + "What I think of {Company}" */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center sm:items-start gap-2.5 sm:gap-3.5 min-w-0">
              <CompanyLogo
                symbol={stock.meta.symbol}
                companyName={stock.meta.company_name}
                website={stock.meta.website}
                size="md"
                className="shrink-0 sm:h-12 sm:w-12"
              />
              <div className="min-w-0">
                <h3 className="font-display hero-tight text-[18.5px] sm:text-3xl lg:text-[2.35rem] font-semibold text-[#F4F4F2] leading-[1.06]">
                  What I think of {shortName}
                </h3>
                <p className="mt-0.5 sm:mt-1 font-mono text-[9.5px] sm:text-xs text-[#A1A1AA] tabular-nums">
                  NSE: {stock.meta.symbol} · {fmtPrice(stock.market.current_price)} ·{" "}
                  {fmtCroreCompact(stock.market.market_cap_cr)}
                </p>
              </div>
            </div>

            <span
              className={`self-start shrink-0 rounded-[6px] border px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[9px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.14em] ${LENS_BADGE_DARK[activeLens]}`}
            >
              {lensMeta.label}
            </span>
          </div>

          {/* Wordy Newsreader Reflection Paragraph */}
          <p className="max-w-3xl font-reader text-[12.5px] sm:text-[16px] lg:text-[19px] leading-[1.5] sm:leading-[1.55] text-[#F4F4F2]/92">
            {renderHighlightedParagraph(displayNote, activeHighlight)}
          </p>

          {/* Bottom Deck: 3 Quick Takes + 4 Verified Facts + Sparkline + SEBI Footer */}
          <div className="space-y-2.5 sm:space-y-3">
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {quickTakes.map((t) => (
                <span
                  key={t.label}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-white/12 bg-white/[0.05] px-2.5 py-0.5 text-[10px] sm:text-[11px]"
                >
                  <span className="font-mono uppercase tracking-wider text-[#8E8E8A]">
                    {t.label}
                  </span>
                  <span className="font-medium text-[#F4F4F2]">{t.value}</span>
                </span>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-2.5 items-stretch">
              {factTiles.map((tile) => (
                <div
                  key={tile.label}
                  className="rounded-[4px] border border-white/10 bg-[#141416]/85 px-2.5 py-2 backdrop-blur-sm"
                >
                  <p className="text-[9.5px] font-mono uppercase tracking-wider text-[#8E8E8A]">
                    {tile.label}
                  </p>
                  <p className="mt-0.5 text-xs sm:text-sm font-medium text-[#F4F4F2] tabular-nums truncate">
                    {tile.value}
                  </p>
                </div>
              ))}

              <div className="col-span-2 sm:col-span-1 rounded-[4px] border border-white/10 bg-[#141416]/85 px-2.5 py-1.5 backdrop-blur-sm flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono uppercase tracking-wider text-[#8E8E8A]">
                  <span>26W</span>
                  {sparkChangePct !== null && (
                    <span className={sparkPositive ? "text-emerald-300" : "text-rose-300"}>
                      {fmtPct(sparkChangePct, true, 1)}
                    </span>
                  )}
                </div>
                <Sparkline
                  values={sparkline}
                  width={120}
                  height={28}
                  positive={sparkPositive}
                  className="h-6 w-full mt-0.5"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[9.5px] sm:text-[10px] font-mono text-[#6E6E6A]">
              <span>{SEBI_DISCLAIMER}</span>
              <span className="text-[#8E8E8A]">scripr.in</span>
            </div>
          </div>
        </div>
      </div>

      {/* Studio Controls — open hairline editorial rhythm */}
      <div className="border-t border-[var(--border-subtle)] pt-6 space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Study Lens + @handle */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--text-muted)] mb-2.5">
                Study Lens
              </label>
              <div className="flex flex-col gap-2">
                {LENS_ORDER.map((l) => {
                  const selected = activeLens === l;
                  return (
                    <button
                      key={l}
                      type="button"
                      onClick={() => onLensChange(l)}
                      className={`flex items-center justify-between rounded-[8px] border px-3.5 py-2.5 text-left text-xs sm:text-sm font-medium transition-colors ${
                        selected
                          ? LENS_BTN_ACTIVE[l]
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: LENS_DOT[l] }}
                        />
                        {STUDY_LENS_META[l].label}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider opacity-75">
                        {STUDY_LENS_META[l].short}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="atlas-handle-input"
                className="block text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--text-muted)] mb-2"
              >
                Your X Handle <span className="normal-case opacity-75">(optional)</span>
              </label>
              <input
                id="atlas-handle-input"
                type="text"
                value={handle}
                onChange={(e) => onHandleChange(e.target.value)}
                placeholder="@yourhandle"
                maxLength={32}
                className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
              />
            </div>
          </div>

          {/* Roomy Serif Note + 3 Rich Wordy Presets */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="atlas-note-input"
                className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--text-muted)]"
              >
                Your Note · 45–75 words reads best
              </label>
              <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                {wordCount} words · {note.length}/{MAX_NOTE_LEN}
              </span>
            </div>

            <textarea
              id="atlas-note-input"
              rows={4}
              maxLength={MAX_NOTE_LEN}
              value={note}
              onChange={(e) => onNoteChange(e.target.value.slice(0, MAX_NOTE_LEN))}
              placeholder={defaultReflection.body}
              className="w-full resize-y rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-4 py-3 font-reader text-[15.5px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
            />

            {reflections.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Try a starting reflection
                </p>
                <div className="flex flex-wrap gap-2">
                  {reflections.map((ref, idx) => (
                    <button
                      key={`${ref.angle}-${idx}`}
                      type="button"
                      onClick={() => {
                        onLensChange(ref.lens);
                        onNoteChange(ref.body.slice(0, MAX_NOTE_LEN));
                        setCustomHighlight(ref.highlight);
                      }}
                      className="inline-flex items-center gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: LENS_DOT[ref.lens] }}
                      />
                      {ref.angle}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Export Actions Bar */}
        <div className="flex flex-col gap-4 border-t border-[var(--border-subtle)] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-[var(--text-muted)]">
            {errorMsg ? (
              <span className="text-[var(--signal-bear)]">{errorMsg}</span>
            ) : imgCopyState === "done" ? (
              <span className="text-[var(--signal-bull)]">
                Copied — paste straight into X with Ctrl+V!
              </span>
            ) : (
              <span>2400×1350 retina card · JPG opens natively in Windows Photos &amp; phones.</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyImage}
              disabled={copyingImg}
              className="inline-flex items-center justify-center gap-2 rounded-[6px] bg-[var(--lavender)] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[var(--lavender-ink)] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {imgCopyState === "done" ? (
                <>
                  <Check className="h-4 w-4" />
                  Copied — paste on X!
                </>
              ) : copyingImg ? (
                <>
                  <ImageIcon className="h-4 w-4 animate-pulse" />
                  Copying…
                </>
              ) : (
                <>
                  <ImageIcon className="h-4 w-4" />
                  Copy Image for X
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleDownload("jpeg")}
              disabled={exportingJpg}
              className="inline-flex items-center justify-center gap-2 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs sm:text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:opacity-60"
            >
              {jpgState === "done" ? (
                <>
                  <Check className="h-4 w-4 text-[var(--signal-bull)]" />
                  Saved JPG
                </>
              ) : exportingJpg ? (
                <>
                  <Download className="h-4 w-4 animate-pulse" />
                  Saving…
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download JPG
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-transparent px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {copiedText ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--signal-bull)]" />
                  Copied text
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Text
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleDownload("png")}
              disabled={exportingPng}
              className="px-1.5 py-2 font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              {exportingPng ? "PNG…" : "PNG"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
