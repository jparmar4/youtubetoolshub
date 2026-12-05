import { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { getGlobalAlternates } from "@/lib/seo";
import LegalPageShell from "@/components/layout/LegalPageShell";
import { FaShieldAlt, FaLock, FaCookie, FaUserShield, FaDatabase, FaEnvelope, FaExclamationTriangle, FaCheckCircle, FaFlagUsa, FaYoutube } from "react-icons/fa";

export const metadata: Metadata = {
    title: "Privacy Policy",
    description: "Privacy Policy for YouTube Tools Hub - Learn how we handle your data and protect your privacy.",
    alternates: getGlobalAlternates("/privacy-policy"),
};

const highlights = [
    { icon: FaShieldAlt, title: "No Data Storage", description: "Tool inputs are processed in real-time and never stored" },
    { icon: FaLock, title: "SSL Encrypted", description: "All connections are secured with industry-standard encryption" },
    { icon: FaCookie, title: "Minimal Cookies", description: "Only essential cookies for site functionality" },
    { icon: FaUserShield, title: "GDPR Compliant", description: "We respect your data rights and privacy laws" },
];

export default function PrivacyPolicyPage() {
    return (
        <LegalPageShell
            accent="purple"
            title="Privacy Policy"
            description="How we handle your data, protect your privacy, and ensure transparency."
            icon={<FaShieldAlt className="w-10 h-10" />}
            highlights={
                <section className="py-8">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {highlights.map((item, i) => (
                                <div key={i} className="flex flex-col items-center text-center p-6 bg-white rounded-2xl border border-slate-100 shadow-xl shadow-purple-900/5 hover:shadow-purple-900/10 transition-shadow">
                                    <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center text-purple-600 mb-4">
                                        <item.icon className="w-6 h-6" />
                                    </div>
                                    <h3 className="font-bold text-slate-900 mb-2">{item.title}</h3>
                                    <p className="text-slate-500 text-sm leading-relaxed">{item.description}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            }
        >

            {/* Introduction */}
            <div>
                <h2 className="flex items-center gap-3 text-2xl font-bold text-slate-900 mb-6">
                    <span className="p-2 rounded-lg bg-green-100/50 text-green-600">
                        <FaCheckCircle className="w-5 h-5" />
                    </span>
                    Introduction
                </h2>
                <p className="text-slate-600 leading-relaxed text-lg">
                    Welcome to {siteConfig.name}. We respect your privacy and are committed to protecting
                    your personal data. This privacy policy explains how we handle information when you
                    use our website and tools. We believe in transparency and want you to understand
                    exactly how your data is used.
                </p>
            </div>

            {/* Information We Collect */}
            <div>
                <h2 className="flex items-center gap-3 text-2xl font-bold text-slate-900 mb-6">
                    <span className="p-2 rounded-lg bg-blue-100/50 text-blue-600">
                        <FaDatabase className="w-5 h-5" />
                    </span>
                    Information We Collect
                </h2>
                <p className="text-slate-600 mb-6 text-lg">
                    We collect minimal information to provide our services:
                </p>
                <div className="space-y-4">
                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 transition-colors hover:border-blue-200 hover:bg-blue-50/30">
                        <h4 className="font-bold text-slate-900 mb-2">Usage Data</h4>
                        <p className="text-slate-600">
                            Basic analytics about how you use our tools (page views, tool usage counts). This helps us improve our service.
                        </p>
                    </div>
                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 transition-colors hover:border-green-200 hover:bg-green-50/30">
                        <h4 className="font-bold text-slate-900 mb-2">Tool Inputs</h4>
                        <p className="text-slate-600">
                            Data you enter into our tools is processed in real-time and is <strong>not stored</strong> on our servers.
                        </p>
                    </div>
                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 transition-colors hover:border-amber-200 hover:bg-amber-50/30">
                        <h4 className="font-bold text-slate-900 mb-2">Cookies</h4>
                        <p className="text-slate-600">
                            We use essential cookies for site functionality and optional analytics cookies with your consent.
                        </p>
                    </div>
                </div>
            </div>

            {/* How We Use Your Information */}
            <div>
                <h2 className="flex items-center gap-3 text-2xl font-bold text-slate-900 mb-6">
                    <span className="p-2 rounded-lg bg-purple-100/50 text-purple-600">
                        <FaUserShield className="w-5 h-5" />
                    </span>
                    How We Use Your Information
                </h2>
                <ul className="space-y-4">
                    {[
                        "To provide and maintain our tools and services",
                        "To improve user experience and optimize our website",
                        "To analyze usage patterns and trends",
                        "To display relevant advertisements",
                        "To respond to your inquiries and provide support"
                    ].map((item, i) => (
                        <li key={i} className="flex items-start gap-4 text-slate-600 bg-slate-50 p-4 rounded-xl">
                            <FaCheckCircle className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                            <span>{item}</span>
                        </li>
                    ))}
                </ul>
            </div>

            {/* Data Security */}
            <div>
                <h2 className="flex items-center gap-3 text-2xl font-bold text-slate-900 mb-6">
                    <span className="p-2 rounded-lg bg-emerald-100/50 text-emerald-600">
                        <FaLock className="w-5 h-5" />
                    </span>
                    Data Security
                </h2>
                <p className="text-slate-600 leading-relaxed text-lg">
                    We implement appropriate security measures to protect your information, including
                    SSL encryption for all connections. However, no method of transmission over the
                    Internet is 100% secure, and we cannot guarantee absolute security.
                </p>
            </div>

            {/* Third-Party Services */}
            <div>
                <h2 className="flex items-center gap-3 text-2xl font-bold text-slate-900 mb-6">
                    <span className="p-2 rounded-lg bg-orange-100/50 text-orange-600">
                        <FaExclamationTriangle className="w-5 h-5" />
                    </span>
                    Third-Party Services
                </h2>
                <p className="text-slate-600 leading-relaxed text-lg">
                    We may use third-party services for analytics (such as Google Analytics and
                    Microsoft Clarity), advertising (Google AdSense), payments (Razorpay),
                    sign-in (Google OAuth), and AI-powered tool features. Some tools also call
                    YouTube API Services as disclosed below. These services may process information
                    according to their own privacy policies, and we recommend reviewing them directly.
                </p>
            </div>

            {/* YouTube API Services Disclosure */}
            <div id="youtube-api-services" className="scroll-mt-24">
                <h2 className="flex items-center gap-3 text-2xl font-bold text-slate-900 mb-6">
                    <span className="p-2 rounded-lg bg-red-100/70 text-red-600">
                        <FaYoutube className="w-5 h-5" />
                    </span>
                    YouTube API Services Disclosure
                </h2>
                <div className="p-6 sm:p-8 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                    <p className="text-slate-700 leading-relaxed text-base sm:text-lg">
                        Certain research and metadata lookup tools on {siteConfig.name} (including
                        the Video X-Ray Audit, Channel Outlier Scanner, Tag Extractor, Channel ID
                        Finder, Subscriber Count Checker, Comment Picker, Playlist Length Calculator,
                        and Trending Helper) use <strong>YouTube API Services</strong> to fetch{" "}
                        <strong>public</strong> video and channel metadata (such as public titles,
                        descriptions, tags, thumbnails, public channel statistics, playlists, and
                        public comments).
                    </p>
                    <ul className="space-y-2.5 text-slate-600 text-sm sm:text-base">
                        <li className="flex items-start gap-3">
                            <FaCheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                            <span>
                                <strong>Temporary Short-Term Caching (&lt; 24 Hours):</strong> Retrieved
                                public YouTube metadata is cached temporarily on our servers for under
                                24 hours strictly for performance, responsiveness, and API quota
                                protection, and is automatically refreshed or discarded thereafter.
                            </span>
                        </li>
                        <li className="flex items-start gap-3">
                            <FaCheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                            <span>
                                <strong>Never Linked to Private Google Accounts:</strong> Public lookup
                                requests routed through YouTube API Services are never linked to your
                                private Google or YouTube account, and our creator tools do not require
                                YouTube OAuth sign-in or access to private channel analytics.
                            </span>
                        </li>
                    </ul>
                    <div className="pt-2 flex flex-wrap gap-4 text-sm font-semibold">
                        <a
                            href="https://policies.google.com/privacy"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-purple-700 hover:text-purple-900 underline underline-offset-2"
                        >
                            Google Privacy Policy (policies.google.com/privacy) →
                        </a>
                        <a
                            href="https://www.youtube.com/t/terms"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-red-700 hover:text-red-900 underline underline-offset-2"
                        >
                            YouTube Terms of Service (youtube.com/t/terms) →
                        </a>
                    </div>
                </div>
            </div>

            {/* Your Rights */}
            <div>
                <h2 className="flex items-center gap-3 text-2xl font-bold text-slate-900 mb-6">
                    <span className="p-2 rounded-lg bg-indigo-100/50 text-indigo-600">
                        <FaUserShield className="w-5 h-5" />
                    </span>
                    Your Rights
                </h2>
                <p className="text-slate-600 mb-6 leading-relaxed text-lg">
                    Depending on your location, you may have the following rights:
                </p>
                <div className="grid sm:grid-cols-2 gap-4">
                    {[
                        { title: "Access", desc: "Request access to your personal data" },
                        { title: "Correction", desc: "Request correction of inaccurate data" },
                        { title: "Deletion", desc: "Request deletion of your data" },
                        { title: "Portability", desc: "Request transfer of your data" },
                    ].map((right, i) => (
                        <div key={i} className="p-5 bg-slate-50 rounded-xl border border-slate-100">
                            <h4 className="font-bold text-indigo-700 mb-1">{right.title}</h4>
                            <p className="text-slate-600 text-sm">{right.desc}</p>
                        </div>
                    ))}
                </div>
            </div>


            {/* US State Privacy Rights */}
            <div>
                <h2 className="flex items-center gap-3 text-2xl font-bold text-slate-900 mb-6">
                    <span className="p-2 rounded-lg bg-red-100/50 text-red-600">
                        <FaFlagUsa className="w-5 h-5" />
                    </span>
                    US State Privacy Rights
                </h2>
                <p className="text-slate-600 mb-6 leading-relaxed text-lg">
                    If you are a resident of certain US states (including California, Virginia, Colorado, Connecticut, Utah, Indiana, Kentucky, and Rhode Island), you may have additional rights regarding your personal data, such as:
                </p>
                <ul className="space-y-4">
                    {[
                        "Right to know what personal data is being collected",
                        "Right to access your personal data",
                        "Right to correct inaccurate personal data",
                        "Right to delete your personal data",
                        "Right to opt-out of the sale or sharing of your personal data"
                    ].map((item, i) => (
                        <li key={i} className="flex items-start gap-4 text-slate-600 bg-slate-50 p-4 rounded-xl">
                            <FaCheckCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                            <span>{item}</span>
                        </li>
                    ))}
                </ul>
            </div>

            {/* Contact */}
            <div className="p-8 bg-gradient-to-br from-slate-50 to-purple-50/50 rounded-3xl border border-slate-100">
                <h2 className="flex items-center gap-3 text-2xl font-bold text-slate-900 mb-4">
                    <span className="p-2 rounded-lg bg-purple-100 text-purple-600">
                        <FaEnvelope className="w-5 h-5" />
                    </span>
                    Contact Us
                </h2>
                <p className="text-slate-600 text-lg">
                    If you have questions about this Privacy Policy or wish to exercise your rights, please contact us at{" "}
                    <Link href={`mailto:${siteConfig.contact.email}`} className="text-purple-600 hover:text-purple-700 font-bold hover:underline">
                        {siteConfig.contact.email}
                    </Link>
                </p>
            </div>

        </LegalPageShell>
    );
}
