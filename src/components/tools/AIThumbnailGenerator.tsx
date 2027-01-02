"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import PresetPills from "@/components/ui/PresetPills";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import ThumbnailCanvasComposer from "@/components/tools/ThumbnailCanvasComposer";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import { useUsage } from "@/hooks/useUsage";
import { saveHistory } from "@/lib/history";
import { FaMagic, FaDownload, FaSpinner, FaImage, FaFont } from "react-icons/fa";

const styleOptions = [
    { value: "gaming", label: "Gaming" },
    { value: "tech", label: "Tech / Reviews" },
    { value: "vlog", label: "Vlog / Lifestyle" },
    { value: "education", label: "Education" },
    { value: "entertainment", label: "Entertainment" },
    { value: "business", label: "Business" },
    { value: "kids", label: "Kids / Family" },
    { value: "cooking", label: "Cooking / Food" },
];

const examplePrompts = [
    "Person with surprised face looking at phone, bright yellow background",
    "Mysterious hooded figure in dark forest with glowing eyes",
    "Delicious pizza with steam rising, rustic wooden table",
    "Futuristic gaming setup with RGB lights and multiple monitors",
    "Happy family cooking together in modern kitchen",
];

function buildDefaultThumbnailFilename(index: number) {
    return `youtube-thumbnail-${index + 1}-${Date.now()}.webp`;
}

function AIThumbnailSearchSync({
    onSyncParams,
}: {
    onSyncParams: (prompt: string, overlay: string) => void;
}) {
    const searchParams = useSearchParams();
    const urlPrompt = searchParams.get("prompt") || searchParams.get("topic") || "";
    const urlOverlay = searchParams.get("overlay") || "";

    useEffect(() => {
        if (!urlPrompt && !urlOverlay) return;
        let cancelled = false;
        Promise.resolve().then(() => {
            if (!cancelled) onSyncParams(urlPrompt, urlOverlay);
        });
        return () => {
            cancelled = true;
        };
    }, [urlPrompt, urlOverlay, onSyncParams]);

    return null;
}

