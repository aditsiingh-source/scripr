"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { useScrollLock } from "@/lib/useScrollLock";
import {
  SIGNUP_EVENT,
  saveSymbolDirect,
  useAuth,
} from "@/components/AddToListRibbon";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            context?: "signin" | "signup" | "use";
          }) => void;
          renderButton: (
            el: HTMLElement,
            opts: {
              type?: "standard" | "icon";
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              text?: "signin_with" | "signup_with" | "continue_with" | "signin";
              shape?: "rectangular" | "pill" | "circle" | "square";
              width?: number | string;
              logo_alignment?: "left" | "center";
            }
          ) => void;
          prompt: () => void;
        };
      };
    };
  }
}

export function SignUpDrawer() {
  const router = useRouter();
  const { signInWithGoogle, signInWithGoogleCredential } = useAuth();
  const [open, setOpen] = useState(false);
  const [pendingSymbol, setPendingSymbol] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [gisReady, setGisReady] = useState(false);
  const [mounted, setMounted] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useScrollLock(open);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ symbol?: string }>).detail;
      setPendingSymbol(detail?.symbol);
      setError("");
      setLoading(false);
      setOpen(true);
    };
    window.addEventListener(SIGNUP_EVENT, onOpen);
    return () => window.removeEventListener(SIGNUP_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, loading]);

  const finishWithToken = useCallback(
    async (credential: string) => {
      setError("");
      setLoading(true);
      try {
        const signedInUser = await signInWithGoogleCredential(credential);
        const sym = pendingSymbol;
        if (sym && signedInUser) {
          await saveSymbolDirect(sym, signedInUser.uid);
        }
        setOpen(false);
        if (!sym) {
          router.push("/saved");
        }
      } catch {
        setError("Sign-in didn't complete. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [pendingSymbol, router, signInWithGoogleCredential]
  );

  // Render native Google Identity Services button inline (no extra popup window, shows scripr.in)
  useEffect(() => {
    if (!open || !GOOGLE_CLIENT_ID) {
      setGisReady(false);
      return;
    }

    let cancelled = false;
    let attempts = 0;

    // Lazy-load Google Identity Services script only when Sign-In dialog opens
    if (!window.google?.accounts?.id && !document.getElementById("google-gsi-client")) {
      const script = document.createElement("script");
      script.id = "google-gsi-client";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const tryInit = () => {
      if (cancelled) return;
      const gsi = window.google?.accounts?.id;
      const container = googleBtnRef.current;
      if (gsi && container) {
        const isDark = document.documentElement.classList.contains("dark");
        gsi.initialize({
          client_id: GOOGLE_CLIENT_ID,
          context: "signin",
          auto_select: false,
          cancel_on_tap_outside: true,
          callback: (resp) => {
            if (resp.credential) {
              void finishWithToken(resp.credential);
            }
          },
        });
        const parentWidth = container.parentElement?.clientWidth || 320;
        const btnWidth = Math.min(336, Math.max(240, parentWidth));
        container.innerHTML = "";
        gsi.renderButton(container, {
          type: "standard",
          theme: isDark ? "outline" : "filled_black",
          size: "large",
          text: "continue_with",
          shape: "pill",
          logo_alignment: "center",
          width: btnWidth,
        });
        setGisReady(true);
        return;
      }
      if (attempts < 20) {
        attempts += 1;
        window.setTimeout(tryInit, 120);
      }
    };

    tryInit();
    return () => {
      cancelled = true;
    };
  }, [open, finishWithToken]);

  const handleFallbackGoogle = async () => {
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const signedInUser = await signInWithGoogle();
      const sym = pendingSymbol;
      if (sym && signedInUser) {
        await saveSymbolDirect(sym, signedInUser.uid);
      }
      setOpen(false);
      if (!sym) {
        router.push("/saved");
      }
    } catch (err: unknown) {
      const code =
        err && typeof err === "object" && "code" in err
          ? String((err as { code: string }).code)
          : "";
      if (code === "auth/popup-blocked") {
        setError("Allow pop-ups for scripr.in to finish signing in.");
      } else if (
        code !== "auth/popup-closed-by-user" &&
        code !== "auth/cancelled-popup-request"
      ) {
        setError("Sign-in didn't complete. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center sm:p-6 touch-none overscroll-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scripr-login-title"
    >
      {/* Scrim */}
      <div
        onClick={() => {
          if (!loading) setOpen(false);
        }}
        className="absolute inset-0 bg-black/60 backdrop-blur-[6px] animate-fade-in touch-none"
      />

      {/* Corporate In-Site Login Card */}
      <div
        className="drawer-reveal relative z-10 w-full max-w-[392px] rounded-t-2xl sm:rounded-2xl border border-b-0 sm:border-b border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 pt-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:p-7 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.85)] outline-none"
      >
            {/* Top row: Brand wordmark + Close */}
            <div className="flex items-center justify-between">
              <span className="font-display text-[18px] font-semibold tracking-[-0.055em] leading-none text-[var(--text-primary)] select-none">
                scripr.in
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => setOpen(false)}
                aria-label="Close sign-in"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Heading */}
            <div className="mt-6">
              <h2
                id="scripr-login-title"
                className="font-display text-[24px] font-semibold tracking-[-0.035em] leading-[1.15] text-[var(--text-primary)]"
              >
                {pendingSymbol ? `Save ${pendingSymbol}` : "Sign in"}
              </h2>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                {pendingSymbol
                  ? "Sign in with Google to keep this stock in your personal list."
                  : "Access your saved Nifty 500 watchlist across devices."}
              </p>
            </div>

            {/* Embedded Google Identity Services button (no popup bounce) */}
            <div className="mt-7 flex flex-col items-center">
              {loading ? (
                <div className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[13.5px] font-medium text-[var(--text-primary)]">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Signing in…</span>
                </div>
              ) : (
                <>
                  <div
                    ref={googleBtnRef}
                    style={{ colorScheme: "light" }}
                    className={`overflow-hidden rounded-full h-[40px] inline-flex items-center justify-center ${
                      gisReady ? "" : "hidden"
                    }`}
                  />
                  {!gisReady && (
                    <button
                      type="button"
                      onClick={handleFallbackGoogle}
                      className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full bg-[var(--accent)] font-medium text-[14px] text-[var(--accent-contrast)] shadow-[0_1px_2px_rgba(0,0,0,0.2)] outline-none transition-all duration-150 hover:opacity-92 active:scale-[0.99] cursor-pointer"
                    >
                      <svg viewBox="0 0 24 24" className="h-[17px] w-[17px] shrink-0" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </button>
                  )}
                </>
              )}

              {error && (
                <p className="mt-3 text-center text-[12px] text-[var(--signal-bear)]">
                  {error}
                </p>
              )}
            </div>

            {/* Quiet legal/trust footer */}
            <div className="mt-6 border-t border-[var(--border-subtle)] pt-4 text-center text-[11px] text-[var(--text-muted)]">
              Private watchlist · No spam, no investment advice.
            </div>
          </div>
        </div>,
    document.body
  );
}
