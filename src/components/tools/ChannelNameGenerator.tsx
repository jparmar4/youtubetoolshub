"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import CopyButton from "@/components/ui/CopyButton";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { FaUser, FaSpinner, FaStar, FaBolt, FaGem, FaRocket, FaTag, FaExternalLinkAlt, FaCheckCircle, FaTimesCircle } from "react-icons/fa";
import { saveHistory } from "@/lib/history";

const toneOptions = [
    { value: "fun", label: "Fun & Playful" },
    { value: "professional", label: "Professional" },
    { value: "luxury", label: "Luxury & Premium" },
    { value: "friendly", label: "Friendly & Approachable" },
    { value: "edgy", label: "Edgy & Bold" },
    { value: "educational", label: "Educational" },
    { value: "creative", label: "Creative & Artistic" },
    { value: "tech", label: "Tech & Modern" },
];

// New Interfaces
interface BrandName {
    name: string;
    vibe: string;
    score: number;
    reason: string;
}

// Map the keys "personalBrand", "creativeCompound" etc. to an array of BrandNames
type ChannelNameResults = Record<string, BrandName[]>;

const categoryInfo = [
    { key: "personalBrand", label: "Twist on Your Name", icon: FaUser, color: "blue", desc: "Builds personal authority" },
    { key: "creativeCompound", label: "Modern Compounds", icon: FaGem, color: "purple", desc: "Short & memorable (TechCrunch style)" },
    { key: "actionBased", label: "Action Verbs", icon: FaBolt, color: "yellow", desc: "Shows what you do (GetFit)" },
    { key: "abstractCool", label: "Abstract & Clean", icon: FaStar, color: "pink", desc: "Nike/Apple style branding" },
    { key: "descriptive", label: "SEO Descriptive", icon: FaTag, color: "green", desc: "Rankable names" },
];

function normalizeBrandList(val: unknown): BrandName[] {
    if (!Array.isArray(val)) return [];
    return val
        .map((entry): BrandName | null => {
            if (typeof entry === "string") {
                const trimmed = entry.trim();
                if (!trimmed) return null;
                return {
                    name: trimmed,
                    vibe: "Classic",
                    score: 85,
                    reason: "Standard generated name",
                };
            }
            if (entry && typeof entry === "object" && !Array.isArray(entry)) {
                const obj = entry as {
                    name?: unknown;
                    vibe?: unknown;
                    score?: unknown;
                    reason?: unknown;
                };
                if (typeof obj.name !== "string" || !obj.name.trim()) return null;
                const parsedScore =
                    typeof obj.score === "number"
                        ? obj.score
                        : typeof obj.score === "string"
                          ? Number(obj.score)
                          : NaN;
                return {
                    name: obj.name.trim(),
                    vibe: typeof obj.vibe === "string" && obj.vibe.trim() ? obj.vibe.trim() : "Classic",
                    score: Number.isFinite(parsedScore) ? Math.min(100, Math.max(0, Math.round(parsedScore))) : 85,
                    reason:
                        typeof obj.reason === "string" && obj.reason.trim()
                            ? obj.reason.trim()
                            : "Standard generated name",
                };
            }
            return null;
        })
        .filter((item): item is BrandName => item !== null);
}

