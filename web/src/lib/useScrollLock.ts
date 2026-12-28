"use client";

import { useEffect } from "react";

let activeLocks = 0;
let savedScrollY = 0;
let savedStyles: {
  htmlOverflow: string;
  htmlOverscroll: string;
  bodyOverflow: string;
  bodyPosition: string;
  bodyTop: string;
  bodyLeft: string;
  bodyRight: string;
  bodyWidth: string;
  bodyPaddingRight: string;
} | null = null;

/**
 * Bulletproof cross-browser background scroll lock (iOS Safari, Android Chrome, Desktop).
 * Uses position:fixed with scrollY preservation, scrollbar width compensation, and reference counting.
 */
export function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked || typeof window === "undefined") return;

    if (activeLocks === 0) {
      const html = document.documentElement;
      const body = document.body;
      savedScrollY = window.scrollY || window.pageYOffset || 0;
      const scrollbarGap = Math.max(0, window.innerWidth - html.clientWidth);

      savedStyles = {
        htmlOverflow: html.style.overflow,
        htmlOverscroll: html.style.overscrollBehavior,
        bodyOverflow: body.style.overflow,
        bodyPosition: body.style.position,
        bodyTop: body.style.top,
        bodyLeft: body.style.left,
        bodyRight: body.style.right,
        bodyWidth: body.style.width,
        bodyPaddingRight: body.style.paddingRight,
      };

      html.style.overflow = "hidden";
      html.style.overscrollBehavior = "none";
      body.style.overflow = "hidden";
      body.style.position = "fixed";
      body.style.top = `-${savedScrollY}px`;
      body.style.left = "0";
      body.style.right = "0";
      body.style.width = "100%";
      if (scrollbarGap > 0) {
        body.style.paddingRight = `${scrollbarGap}px`;
      }
    }
    activeLocks += 1;

    return () => {
      activeLocks = Math.max(0, activeLocks - 1);
      if (activeLocks === 0 && savedStyles) {
        const html = document.documentElement;
        const body = document.body;
        const y = savedScrollY;
        const prev = savedStyles;
        savedStyles = null;

        html.style.overflow = prev.htmlOverflow;
        html.style.overscrollBehavior = prev.htmlOverscroll;
        body.style.overflow = prev.bodyOverflow;
        body.style.position = prev.bodyPosition;
        body.style.top = prev.bodyTop;
        body.style.left = prev.bodyLeft;
        body.style.right = prev.bodyRight;
        body.style.width = prev.bodyWidth;
        body.style.paddingRight = prev.bodyPaddingRight;

        window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior });
      }
    };
  }, [locked]);
}
