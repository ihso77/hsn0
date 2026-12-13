"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface CarouselProps {
  children: React.ReactNode;
  className?: string;
  showArrows?: boolean;
}

export function Carousel({ children, className, showArrows = true }: CarouselProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = () => {
    const el = containerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateScrollState);
    updateScrollState();
    return () => el.removeEventListener("scroll", updateScrollState);
  }, []);

  const scroll = (amount: number) => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollBy({ left: amount, behavior: "smooth" });
  };

  return (
    <div className={cn("relative", className)}>
      <div
        ref={containerRef}
        className="flex flex-nowrap overflow-x-auto no-scrollbar scroll-smooth pb-2"
        onScroll={updateScrollState}
      >
        {children}
      </div>
      {showArrows && canScrollLeft && (
        <button
          type="button"
          onClick={() => scroll(-320)}
          className="absolute left-0 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-hsn-black text-white hover:bg-hsn-red"
          aria-label="السابق"
        >
          <ArrowLeft size={18} />
        </button>
      )}
      {showArrows && canScrollRight && (
        <button
          type="button"
          onClick={() => scroll(320)}
          className="absolute right-0 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-hsn-black text-white hover:bg-hsn-red"
          aria-label="التالي"
        >
          <ArrowRight size={18} />
        </button>
      )}
    </div>
  );
}