export default function ChannelNameGenerator() {
    const [niche, setNiche] = useState("");
    const [nameSeed, setNameSeed] = useState("");
    const [tone, setTone] = useState("fun");
    const [names, setNames] = useState<ChannelNameResults | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [handleChecks, setHandleChecks] = useState<
        Record<string, "checking" | "available" | "taken" | "unknown">
    >({});

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();

    const handleGenerate = async () => {
        if (!niche.trim()) {
            setError("Please enter your niche or topic");
            return;
        }

        if (!checkLimit("youtube-channel-name-generator")) {
            return;
        }

        setError("");
        setLoading(true);
        setNames(null);
        setHandleChecks({});

        try {
            const combinedNiche = nameSeed.trim()
                ? `${niche.trim()} (incorporate creator name/seed "${nameSeed.trim()}" where natural)`
                : niche.trim();
            const response = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tool: "channel-name",
                    niche: combinedNiche,
                    tone: toneOptions.find(t => t.value === tone)?.label,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || data.error) {
                setError(
                    data?.error ||
                        (response.status === 503
                            ? "AI generation is temporarily unavailable. Please try again shortly."
                            : "Failed to generate names. Please try again.")
                );
                return;
            }

            // Handle both stringified JSON (possibly fenced) and pre-parsed object payloads
            let parsed: unknown = null;
            if (typeof data.result === "string") {
                try {
                    const resultStr = data.result.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
                    if (resultStr) {
                        parsed = JSON.parse(resultStr);
                    }
                } catch {
                    setError("Failed to parse generated channel names. Please try again.");
                    return;
                }
            } else if (data.result && typeof data.result === "object" && !Array.isArray(data.result)) {
                parsed = data.result;
            } else {
                setError("Invalid response format from AI generator. Please try again.");
                return;
            }

            // Normalize and validate category entries before rendering or consuming credits
            const normalized: ChannelNameResults = {};
            if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
                Object.keys(parsed).forEach(key => {
                    const cleaned = normalizeBrandList((parsed as Record<string, unknown>)[key]);
                    if (cleaned.length > 0) {
                        normalized[key] = cleaned;
                    }
                });
            }

            const renderedCount = categoryInfo.reduce(
                (sum, cat) => sum + (normalized[cat.key]?.length ?? 0),
                0
            );
            if (renderedCount === 0) {
                setError("No channel names were returned. Please try again.");
                return;
            }

            // Success! Increment usage only after verified non-empty results
            increment("youtube-channel-name-generator");
            setNames(normalized);

            // Save to Cloud History
            try {
                await saveHistory('youtube-channel-name-generator', {
                    niche,
                    tone,
                    result: normalized
                });
            } catch (error) {
                console.error("Failed to save to cloud history:", error);
            }

        } catch (err) {
            console.error("Generation error:", err);
            setError("Failed to generate names. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const getAllNames = () => {
        if (!names) return [];
        return categoryInfo.flatMap(cat => names[cat.key] || []).map(n => n.name);
    };

    const checkAvailability = async (name: string) => {
        const cleanName = name.replace(/[^a-zA-Z0-9._-]/g, "").toLowerCase();
        if (!cleanName) return;
        setHandleChecks((prev) => ({ ...prev, [name]: "checking" }));
        try {
            const resp = await fetch(`/api/channel-id?query=${encodeURIComponent(`@${cleanName}`)}`);
            const data = await resp.json().catch(() => null);
            if (resp.ok && data?.channelId) {
                setHandleChecks((prev) => ({ ...prev, [name]: "taken" }));
            } else if (resp.status === 404 || (resp.ok && !data?.channelId)) {
                setHandleChecks((prev) => ({ ...prev, [name]: "available" }));
            } else {
                setHandleChecks((prev) => ({ ...prev, [name]: "unknown" }));
            }
        } catch {
            setHandleChecks((prev) => ({ ...prev, [name]: "unknown" }));
        }
    };

    const handleCheckTop5 = async () => {
        const top = getAllNames().slice(0, 5);
        await Promise.all(top.map((n) => checkAvailability(n)));
    };

    const openHandleOnYouTube = (name: string) => {
        const cleanName = name.replace(/[^a-zA-Z0-9._-]/g, "").toLowerCase();
        if (!cleanName) return;
        window.open(`https://www.youtube.com/@${cleanName}`, "_blank", "noopener,noreferrer");
    };

    const activeStylesCount = names
        ? categoryInfo.filter(cat => (names[cat.key]?.length ?? 0) > 0).length
        : 0;
    const totalNamesCount = getAllNames().length;

    return (
        <ToolPageLayout
            title="AI Brand Name Consultant"
            slug="youtube-channel-name-generator"
            description="Get 15 assessed channel names. We analyze availability potential, brand vibe, and trust score."
        >
            <div className="space-y-6">
                <UsageBanner type="ai" toolSlug="youtube-channel-name-generator" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                {/* Input Section */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="md:col-span-2">
                        <Input
                            label="Your Niche / Content Topic"
                            placeholder="e.g., Coding for kids, Vegan Meal Prep, Retro Tech"
                            value={niche}
                            onChange={(e) => {
                                setNiche(e.target.value);
                                if (error) setError("");
                            }}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && !loading) {
                                    void handleGenerate();
                                }
                            }}
                        />
                    </div>
                    <Input
                        label="Your Name / Keyword Seed (Optional)"
                        placeholder="e.g., Sam, Studio, Forge"
                        value={nameSeed}
                        onChange={(e) => setNameSeed(e.target.value)}
                    />
                    <Select
                        label="Brand Personality"
                        options={toneOptions}
                        value={tone}
                        onChange={(e) => setTone(e.target.value)}
                    />
                </div>

                <Button onClick={handleGenerate} isLoading={loading} disabled={loading}>
                    {loading ? (
                        <>
                            <FaSpinner className="mr-2 animate-spin" />
                            Analyzing Brand Options...
                        </>
                    ) : (
                        <>
                            <FaRocket className="mr-2" />
                            Generate Brand Names
                        </>
                    )}
                </Button>


                {error && <ErrorNotice message={error} onRetry={() => setError("")} />}

                {loading && (
                    <div
                        className="bg-slate-50 rounded-xl p-8 text-center animate-pulse"
                        role="status"
                        aria-live="polite"
                    >
                        <FaUser className="w-10 h-10 mx-auto text-blue-500 mb-3" />
                        <p className="text-slate-600">Consulting branding engine...</p>
                    </div>
                )}

                {/* Empty state before first run */}
                {!loading && !error && !names && (
                    <ToolEmptyState
                        title="Brand name suggestions will appear here"
                        description="Enter your niche above to get 15 assessed channel names across five styles, each with a vibe and score."
                    />
                )}

                {/* Results Section */}
                {names && !loading && (
                    <div className="space-y-8 animate-fade-in">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-xl font-bold text-slate-900">
                                    Your Brand Portfolio
                                </h3>
                                <p className="text-sm text-slate-600">
                                    {totalNamesCount} curated {totalNamesCount === 1 ? "name" : "names"} across {activeStylesCount} {activeStylesCount === 1 ? "style" : "styles"}
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Button variant="outline" onClick={() => void handleCheckTop5()}>
                                    Check Top 5 @Handles Live
                                </Button>
                                <CopyButton
                                    text={getAllNames().join("\n")}
                                    variant="button"
                                    label="Copy Portfolio"
                                />
                            </div>
                        </div>

                        {/* Categorized Names */}
                        <div className="space-y-6">
                            {categoryInfo.map((cat) => {
                                const categoryNames = names[cat.key] || [];
                                if (categoryNames.length === 0) return null;

                                const Icon = cat.icon;
                                const colorClasses: Record<string, string> = {
                                    blue: "from-blue-700 to-cyan-700",
                                    purple: "from-purple-700 to-indigo-700",
                                    yellow: "from-amber-700 to-orange-700",
                                    pink: "from-rose-700 to-pink-700",
                                    green: "from-emerald-700 to-green-700",
                                };

                                return (
                                    <div key={cat.key} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                                        <div className={`px-5 py-3 bg-gradient-to-r ${colorClasses[cat.color]}`}>
                                            <div className="flex items-center gap-2 text-white">
                                                <Icon className="w-5 h-5" />
                                                <span className="font-bold text-lg">{cat.label}</span>
                                                <span className="text-white/95 text-sm hidden sm:inline">— {cat.desc}</span>
                                            </div>
                                        </div>

                                        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                                            {categoryNames.map((item, i) => (
                                                <div
                                                    key={i}
                                                    className="group relative bg-slate-50 hover:bg-white hover:shadow-md border border-transparent hover:border-slate-200 rounded-xl p-4 transition-all duration-200"
                                                >
                                                    <div className="flex justify-between items-start mb-2">
                                                        <span className="inline-block px-2 py-0.5 rounded text-[11px] uppercase font-bold tracking-wide bg-slate-200 text-slate-700">
                                                            {item.vibe}
                                                        </span>
                                                        <span className="text-xs font-bold text-emerald-700">
                                                            Score: {item.score}
                                                        </span>
                                                    </div>

                                                    <h4 className="text-lg font-bold text-slate-900 mb-1">
                                                        {item.name}
                                                    </h4>
                                                    <p className="text-xs text-slate-600 mb-3 line-clamp-2">
                                                        {item.reason}
                                                    </p>

                                                    <div className="space-y-2 pt-2 border-t border-slate-100">
                                                        <div className="flex items-center gap-2">
                                                            {handleChecks[item.name] === "available" ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openHandleOnYouTube(item.name)}
                                                                    className="cursor-pointer flex-1 flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md py-1.5"
                                                                >
                                                                    <FaCheckCircle className="w-3 h-3" />
                                                                    @Handle Free
                                                                </button>
                                                            ) : handleChecks[item.name] === "taken" ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openHandleOnYouTube(item.name)}
                                                                    className="cursor-pointer flex-1 flex items-center justify-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-md py-1.5"
                                                                >
                                                                    <FaTimesCircle className="w-3 h-3" />
                                                                    @Handle Taken
                                                                </button>
                                                            ) : handleChecks[item.name] === "unknown" ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openHandleOnYouTube(item.name)}
                                                                    className="cursor-pointer flex-1 flex items-center justify-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 rounded-md py-1.5"
                                                                >
                                                                    <FaExternalLinkAlt className="w-3 h-3" />
                                                                    Verify on YouTube ↗
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => void checkAvailability(item.name)}
                                                                    disabled={handleChecks[item.name] === "checking"}
                                                                    className="cursor-pointer flex-1 flex items-center justify-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md py-1.5 transition-colors disabled:opacity-60"
                                                                >
                                                                    {handleChecks[item.name] === "checking" ? (
                                                                        <FaSpinner className="w-3 h-3 animate-spin" />
                                                                    ) : (
                                                                        <FaExternalLinkAlt className="w-3 h-3" />
                                                                    )}
                                                                    {handleChecks[item.name] === "checking" ? "Checking..." : "Check @Handle"}
                                                                </button>
                                                            )}
                                                            <CopyButton text={item.name} />
                                                        </div>
                                                        {(() => {
                                                            const slug = item.name.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
                                                            if (!slug) return null;
                                                            return (
                                                                <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                                                                    <span>Cross-check:</span>
                                                                    <div className="flex items-center gap-2">
                                                                        <a href={`https://www.instagram.com/${slug}/`} target="_blank" rel="noopener noreferrer" className="hover:text-purple-700">IG</a>
                                                                        <a href={`https://www.tiktok.com/@${slug}`} target="_blank" rel="noopener noreferrer" className="hover:text-purple-700">TikTok</a>
                                                                        <a href={`https://x.com/${slug}`} target="_blank" rel="noopener noreferrer" className="hover:text-purple-700">X</a>
                                                                        <a href={`https://www.namecheap.com/domains/registration/results/?domain=${slug}.com`} target="_blank" rel="noopener noreferrer" className="hover:text-purple-700">.com</a>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })()}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Tips */}
                        <div className="bg-blue-50 rounded-xl p-4">
                            <h4 className="font-medium text-blue-900 mb-2">
                                ✅ Before You Decide
                            </h4>
                            <ul className="text-sm text-blue-700 space-y-1">
                                <li>• Check if @username is available on YouTube, Instagram & Twitter</li>
                                <li>• Say it out loud - is it easy to spell when heard?</li>
                                <li>• Search YouTube to make sure no big channel has a similar name</li>
                                <li>• Consider if it still works if you expand your content later</li>
                            </ul>
                        </div>
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
