"use client";

import { ReactNode, useEffect, useRef } from "react";

interface ScrollRevealProps {
    children: ReactNode;
    className?: string;
    /** Extra transition delay in ms (for simple stagger effects). */
    delay?: number;
}

/**
 * Reveals a below-fold section with a one-time fade-up when it first scrolls
 * into view. Content is always server-rendered (SEO-safe).
 * Uses IntersectionObserver's cached layout rect instead of calling
 * getBoundingClientRect() synchronously on mount so mobile hydration avoids
 * forced reflows (protects INP & TBT) and never causes CLS.
 */
export default function ScrollReveal({ children, className = "", delay = 0 }: ScrollRevealProps) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = ref.current;
        if (!el || typeof IntersectionObserver === "undefined") return;

        let initialized = false;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry) return;
                if (!initialized) {
                    initialized = true;
                    // Already in view or above fold at mount -> stay visible, zero flash
                    if (entry.isIntersecting || entry.boundingClientRect.top <= 0) {
                        observer.disconnect();
                        return;
                    }
                    el.classList.add("reveal-pending");
                    return;
                }
                if (!entry.isIntersecting) return;
                el.classList.add("is-visible");
                el.classList.remove("reveal-pending");
                observer.disconnect();
            },
            { rootMargin: "0px 0px -10% 0px" },
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    return (
        <div ref={ref} className={`scroll-reveal ${className}`} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
            {children}
        </div>
    );
}
