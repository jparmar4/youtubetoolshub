"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import {
    AI_FREE_DAILY_CREDITS,
    AI_GUEST_DAILY_CREDITS,
    AI_PRO_DAILY_IMAGE_LIMIT,
    fetchUserUsage,
    fetchSubscriptionStatus,
    getLocalUsage,
    incrementLocalUsage,
    getToolLimit,
    getTotalAiCreditsUsed,
    isAiCreditTool,
} from "@/lib/usage";

export type LimitReason = "auth" | "limit" | null;

interface UsageContextType {
    usageMap: Record<string, number>;
    isPro: boolean;
    isAuthenticated: boolean;
    loading: boolean;
    limitReachedTool: string | null;
    limitReason: LimitReason;
    checkLimit: (slug: string) => boolean;
    increment: (slug: string) => Promise<void>;
    checkAndIncrement: (slug: string) => Promise<boolean>;
    refreshUsage: () => Promise<void>;
    closeLimitModal: () => void;
    getStats: (slug: string) => {
        used: number;
        limit: number | string;
        remaining: number | string;
        isPro: boolean;
        isAuthenticated: boolean;
        loading: boolean;
        isSharedAiPool: boolean;
    };
    summary: {
        isPro: boolean;
        isAuthenticated: boolean;
        aiLimit: number | string;
        aiUsed: number;
        aiRemaining: number | string;
        imageLimit: number | string;
        imageUsed: number;
        imageRemaining: number | string;
    };
}

const UsageContext = createContext<UsageContextType | undefined>(undefined);

function syncProCookie(isPro: boolean) {
    if (typeof document === "undefined") return;
    try {
        if (isPro) {
            document.cookie = "yt_is_pro=1; path=/; max-age=86400; SameSite=Lax";
        } else {
            document.cookie = "yt_is_pro=; path=/; max-age=0; SameSite=Lax";
        }
    } catch {
        // ignore cookie write errors
    }
}

