"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { getHistory, deleteHistory, HistoryItem } from "@/lib/history";
import { getToolMetaBySlug } from "@/config/tool-meta";
import { FaHistory, FaSearch, FaFilter, FaTrash, FaImage, FaFileAlt, FaVideo, FaHashtag, FaCalendarAlt, FaExclamationCircle } from "react-icons/fa";
import { motion, AnimatePresence } from "framer-motion";
import Select from "@/components/ui/Select";
import { formatDate } from "@/lib/utils";
import CopyButton from "@/components/ui/CopyButton";
import Image from "next/image";

export default function HistoryPage() {
    const { status: sessionStatus } = useSession();
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [toolFilter, setToolFilter] = useState("all");

    const fetchHistoryData = useCallback(async () => {
        try {
            const data = await getHistory();
            return { data, error: "" };
        } catch (err) {
            console.error("Failed to load history", err);
            return { data: null, error: "Failed to load history. Please try again." };
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        fetchHistoryData().then((res) => {
            if (cancelled) return;
            if (res.data) {
                setHistory(res.data);
            }
            if (res.error) {
                setError(res.error);
            }
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [fetchHistoryData]);

    const handleDelete = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm("Are you sure you want to delete this item?")) return;

        try {
            await deleteHistory(id);
            setHistory(prev => prev.filter(item => item.id !== id));
        } catch (err) {
            console.error("Failed to delete item", err);
            alert("Failed to delete item");
        }
    };

    const filteredHistory = history.filter(item => {
        const matchesSearch = searchTerm === "" ||
            JSON.stringify(item.content).toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.tool_slug.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesTool = toolFilter === "all" || item.tool_slug === toolFilter;

        return matchesSearch && matchesTool;
    });

    // Extract unique tools for filter dropdown
    const toolOptions = [
        { value: "all", label: "All Tools" },
        ...Array.from(new Set(history.map(item => item.tool_slug))).map(slug => ({
            value: slug,
            label: slug.replace('youtube-', '').replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
        }))
    ];

    return (
        <div className="min-h-screen bg-slate-50 pt-10 sm:pt-14 pb-16 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
            {/* Background Decor */}
            <div className="absolute top-0 left-0 right-0 h-[500px] bg-gradient-to-br from-purple-100/50 via-fuchsia-50/30 to-transparent pointer-events-none" />

            <div className="max-w-7xl mx-auto space-y-8 relative z-10">

                {/* Header */}
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 border-b border-slate-200 pb-8">
                    <div>
                        <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-bold uppercase tracking-wider mb-4"
                        >
                            <FaHistory /> Cloud History
                        </motion.div>
                        <motion.h1
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 }}
                            className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight mb-2 font-outfit"
                        >
                            Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-fuchsia-600">Creative Vault</span>
                        </motion.h1>
                        <motion.p
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 0.2 }}
                            className="text-lg text-slate-600 max-w-2xl"
                        >
                            Access, manage, and reuse your AI-generated content from any device.
                        </motion.p>
                    </div>

                    {/* Controls */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto"
                    >
                        <div className="relative flex-1 sm:w-64">
                            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                            <input
                                type="text"
                                placeholder="Search history..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all text-slate-900 placeholder:text-slate-500"
                            />
                        </div>
                        <div className="relative w-full sm:w-64">
                            <Select
                                options={toolOptions}
                                value={toolFilter}
                                onChange={(e) => setToolFilter(e.target.value)}
                                icon={<FaFilter />}
                                className="!py-3"
                            />
                        </div>
                    </motion.div>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl flex items-center gap-2 mb-6">
                        <FaExclamationCircle />
                        <span className="text-sm font-medium">{error}</span>
                    </div>
                )}

                {/* Content Grid */}
                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {[1, 2, 3, 4, 5, 6].map((i) => (
                            <div key={i} className="h-64 rounded-2xl bg-white p-6 animate-pulse border border-slate-200">
                                <div className="h-4 w-1/3 bg-slate-200 rounded mb-4" />
                                <div className="h-6 w-3/4 bg-slate-200 rounded mb-4" />
                                <div className="space-y-2">
                                    <div className="h-3 w-full bg-slate-200 rounded" />
                                    <div className="h-3 w-full bg-slate-200 rounded" />
                                    <div className="h-3 w-2/3 bg-slate-200 rounded" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : filteredHistory.length === 0 ? (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="py-16 text-center"
                    >
                        <div className="w-24 h-24 bg-gradient-to-br from-purple-100 to-fuchsia-100 rounded-full flex items-center justify-center mx-auto mb-6 text-purple-600">
                            {searchTerm || toolFilter !== "all" ? <FaSearch size={32} /> : <FaHistory size={32} />}
                        </div>
                        <h3 className="text-2xl font-bold text-slate-900 mb-2 font-outfit">
                            {sessionStatus === "unauthenticated"
                                ? "Sign in to view your Cloud Vault"
                                : searchTerm || toolFilter !== "all"
                                  ? "No matches found"
                                  : "Your vault is empty"}
                        </h3>
                        <p className="text-slate-600 max-w-md mx-auto mb-8">
                            {sessionStatus === "unauthenticated"
                                ? "Sign in with Google to automatically save, search, and sync your AI titles, descriptions, hooks, and thumbnail concepts across devices."
                                : searchTerm || toolFilter !== "all"
                                  ? "Try adjusting your search terms or filters to find what you're looking for."
                                  : "Start generating content with our free AI tools and your outputs will appear here automatically."}
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-3">
                            {sessionStatus === "unauthenticated" ? (
                                <Link
                                    href="/sign-in?callbackUrl=/history"
                                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white font-bold text-sm shadow-md hover:opacity-95 transition-opacity"
                                >
                                    Sign In Free
                                </Link>
                            ) : (
                                <Link
                                    href="/tools"
                                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white font-bold text-sm shadow-md hover:opacity-95 transition-opacity"
                                >
                                    Explore Creator Tools →
                                </Link>
                            )}
                        </div>
                    </motion.div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <AnimatePresence>
                            {filteredHistory.map((item, index) => (
                                <HistoryCard
                                    key={item.id}
                                    item={item}
                                    index={index}
                                    onDelete={(e) => handleDelete(item.id, e)}
                                />
                            ))}
                        </AnimatePresence>
                    </div>
                )}
            </div>
        </div>
    );
}

