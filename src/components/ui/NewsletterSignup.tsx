"use client";

import { useState } from "react";
import Link from "next/link";
import { FaEnvelope, FaCheck, FaSpinner, FaArrowRight } from "react-icons/fa";

export default function NewsletterSignup() {
    const [email, setEmail] = useState("");
    const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
    const [message, setMessage] = useState("");
    const [unlockedLinks, setUnlockedLinks] = useState<{ matrixUrl: string; reportUrl: string } | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;

        setStatus("loading");
        setMessage("");

        try {
            const res = await fetch("/api/newsletter", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });

            const data = await res.json();

            if (res.ok) {
                setStatus("success");
                setMessage(data.message || "Thanks for subscribing!");
                setUnlockedLinks({
                    matrixUrl: data.matrixUrl || "/blog/youtube-niche-finder-b2b-profitability-guide",
                    reportUrl: data.reportUrl || "/resources/youtube-cpm-rates",
                });
                setEmail("");
            } else {
                setStatus("error");
                setMessage(data.error || "Something went wrong.");
            }
        } catch {
            setStatus("error");
            setMessage("Network error. Please try again.");
        }
    };

    return (
        <div className="google-anno-skip glass-premium rounded-3xl p-8 md:p-10 text-center border border-purple-100 shadow-md">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500/20 to-fuchsia-500/20 flex items-center justify-center text-purple-600 shadow-inner">
                <FaEnvelope className="w-6 h-6" />
            </div>
            <span className="inline-block bg-purple-100 text-purple-700 text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full mb-3 border border-purple-200">
                Free 2027 Creator Resource
            </span>
            <h3 className="text-2xl font-extrabold text-slate-900 mb-2">
                Get the 2027 YouTube SEO &amp; High-CPM Matrix
            </h3>
            <p className="text-slate-600 mb-6 text-sm max-w-lg mx-auto leading-relaxed">
                Join thousands of creators getting our breakdown of <strong>$20–$50 CPM niches</strong>, viral title formulas, and weekly algorithm updates.
            </p>

            {status === "success" ? (
                <div role="status" className="space-y-4 py-2">
                    <div className="flex items-center justify-center gap-2 text-emerald-600 font-semibold">
                        <FaCheck className="w-5 h-5 shrink-0" />
                        <span>{message || "Thanks for subscribing! Your 2027 matrix is unlocked below."}</span>
                    </div>
                    {unlockedLinks && (
                        <div className="flex flex-wrap items-center justify-center gap-3">
                            <Link
                                href={unlockedLinks.matrixUrl}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm transition-colors"
                            >
                                Open 2027 High-CPM Niche Matrix <FaArrowRight className="w-3 h-3" />
                            </Link>
                            <Link
                                href={unlockedLinks.reportUrl}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-purple-300 text-slate-800 text-xs font-bold transition-colors"
                            >
                                View 52-Country CPM Report <FaArrowRight className="w-3 h-3" />
                            </Link>
                        </div>
                    )}
                </div>
            ) : status === "error" ? (
                <div role="alert" className="space-y-3">
                    <p className="text-rose-600 text-sm font-medium">{message || "Something went wrong."}</p>
                    <button type="button" onClick={() => setStatus("idle")} className="text-purple-600 hover:underline text-sm font-medium cursor-pointer">Try again</button>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your creator email"
                        aria-label="Email address"
                        className="flex-1 px-4 py-3.5 rounded-xl bg-white border border-slate-200 text-slate-900 placeholder:text-slate-500 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-all text-sm"
                        required
                        disabled={status === "loading"}
                    />
                    <button
                        type="submit"
                        disabled={status === "loading"}
                        className="px-6 py-3.5 bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 disabled:opacity-50 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-md shadow-purple-500/20 text-sm cursor-pointer"
                    >
                        {status === "loading" ? (
                            <>
                                <FaSpinner className="w-4 h-4 animate-spin" />
                                <span>Sending...</span>
                            </>
                        ) : (
                            <span>Get Free Matrix →</span>
                        )}
                    </button>
                </form>
            )}
        </div>
    );
}