export function UsageProvider({ children }: { children: React.ReactNode }) {
    const { status } = useSession();
    const isAuthenticated = status === "authenticated";
    const [usageMap, setUsageMap] = useState<Record<string, number>>({});
    const [isPro, setIsPro] = useState(false);
    const [loading, setLoading] = useState(true);
    const [limitReachedTool, setLimitReachedTool] = useState<string | null>(null);
    const [limitReason, setLimitReason] = useState<LimitReason>(null);

    const fetchServerUsage = useCallback(async () => {
        try {
            const [usageData, proStatus] = await Promise.all([
                fetchUserUsage(),
                fetchSubscriptionStatus(),
            ]);

            return {
                usageData: usageData ?? {},
                proStatus,
            };
        } catch (error) {
            console.error("Failed to load usage/sub:", error);
            return {
                usageData: {},
                proStatus: false,
            };
        }
    }, []);

    const refreshUsage = useCallback(async () => {
        if (status !== "authenticated") {
            setUsageMap(getLocalUsage());
            setIsPro(false);
            syncProCookie(false);
            setLoading(false);
            return;
        }
        const { usageData, proStatus } = await fetchServerUsage();
        setUsageMap(usageData);
        setIsPro(proStatus);
        syncProCookie(proStatus);
        setLoading(false);
    }, [status, fetchServerUsage]);

    // Load authenticated member usage & subscription; guests receive local trial tracking
    useEffect(() => {
        if (status === "loading") return;

        let cancelled = false;

        if (status !== "authenticated") {
            void Promise.resolve().then(() => {
                if (cancelled) return;
                setUsageMap(getLocalUsage());
                setIsPro(false);
                syncProCookie(false);
                setLoading(false);
            });
            return () => {
                cancelled = true;
            };
        }

        void fetchServerUsage().then(({ usageData, proStatus }) => {
            if (cancelled) return;
            setUsageMap(usageData);
            setIsPro(proStatus);
            syncProCookie(proStatus);
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [status, fetchServerUsage]);

    // Check limit: guests get 2 free browser trials / 24h; signed-in free members get 5 / 24h; Pro is unlimited
    const checkLimit = useCallback((slug: string): boolean => {
        if (!isAiCreditTool(slug)) return true;

        if (isPro) return true;

        const totalUsed = getTotalAiCreditsUsed(usageMap);

        if (status !== "authenticated") {
            const guestCap = slug === "youtube-ai-thumbnail-generator" ? 1 : AI_GUEST_DAILY_CREDITS;
            if (totalUsed >= guestCap) {
                setLimitReason("auth");
                setLimitReachedTool(slug);
                return false;
            }
            return true;
        }

        if (totalUsed >= AI_FREE_DAILY_CREDITS) {
            setLimitReason("limit");
            setLimitReachedTool(slug);
            return false;
        }
        return true;
    }, [status, usageMap, isPro]);

    // Increment usage
    const increment = useCallback(async (slug: string) => {
        if (!isAiCreditTool(slug)) {
            return;
        }

        if (status !== "authenticated") {
            incrementLocalUsage(slug);
            setUsageMap(getLocalUsage());
            return;
        }

        // Optimistic update — authoritative DB increments for AI tools are
        // performed once inside the server API routes (/api/generate,
        // /api/generate-image, /api/thumbnail-critique) via recordServerAiCredit()
        // so we must NOT fire a second POST /api/usage write that double-charges.
        setUsageMap(prev => ({
            ...prev,
            [slug]: (prev[slug] || 0) + 1
        }));
    }, [status]);

    const checkAndIncrement = useCallback(async (slug: string): Promise<boolean> => {
        if (!checkLimit(slug)) {
            return false;
        }
        await increment(slug);
        return true;
    }, [checkLimit, increment]);

    const closeLimitModal = useCallback(() => {
        setLimitReachedTool(null);
        setLimitReason(null);
    }, []);

    const totalAiUsed = useMemo(() => getTotalAiCreditsUsed(usageMap), [usageMap]);

    const getStats = useCallback((slug: string) => {
        if (!isAiCreditTool(slug)) {
            return {
                used: 0,
                limit: "Unlimited",
                remaining: "Unlimited",
                isPro,
                isAuthenticated,
                loading,
                isSharedAiPool: false,
            };
        }

        if (!isAuthenticated) {
            const guestLimit = slug === "youtube-ai-thumbnail-generator" ? 1 : AI_GUEST_DAILY_CREDITS;
            return {
                used: totalAiUsed,
                limit: guestLimit,
                remaining: Math.max(0, guestLimit - totalAiUsed),
                isPro: false,
                isAuthenticated: false,
                loading,
                isSharedAiPool: true,
            };
        }

        const limit = getToolLimit(slug, isPro);
        return {
            used: totalAiUsed,
            limit: limit === Infinity ? "Unlimited" : limit,
            remaining: limit === Infinity ? "Unlimited" : Math.max(0, limit - totalAiUsed),
            isPro,
            isAuthenticated,
            loading,
            isSharedAiPool: true,
        };
    }, [totalAiUsed, isPro, isAuthenticated, loading]);

    const getSummary = useCallback(() => {
        const aiLimit = isPro ? Infinity : isAuthenticated ? AI_FREE_DAILY_CREDITS : AI_GUEST_DAILY_CREDITS;
        const aiRemaining = aiLimit === Infinity ? "Unlimited" : Math.max(0, aiLimit - totalAiUsed);
        const imageUsed = usageMap["youtube-ai-thumbnail-generator"] || 0;
        const imageLimit = isPro ? AI_PRO_DAILY_IMAGE_LIMIT : aiLimit;

        return {
            isPro,
            isAuthenticated,
            aiLimit: aiLimit === Infinity ? "Unlimited" : aiLimit,
            aiUsed: totalAiUsed,
            aiRemaining,
            imageLimit: imageLimit === Infinity ? "Unlimited" : imageLimit,
            imageUsed: isPro ? imageUsed : totalAiUsed,
            imageRemaining: isPro
                ? Math.max(0, AI_PRO_DAILY_IMAGE_LIMIT - imageUsed)
                : aiRemaining,
        };
    }, [totalAiUsed, usageMap, isPro, isAuthenticated]);

    const value = useMemo(() => ({
        usageMap,
        isPro,
        isAuthenticated,
        loading,
        limitReachedTool,
        limitReason,
        checkLimit,
        increment,
        checkAndIncrement,
        refreshUsage,
        closeLimitModal,
        getStats,
        summary: getSummary()
    }), [
        usageMap,
        isPro,
        isAuthenticated,
        loading,
        limitReachedTool,
        limitReason,
        checkLimit,
        increment,
        checkAndIncrement,
        refreshUsage,
        closeLimitModal,
        getStats,
        getSummary,
    ]);

    return (
        <UsageContext.Provider value={value}>
            {children}
        </UsageContext.Provider>
    );
}

export function useUsageContext() {
    const context = useContext(UsageContext);
    if (context === undefined) {
        throw new Error("useUsageContext must be used within a UsageProvider");
    }
    return context;
}

/** Safe optional hook for components that may render outside UsageProvider (e.g., error boundaries) */
export function useOptionalUsageContext() {
    return useContext(UsageContext);
}
