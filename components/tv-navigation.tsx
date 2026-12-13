"use client";

import { useEffect } from "react";
import { getTvKey } from "@/lib/tv-input";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const EDITABLE_SELECTOR =
  'input, textarea, select, [contenteditable="true"], video, [role="slider"]';

type Direction = "left" | "right" | "up" | "down";

export function TvNavigation() {
  useEffect(() => {
    const isTvBrowser =
      /SmartTV|HbbTV|Web0S|WebOS|Tizen|NetCast|Philips|Android|Google TV|BRAVIA|MIBOX|SHIELD/i.test(
        navigator.userAgent,
      );

    const handleKeyDown = (event: KeyboardEvent) => {
      const directionByKey: Record<string, Direction> = {
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowUp: "up",
        ArrowDown: "down",
      };
      const direction = directionByKey[getTvKey(event.key, event.keyCode)];
      if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;

      const target = event.target;
      if (target instanceof HTMLElement && target.closest(EDITABLE_SELECTOR)) return;

      const focusable = Array.from(
        document.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => {
        const style = window.getComputedStyle(element);
        return (
          element.getClientRects().length > 0 &&
          style.visibility !== "hidden" &&
          !element.closest('[aria-hidden="true"], [inert]')
        );
      });
      if (focusable.length === 0) return;

      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || active === document.body || !focusable.includes(active)) {
        if (!isTvBrowser) return;
        event.preventDefault();
        focusable[0].focus();
        return;
      }

      const currentRect = active.getBoundingClientRect();
      const currentX = currentRect.left + currentRect.width / 2;
      const currentY = currentRect.top + currentRect.height / 2;
      let next: HTMLElement | null = null;
      let bestScore = Number.POSITIVE_INFINITY;

      for (const element of focusable) {
        if (element === active) continue;
        const rect = element.getBoundingClientRect();
        const dx = rect.left + rect.width / 2 - currentX;
        const dy = rect.top + rect.height / 2 - currentY;
        const primary =
          direction === "left" ? -dx :
          direction === "right" ? dx :
          direction === "up" ? -dy : dy;
        if (primary <= 1) continue;

        const cross = direction === "left" || direction === "right" ? Math.abs(dy) : Math.abs(dx);
        const score = primary + cross * 1.7;
        if (score < bestScore) {
          bestScore = score;
          next = element;
        }
      }

      if (next) {
        event.preventDefault();
        next.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return null;
}
