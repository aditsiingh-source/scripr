# Amitraaj — Savepoint

Last saved: 2026-12-22 16:31 IST
Live URL: `http://localhost:3000` (daemon `task-778`)
Build status: Clean (`next build` exit 0, `55/55` static routes including `/icon.png`)

## What's Complete
- **Branding**: Renamed everywhere from Stock Atlas to **Amitraaj** (no *Stock Atlas*, no *by Amitraaj*).
- **Custom Logo**:
  - `web/public/amitraaj-logo.png` (`512×512` transparent white mark, auto-inverts in light mode via `.brand-mark` in `globals.css`)
  - `web/src/app/icon.png` (`256×256` dark-bg favicon)
  - Wired into `AppShell.tsx` (header/footer), `StudioHomeClient.tsx`, `ThesisCardStudio.tsx`, and `renderThesisCard.ts` (`2400×1350` JPG/PNG export)
- **Mobile & Desktop UI**:
  - Hero headline/sculpture scaled cleanly on mobile (`390×844`)
  - Featured 3 stacks (`HDFCBANK`, `TCS`, `RELIANCE`): swipeable horizontal carousel on mobile, 3-column asymmetric fanned stacks on desktop
  - Redesigned *five more to read next* rail: editorial mini-cards (logo, ticker, industry, status dot, price, 6M return, sparkline) with `SCROLL` cue, `←`/`→` buttons, edge fade gradients, and `scroll-px-4` inset on mobile; balanced 5-column grid on desktop
  - All-50 gallery: compact `2-column` grid on mobile
  - Dossier & Opinion Card studio: scaled mobile hero, single-row chapter pills, SEBI-safe copy (`What I think of {Company}` / `Studying Closely`, `Keeping an Eye`, `Sitting Out`)
- **Data & Assets**:
  - 50/50 local Nifty 50 JSONs in `data/nifty50/` + `data/nifty50_index.json` (zero TradingView, zero Gemini API)
  - 50/50 local high-res brand logos in `web/public/logos/`
  - 8 custom studio artworks in `web/public/art/`

## How to Restart Next Session
```powershell
Set-Location 'c:\AI\nifty50-simplifier\web'
npm.cmd run start -- --port 3000
```
(Or rebuild first with `npm.cmd run build`.)

## Optional Next Polish Ideas
- Swap smaller raster logos (`RELIANCE.png`, `HDFCLIFE.jpg`) for crisp SVGs
- Prevent price-tag badges from wrapping to 2 lines in the `2-col` mobile All-50 cards
- Add opaque/stronger backdrop behind the sticky chapter pill bar on scrolled mobile dossiers
