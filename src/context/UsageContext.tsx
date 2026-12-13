"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import {
    AI_FREE_DAILY_CREDITS,
    fetchUserUsage,
    incrementUserUsage,
    fetchSubscriptionStatus,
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

    // Load authenticated member usage & subscription; guests hold zero AI credits
    useEffect(() => {
        if (status === "loading") return;

        let cancelled = false;

        if (status !== "authenticated") {
            void Promise.resolve().then(() => {
                if (cancelled) return;
                setUsageMap({});
                setIsPro(false);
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
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [status, fetchServerUsage]);

    // Check limit (AI tools require Sign In and share a 2-credit/24h pool for free members)
    const checkLimit = useCallback((slug: string): boolean => {
        if (!isAiCreditTool(slug)) return true;

        if (status !== "authenticated") {
            setLimitReason("auth");
            setLimitReachedTool(slug);
            return false;
        }

        if (isPro) return true;

        const totalUsed = getTotalAiCreditsUsed(usageMap);
        if (totalUsed >= AI_FREE_DAILY_CREDITS) {
            setLimitReason("limit");
            setLimitReachedTool(slug);
            return false;
        }
        return true;
    }, [status, usageMap, isPro]);

    // Increment usage
    const increment = useCallback(async (slug: string) => {
        if (!isAiCreditTool(slug) || status !== "authenticated") {
            return;
        }

        // Optimistic update
        setUsageMap(prev => ({
            ...prev,
            [slug]: (prev[slug] || 0) + 1
        }));

        try {
            await incrementUserUsage(slug);
        } catch {
            console.error("Server increment failed — reverting optimistic update");
            setUsageMap(prev => ({
                ...prev,
                [slug]: Math.max(0, (prev[slug] || 1) - 1),
            }));
        }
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
        const aiLimit = isPro ? Infinity : AI_FREE_DAILY_CREDITS;
        const aiRemaining = aiLimit === Infinity ? "Unlimited" : Math.max(0, aiLimit - totalAiUsed);

        return {
            isPro,
            isAuthenticated,
            aiLimit: aiLimit === Infinity ? "Unlimited" : aiLimit,
            aiUsed: totalAiUsed,
            aiRemaining,
            imageLimit: aiLimit === Infinity ? "Unlimited" : aiLimit,
            imageUsed: totalAiUsed,
            imageRemaining: aiRemaining,
        };
    }, [totalAiUsed, isPro, isAuthenticated]);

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
