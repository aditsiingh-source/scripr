"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Monitor, Smartphone } from "lucide-react";
import type { StudioStockExtra } from "@/components/StudioHomeClient";
import type { IndexStockSummary, NiftyIndexPayload } from "@/lib/types";
import {
  FEATURED_SYMBOLS,
  MORE_SYMBOLS,
  type VariantProps,
} from "./variants/VariantShared";
import {
  VariantAuctionCatalogue,
  VariantCommandDeck,
  VariantLeicaCover,
  VariantSovereignSplit,
  VariantSwissIndex,
} from "./variants/VariantsOneToFive";
import {
  VariantBentoVault,
  VariantBroadsheet,
  VariantCalmTerminal,
  VariantCinemaPoster,
  VariantMonumentalScroll,
} from "./variants/VariantsSixToTen";

const VARIANT_LIST = [
  { id: 1, code: "01", name: "Leica Cover", pitch: "Full-bleed vertical cover + Thinker silhouette + bottom thumb deck" },
  { id: 2, code: "02", name: "Swiss Index", pitch: "Brutalist 1px hairline grid + giant 50 mark + stage counters" },
  { id: 3, code: "03", name: "Sovereign Split", pitch: "Sticky left Thinker rail + scrolling statue dossier stack" },
  { id: 4, code: "04", name: "Auction House", pitch: "Sotheby's fine-art serif + LOT 01–03 bronze exhibitions" },
  { id: 5, code: "05", name: "Command Deck", pitch: "Linear/Raycast spotlight-first instant launcher" },
  { id: 6, code: "06", name: "Monograph", pitch: "Alternating full-bleed bronze statue & serif diptychs" },
  { id: 7, code: "07", name: "Cinema Poster", pitch: "Giant NIFTY 50 watermark + tall 4:5 statue posters" },
  { id: 8, code: "08", name: "Bento Vault", pitch: "Apple-keynote 8-tile obsidian mosaic" },
  { id: 9, code: "09", name: "Broadsheet", pitch: "FT Weekend obsidian newspaper masthead & lead story" },
  { id: 10, code: "10", name: "Calm Terminal", pitch: "Private-bank portal + live 4-stage bar + open directory" },
] as const;