export default function AIThumbnailGenerator() {
    const [prompt, setPrompt] = useState("");
    const [style, setStyle] = useState("entertainment");
    const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16">("16:9");
    const [initialOverlayText, setInitialOverlayText] = useState("BIG REVEAL");
    const [composerImageUrl, setComposerImageUrl] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [generatedImages, setGeneratedImages] = useState<string[]>([]);
    const [demoNotice, setDemoNotice] = useState("");
    const [error, setError] = useState("");
    const [activePreset, setActivePreset] = useState<string | null>(null);

    const handleSyncParams = useCallback((nextPrompt: string, nextOverlay: string) => {
        if (nextPrompt) setPrompt(nextPrompt);
        if (nextOverlay) setInitialOverlayText(nextOverlay);
    }, []);

    const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();

    const handleGenerate = async () => {
        if (!prompt.trim()) {
            setError("Please enter a description for your thumbnail");
            return;
        }

        if (!checkLimit("youtube-ai-thumbnail-generator")) {
            return;
        }

        setError("");
        setDemoNotice("");
        setLoading(true);
        setGeneratedImages([]);
        setComposerImageUrl(null);

        try {
            const response = await fetch("/api/generate-image", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    prompt,
                    style,
                    aspectRatio,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok || !data || !data.success || !Array.isArray(data.images)) {
                const serverError =
                    data && typeof data.error === "string" && data.error.trim()
                        ? data.error.trim()
                        : `Failed to generate thumbnails (${response.status}). Please try again.`;
                throw new Error(serverError);
            }

            const validImages = data.images.filter(
                (img: unknown): img is string => typeof img === "string" && img.trim().length > 0,
            );

            if (validImages.length === 0) {
                throw new Error("No thumbnail images were returned. Please try again.");
            }

            const isDemoResponse = Boolean(data.demo);
            if (typeof data.message === "string" && data.message.trim()) {
                if (/\.env|replicate_api_token|demo/i.test(data.message)) {
                    setDemoNotice("Preview mode active — showing sample thumbnails (no AI credit charged).");
                } else {
                    setDemoNotice(data.message.trim());
                }
            }

            // Success! Only charge credits & write Cloud History for real AI renders (never demo placeholders)
            setGeneratedImages(validImages);
            if (!isDemoResponse) {
                increment("youtube-ai-thumbnail-generator");
                try {
                    await saveHistory('youtube-ai-thumbnail-generator', {
                        prompt,
                        style,
                        images: validImages
                    });
                } catch (error) {
                    console.error("Failed to save to cloud history:", error);
                }
            }
        } catch (err) {
            console.error("Generation error:", err);
            setError(
                err instanceof Error && err.message
                    ? err.message
                    : "Failed to generate thumbnails. Please try again.",
            );
        } finally {
            setLoading(false);
        }
    };
    const handleDownload = async (imageUrl: string, index: number) => {
        try {
            if (imageUrl.startsWith("data:") || imageUrl.startsWith("/")) {
                const a = document.createElement("a");
                a.href = imageUrl;
                a.download = buildDefaultThumbnailFilename(index);
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                return;
            }

            const proxyUrl = `/api/download-image?url=${encodeURIComponent(imageUrl)}`;
            const response = await fetch(proxyUrl);

            if (!response.ok) {
                throw new Error("Failed to fetch image");
            }

            const contentDisposition = response.headers.get("Content-Disposition");
            let filename = buildDefaultThumbnailFilename(index);

            if (contentDisposition) {
                const match = contentDisposition.match(/filename="(.+?)"/);
                if (match && match[1]) {
                    filename = match[1];
                }
            }

            const blob = await response.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = blobUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(blobUrl);
            document.body.removeChild(a);
        } catch (error) {
            console.error("Download error:", error);
            setError("Failed to download image. Please try again.");
        }
    };
    // ... (existing functions)

    return (
        <ToolPageLayout
            title="AI YouTube Thumbnail Generator"
            slug="youtube-ai-thumbnail-generator"
            description="Generate 2 stunning thumbnail options with AI - pick the best one"
        >
            <div className="space-y-6">
                <Suspense fallback={null}>
                    <AIThumbnailSearchSync onSyncParams={handleSyncParams} />
                </Suspense>
                <UsageBanner type="image" toolSlug="youtube-ai-thumbnail-generator" />
                <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

                {/* Input Section */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        void handleGenerate();
                    }}
                    className="space-y-4"
                >
                    <Input
                        label="Describe Your Thumbnail"
                        placeholder="e.g., Person looking shocked at laptop screen with vibrant colors"
                        value={prompt}
                        onChange={(e) => {
                            setPrompt(e.target.value);
                            setActivePreset(null);
                        }}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Select
                            label="Thumbnail Style"
                            options={styleOptions}
                            value={style}
                            onChange={(e) => setStyle(e.target.value)}
                        />
                        <Select
                            label="Aspect Ratio"
                            options={[
                                { value: "16:9", label: "16:9 Standard YouTube (1280×720)" },
                                { value: "9:16", label: "9:16 Shorts Cover (1080×1920)" },
                            ]}
                            value={aspectRatio}
                            onChange={(e) => setAspectRatio(e.target.value === "9:16" ? "9:16" : "16:9")}
                        />
                        <div className="flex items-end">
                            <Button
                                type="submit"
                                isLoading={loading}
                                disabled={loading}
                                className="w-full"
                            >
                                {loading ? (
                                    <>
                                        <FaSpinner className="mr-2 animate-spin" />
                                        Generating 2 Options...
                                    </>
                                ) : (
                                    <>
                                        <FaMagic className="mr-2" />
                                        Generate Thumbnails
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                </form>

                {error && <ErrorNotice message={error} onRetry={() => void handleGenerate()} />}

                {demoNotice && !error && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
                        {demoNotice}
                    </div>
                )}


                {/* Example Prompts */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4">
                    <p className="text-sm font-medium text-slate-700 mb-3">
                        Try these example prompts:
                    </p>
                    <PresetPills
                        label="Example prompts"
                        options={examplePrompts.map((example, i) => ({
                            id: `preset-${i}`,
                            label: example.length > 40 ? example.substring(0, 40) + "..." : example,
                        }))}
                        activeId={activePreset}
                        onSelect={(id) => {
                            const example = examplePrompts[Number(id.replace("preset-", ""))];
                            if (!example) return;
                            setActivePreset(id);
                            setPrompt(example);
                        }}
                    />
                </div>

                {/* Loading State */}
                {loading && (
                    <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl p-12 text-center" role="status" aria-live="polite">
                        <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-to-r from-purple-500 to-emerald-500 flex items-center justify-center animate-pulse">
                            <FaImage className="w-10 h-10 text-white" />
                        </div>
                        <h3 className="text-xl font-semibold text-slate-900 mb-2">
                            Creating 2 Thumbnail Options...
                        </h3>
                        <p className="text-slate-600">
                            This usually takes 10-15 seconds
                        </p>
                    </div>
                )}

                {/* Empty state before first generation */}
                {!loading && !error && generatedImages.length === 0 && (
                    <ToolEmptyState
                        title="Generated thumbnails will appear here"
                        description="Describe your thumbnail above or tap an example prompt — each run creates two AI-generated options in your chosen style to pick from."
                    />
                )}

                {/* Generated Images - Side by Side */}
                {generatedImages.length > 0 && !loading && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-semibold text-slate-900">
                                Choose Your Thumbnail
                            </h3>
                            <span className="text-sm text-slate-600">
                                {generatedImages.length} options generated
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {generatedImages.map((imageUrl, index) => (
                                <div key={index} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm font-semibold text-slate-700">
                                            Option {index + 1}
                                        </span>
                                        <span className="text-xs px-2.5 py-0.5 bg-purple-100 text-purple-700 rounded-full font-semibold">
                                            AI Generated
                                        </span>
                                    </div>
                                    <div className={`${aspectRatio === "9:16" ? "aspect-[9/16] max-w-[260px] mx-auto" : "aspect-video"} rounded-xl overflow-hidden bg-slate-200`}>
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            key={imageUrl}
                                            src={imageUrl}
                                            alt={`Generated thumbnail option ${index + 1}`}
                                            className="w-full h-full object-cover"
                                            onError={(e) => {
                                                const target = e.currentTarget;
                                                if (target.dataset.fallbackApplied === "1") return;
                                                target.dataset.fallbackApplied = "1";
                                                target.src = "/placeholder-thumbnail.svg";
                                            }}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Button
                                            onClick={() => handleDownload(imageUrl, index)}
                                            className="w-full"
                                            variant={index === 0 ? "primary" : "secondary"}
                                        >
                                            <FaDownload className="mr-1.5" />
                                            Download
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setComposerImageUrl(imageUrl)}
                                            className="w-full"
                                        >
                                            <FaFont className="mr-1.5" />
                                            Add Text Overlay
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {composerImageUrl && (
                            <ThumbnailCanvasComposer
                                key={composerImageUrl}
                                imageUrl={composerImageUrl}
                                initialText={initialOverlayText}
                                aspect={aspectRatio}
                                onClose={() => setComposerImageUrl(null)}
                            />
                        )}

                        {/* Generate More Button */}
                        <div className="flex flex-wrap items-center justify-center gap-3">
                            <Button variant="secondary" onClick={handleGenerate}>
                                <FaMagic className="mr-2" />
                                Generate 2 More Options
                            </Button>
                            <Link
                                href="/tools/youtube-thumbnail-comparator"
                                className="inline-flex items-center px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 hover:border-purple-300 hover:text-purple-700"
                            >
                                Blind A/B Compare →
                            </Link>
                            <Link
                                href="/tools/thumbnail-critique"
                                className="inline-flex items-center px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 hover:border-purple-300 hover:text-purple-700"
                            >
                                Run Vision AI Critique →
                            </Link>
                        </div>

                        <div className="bg-blue-50 border border-blue-200/80 rounded-xl p-4">
                            <p className="text-sm text-blue-800">
                                <strong>Tip:</strong> Add text overlays to your thumbnail using image editing
                                software or try our <strong>Thumbnail Text Generator</strong> tool for catchy text ideas!
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </ToolPageLayout>
    );
}
