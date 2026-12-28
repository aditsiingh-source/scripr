"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  LogOut,
  Moon,
  Search,
  Shield,
  Sun,
  User,
} from "lucide-react";
import {
  SaveRibbonIcon,
  requestSignUp,
  useAuth,
  useWatchlist,
} from "@/components/AddToListRibbon";
import { useScrollLock } from "@/lib/useScrollLock";

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase() || "SC";
}

export function AccountMenu({
  theme,
  onThemeChange,
  surface = "glass",
}: {
  theme: "dark" | "light";
  onThemeChange: (next: "dark" | "light") => void;
  surface?: "glass" | "solid";
}) {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { symbols } = useWatchlist();
  const [open, setOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [mounted, setMounted] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useScrollLock(confirmSignOut);

  useEffect(() => {
    if (!open && !confirmSignOut) return;
    const onOutside = (e: MouseEvent) => {
      if (open && rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setConfirmSignOut(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, confirmSignOut]);

  const btnBg =
    surface === "solid"
      ? "bg-[var(--bg-surface)]"
      : "bg-[var(--bg-glass)] backdrop-blur-md";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => {
          if (!user) {
            requestSignUp();
            return;
          }
          setOpen((p) => !p);
        }}
        aria-haspopup={user ? "menu" : "dialog"}
        aria-expanded={user ? open : undefined}
        aria-label={user ? "Account menu" : "Sign in"}
        title={user ? user.name || user.email : "Sign in"}
        className={`pressable inline-flex h-8 w-8 items-center justify-center rounded-[4px] border text-[var(--text-primary)] transition-colors cursor-pointer ${btnBg} ${
          open
            ? "border-[var(--text-primary)]"
            : "border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
        }`}
      >
        <User className="h-4 w-4" />
      </button>

      {open && user && (
        <div
          role="menu"
          aria-label="Account"
          className="drawer-reveal absolute right-0 top-[calc(100%+10px)] z-[80] w-[276px] origin-top-right overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-[0_24px_64px_-18px_rgba(0,0,0,0.65)]"
        >
            {/* Top row: Avatar */}
            <div className="flex items-start justify-start">
              <div className="relative h-12 w-12 shrink-0">
                {user.photoURL ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={user.photoURL}
                    alt={user.name}
                    className="h-12 w-12 rounded-full border border-[var(--border-subtle)] object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-display text-[15px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                    {getInitials(user.name, user.email)}
                  </div>
                )}
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--bg-surface)] bg-[var(--signal-bull)]"
                />
              </div>
            </div>

            {/* Identity */}
            <div className="mt-3 min-w-0">
              <p className="truncate font-semibold text-[14.5px] tracking-[-0.015em] text-[var(--text-primary)]">
                {user.name}
              </p>
              <p className="truncate text-[12.5px] text-[var(--text-muted)]">
                {user.email}
              </p>
            </div>

            {/* Theme segmented toggle */}
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-[12.5px] text-[var(--text-muted)]">Theme</span>
              <div className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-0.5">
                <button
                  type="button"
                  onClick={() => onThemeChange("light")}
                  aria-label="Light theme"
                  aria-pressed={theme === "light"}
                  className={`inline-flex h-7 w-9 items-center justify-center rounded-[9px] transition-all cursor-pointer ${
                    theme === "light"
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-strong)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onThemeChange("dark")}
                  aria-label="Dark theme"
                  aria-pressed={theme === "dark"}
                  className={`inline-flex h-7 w-9 items-center justify-center rounded-[9px] transition-all cursor-pointer ${
                    theme === "dark"
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-strong)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="my-3.5 h-px bg-[var(--border-subtle)]" />

            {/* Navigation items */}
            <div className="space-y-0.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  router.push("/saved");
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-[13.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <SaveRibbonIcon className="h-[14px] w-[11px] text-[var(--text-secondary)]" />
                  <span>Saved stocks</span>
                </span>
                {symbols.length > 0 && (
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {symbols.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  router.push("/search");
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <Search className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>Search stocks</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  router.push("/privacy");
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <Shield className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>Privacy &amp; Terms</span>
              </button>
            </div>

            <div className="my-3 h-px bg-[var(--border-subtle)]" />

            {/* Sign out */}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setConfirmSignOut(true);
              }}
              className="flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <LogOut className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>Sign out</span>
              </span>
            </button>
          </div>
      )}

      {/* Sign out confirmation dialog rendered in body portal to escape header backdrop-blur */}
      {mounted &&
        confirmSignOut &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 touch-none overscroll-none"
            role="dialog"
            aria-modal="true"
            aria-labelledby="signout-confirm-title"
          >
            <div
              onClick={() => setConfirmSignOut(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-[4px] touch-none"
            />
            <div
              className="drawer-reveal relative z-10 w-full max-w-[340px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-[0_24px_64px_-18px_rgba(0,0,0,0.75)]"
            >
                  <h2
                    id="signout-confirm-title"
                    className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]"
                  >
                    Do you want to sign out?
                  </h2>
                  <div className="mt-5 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmSignOut(false)}
                      className="pressable h-9 rounded-xl border border-[var(--border-subtle)] bg-transparent px-4 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await signOut();
                        try {
                          window.sessionStorage.removeItem("scripr_last_stock");
                          window.sessionStorage.removeItem("scripr_home_scroll_y");
                          window.sessionStorage.removeItem("scripr_search_state");
                        } catch {}
                        window.location.href = "/";
                      }}
                      className="pressable h-9 rounded-xl bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-contrast)] transition-opacity hover:opacity-90 cursor-pointer"
                    >
                      Yes
                    </button>
                  </div>
                </div>
              </div>,
          document.body
        )}
    </div>
  );
}