function HistoryCard({ item, index, onDelete }: { item: HistoryItem, index: number, onDelete: (e: React.MouseEvent) => void }) {
    // Helper type guards
    const isRecord = (value: unknown): value is Record<string, unknown> => 
        typeof value === "object" && value !== null;
    const getString = (value: unknown): string | undefined => 
        typeof value === "string" ? value : undefined;
    const getStringArray = (value: unknown): string[] => 
        Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

    const content = isRecord(item.content) ? item.content : {};
    const images = getStringArray(content.images);
    const isImage = item.tool_slug.includes('thumbnail') && (images.length > 0 || !!getString(content.thumbnail_concept));
    const title = getString(content.title) || getString(content.topic) || getString(content.prompt) || "Untitled Generation";

    // Smart description extractor
    const getDescription = (content: unknown) => {
        if (typeof content === "string") return content;
        if (typeof content === "object" && content !== null) {
            const obj = content as Record<string, unknown>;
            if (typeof obj.description === "string") return obj.description;
            if (typeof obj.concept === "string") return obj.concept;
            if (typeof obj.hook === "string") return obj.hook;
            if (typeof obj.script === "string") return obj.script.slice(0, 150) + "...";
            if (Array.isArray(obj.results)) return `${obj.results.length} results generated`;
            if (Array.isArray(obj.calendar)) return `${obj.calendar.length} day calendar`;
        }
        if (Array.isArray(content)) return `${content.length} items generated`;
        return JSON.stringify(content).slice(0, 100);
    };

    const getIcon = () => {
        if (item.tool_slug.includes('thumbnail')) return <FaImage />;
        if (item.tool_slug.includes('video')) return <FaVideo />;
        if (item.tool_slug.includes('calendar')) return <FaCalendarAlt />;
        if (item.tool_slug.includes('hashtag') || item.tool_slug.includes('tag')) return <FaHashtag />;
        return <FaFileAlt />;
    };

    const copyText = typeof item.content === 'string' ? item.content : JSON.stringify(content, null, 2);

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ delay: index * 0.05 }}
            className="group relative flex flex-col justify-between bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-2xl hover:border-purple-500/30 transition-all duration-300 backdrop-blur-sm"
        >
            <div>
                {/* Header */}
                <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-2 py-1 rounded-lg">
                        {getIcon()}
                        <span>
                            {getToolMetaBySlug(item.tool_slug)?.name ||
                                item.tool_slug.replace(/^youtube-/, "").replace(/-/g, " ")}
                        </span>
                    </div>
                    <span className="text-xs text-slate-500 font-medium">
                        {formatDate(item.created_at)}
                    </span>
                </div>

                {/* Title */}
                <h3 className="text-lg font-bold text-slate-900 mb-2 leading-tight line-clamp-2 group-hover:text-purple-700 transition-colors">
                    {title}
                </h3>

                {/* Image Preview (if applicable) */}
                {isImage && images[0] && (
                    <div className="mb-4 rounded-xl overflow-hidden aspect-video relative bg-slate-100">
                        <Image
                            src={images[0]}
                            alt={title !== "Untitled Generation" ? `Generated thumbnail preview for: ${title}` : "YouTube thumbnail preview generated by YouTube Tools Hub"}
                            fill
                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                            className="object-cover transform group-hover:scale-105 transition-transform duration-500"
                        />
                    </div>
                )}

                {/* Description */}
                <p className="text-sm text-slate-600 line-clamp-3 mb-4 font-medium leading-relaxed">
                    {getDescription(item.content)}
                </p>
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2 mt-auto">
                <CopyButton text={copyText} variant="icon" className="text-slate-600 hover:text-purple-700" />

                <button
                    type="button"
                    onClick={onDelete}
                    aria-label="Delete item"
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                    title="Delete item"
                >
                    <FaTrash size={14} />
                </button>
            </div>
        </motion.div>
    );
}