export function HomeVariantsClient({
  payload,
  extras,
}: {
  payload: NiftyIndexPayload;
  extras: Record<string, StudioStockExtra>;
}) {
  const [activeId, setActiveId] = useState<number>(1);
  const [mobileFrame, setMobileFrame] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight") setActiveId((p) => (p >= 10 ? 1 : p + 1));
      if (e.key === "ArrowLeft") setActiveId((p) => (p <= 1 ? 10 : p - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const stockMap = useMemo(() => {
    const m = new Map<string, IndexStockSummary>();
    for (const s of payload.stocks) m.set(s.symbol, s);
    return m;
  }, [payload.stocks]);

  const featured = useMemo(
    () =>
      FEATURED_SYMBOLS.map((sym) => stockMap.get(sym)).filter(
        (x): x is IndexStockSummary => Boolean(x)
      ),
    [stockMap]
  );

  const morePicks = useMemo(
    () =>
      MORE_SYMBOLS.map((sym) => stockMap.get(sym)).filter(
        (x): x is IndexStockSummary => Boolean(x)
      ),
    [stockMap]
  );

  const stats = useMemo(() => {
    let stage1 = 0;
    let stage2 = 0;
    let stage3 = 0;
    let stage4 = 0;
    let onSale = 0;
    let fair = 0;
    let rich = 0;
    let nearHigh = 0;
    for (const s of payload.stocks) {
      if (s.weinstein_stage_number === 1) stage1++;
      else if (s.weinstein_stage_number === 2) stage2++;
      else if (s.weinstein_stage_number === 3) stage3++;
      else if (s.weinstein_stage_number === 4) stage4++;
      const z = extras[s.symbol]?.valZone;
      if (z === "Cheap") onSale++;
      else if (z === "Fair") fair++;
      else if (z === "Rich" || z === "Expensive") rich++;
      if (s.pct_from_52w_high !== null && s.pct_from_52w_high >= -10) nearHigh++;
    }
    return { stage1, stage2, stage3, stage4, onSale, fair, rich, nearHigh };
  }, [payload.stocks, extras]);

  const activeMeta = VARIANT_LIST[activeId - 1] ?? VARIANT_LIST[0];
  const vp: VariantProps = { payload, extras, featured, morePicks, stats, mobileFrame };

  function renderVariant() {
    switch (activeId) {
      case 1: return <VariantLeicaCover {...vp} />;
      case 2: return <VariantSwissIndex {...vp} />;
      case 3: return <VariantSovereignSplit {...vp} />;
      case 4: return <VariantAuctionCatalogue {...vp} />;
      case 5: return <VariantCommandDeck {...vp} />;
      case 6: return <VariantMonumentalScroll {...vp} />;
      case 7: return <VariantCinemaPoster {...vp} />;
      case 8: return <VariantBentoVault {...vp} />;
      case 9: return <VariantBroadsheet {...vp} />;
      case 10: return <VariantCalmTerminal {...vp} />;
      default: return <VariantLeicaCover {...vp} />;
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#050506] pt-14 md:pt-16 pb-20">
      {/* Opaque Frosted Top Switcher Bar for 10 Variants */}
      <div className="sticky top-[48px] md:top-[56px] z-40 border-b border-white/10 bg-[#0B0B0D]/96 backdrop-blur-xl">
        <div className="mx-auto max-w-[1320px] px-3 sm:px-6 py-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveId((p) => (p <= 1 ? 10 : p - 1))}
            aria-label="Previous variant"
            className="pressable shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-[#141417] text-[var(--text-primary)] hover:border-white/25 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto px-1">
            {VARIANT_LIST.map((v) => {
              const active = v.id === activeId;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setActiveId(v.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? "bg-[#F5F5F7] text-[#09090A] font-semibold"
                      : "border border-white/10 bg-[#141417] text-[#A1A1AA] hover:text-white hover:border-white/22"
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-70">{v.code}</span>
                  <span>{v.name}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setActiveId((p) => (p >= 10 ? 1 : p + 1))}
            aria-label="Next variant"
            className="pressable shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-[#141417] text-[var(--text-primary)] hover:border-white/25 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setMobileFrame((p) => !p)}
            title={mobileFrame ? "Switch to full width" : "Preview 390px mobile frame"}
            className={`hidden sm:inline-flex pressable shrink-0 h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium cursor-pointer ${
              mobileFrame
                ? "border-white/30 bg-[#F5F5F7] text-[#09090A]"
                : "border-white/12 bg-[#141417] text-[#A1A1AA] hover:text-white"
            }`}
          >
            {mobileFrame ? <Monitor className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />}
            <span>{mobileFrame ? "Desktop" : "390px"}</span>
          </button>
        </div>
      </div>

      {/* Crisp Subtitle Strip */}
      <div className="mx-auto max-w-[1320px] px-4 py-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
        <span>
          <strong className="text-[var(--text-primary)]">
            {activeMeta.code} · {activeMeta.name}
          </strong>{" "}
          — {activeMeta.pitch}
        </span>
        <span className="hidden sm:inline">← → arrow keys to cycle</span>
      </div>

      {/* Live Preview Container */}
      <div
        className={`mx-auto bg-[var(--bg-canvas)] transition-all duration-300 ${
          mobileFrame
            ? "max-w-[390px] rounded-[36px] border border-white/18 shadow-[0_36px_100px_rgba(0,0,0,0.95)] overflow-hidden"
            : "w-full border-t border-white/8"
        }`}
      >
        <div key={activeId} className="drawer-reveal">
          {renderVariant()}
        </div>
      </div>
    </div>
  );
}
