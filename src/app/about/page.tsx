import { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { authors, getAuthorPageUrl } from "@/config/blog/authors";
import { tools } from "@/config/tools";
import { getGlobalAlternates } from "@/lib/seo";
import {
  FaRocket,
  FaCheck,
  FaUsers,
  FaHeart,
  FaShieldAlt,
  FaArrowRight,
  FaBrain,
  FaChartPie,
  FaMagic,
} from "react-icons/fa";
import GeoAeoHead from "@/components/seo/GeoAeoHead";
import { GEO_AEO_PRESETS } from "@/config/geo-aeo";
import ScrollReveal from "@/components/ui/ScrollReveal";

const founder = authors[0];

export const metadata: Metadata = {
  title: { absolute: "About YouTube Tools Hub - Empowering the AI-Native Creator 2026" },
  description:
    `Learn about YouTube Tools Hub, a free suite of ${tools.length} AI-powered tools for creators. Our mission is to make YouTube growth workflows easier for everyone.`,
  keywords: [
    "about youtube tools hub",
    "creator mission 2026",
    "free ai tools for creators",
    "democratizing youtube growth",
    "youtube tools origin story",
    "who runs youtube tools hub",
    "youtube tools hub founder",
    "free tubebuddy alternative",
    "free vidiq alternative",
  ],
  openGraph: {
    title: "About YouTube Tools Hub – Free AI YouTube Tools for Creators",
    description:
      `YouTube Tools Hub is a free suite of ${tools.length} creator tools for YouTube creators. Learn about our mission to make creator workflows easier.`,
    type: "website",
    url: `${siteConfig.url}/about`,
    images: [
      {
        url: `${siteConfig.url}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "About YouTube Tools Hub",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "About YouTube Tools Hub – Free AI YouTube Tools",
    description:
      `Learn about YouTube Tools Hub—${tools.length} free creator tools for YouTube creators. Our mission is to democratize YouTube growth for everyone.`,
    images: [`${siteConfig.url}/og-image.png`],
  },
  alternates: getGlobalAlternates("/about"),
};

const features = [
  {
    icon: FaBrain,
    title: "AI-Team Integration",
    description:
      "Our tools don't just generate text; they act as an 'AI Team'—providing creative direction, SEO expertise, and data analysis in real-time.",
    gradient: "from-purple-500 to-indigo-600",
  },
  {
    icon: FaMagic,
    title: "Creative Automation",
    description:
      "From thumbnail prompts to video scripts, we automate the heavy lifting so you can focus on what matters: your unique voice.",
    gradient: "from-fuchsia-500 to-pink-600",
  },
  {
    icon: FaChartPie,
    title: "ROI-Focused Analytics",
    description:
      "We bridge the gap between 'Views' and 'Business' by providing monetization tools that show your true earning potential in 2026.",
    gradient: "from-emerald-500 to-teal-600",
  },
  {
    icon: FaRocket,
    title: "Workflow Agility",
    description:
      "Our tools are reviewed as creator workflows change, helping you keep titles, metadata, planning, and monetization research practical.",
    gradient: "from-blue-500 to-cyan-600",
  },
];

const values = [
  {
    icon: FaCheck,
    title: "Core Tools Free to Use",
    description:
      "No hidden costs, no 'pro' badges, and no paywalled features for our core suite.",
  },
  {
    icon: FaUsers,
    title: "Frictionless Access",
    description:
      "Start using tools instantly without the friction of account creation or logins.",
  },
  {
    icon: FaBrain,
    title: "AI-Assisted Options",
    description:
      "Selected tools use AI-assisted generation, while many focused utilities run directly in your browser.",
  },
  {
    icon: FaShieldAlt,
    title: "Privacy-Conscious Tools",
    description:
      "Browser-local tools keep their work on your device. API-backed tools use the data needed to complete the request. See our privacy policy for details.",
  },
];

const stats = [
  { value: `${tools.length}`, label: "Creator Tools" },
  { value: "No", label: "Signup Needed" },
  { value: "Free", label: "Core Tools" },
  { value: "Yes", label: "Browser Based" },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50 relative overflow-hidden">
      <GeoAeoHead {...GEO_AEO_PRESETS.aboutPage} pathname="/about" />
      <div className="nebula-bg" />

      {/* Hero Section — semantic <header> prevents Auto Ads injection above H1 */}
      <header className="relative pt-12 pb-16 sm:pt-16 sm:pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-4xl mx-auto">
            <span className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white/80 backdrop-blur-md text-purple-700 text-xs font-black border border-purple-200/70 mb-6 uppercase tracking-[0.2em] shadow-sm">
              <FaHeart className="w-3 h-3 text-pink-500" />
              Empowering the 1% and the 99%
            </span>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-black text-slate-900 mb-6 tracking-tighter font-outfit">
              About YouTube Tools Hub — Free Tools for{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600">
                Creators
              </span>
            </h1>
            <p className="text-lg sm:text-xl md:text-2xl text-slate-600 max-w-3xl mx-auto leading-relaxed font-outfit">
              We believe that useful creator tools shouldn&apos;t be a
              luxury. We are making creator research, planning, and monetization
              workflows easier for everyone, from first-time uploaders to teams.
            </p>
          </div>

          {/* Stats Grid */}
          <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-5 max-w-5xl mx-auto">
            {stats.map((stat, i) => (
              <div
                key={i}
                className="card-3d rounded-3xl p-6 sm:p-8 text-center group"
              >
                <div className="text-3xl sm:text-4xl font-black text-slate-900 mb-2 tracking-tighter font-outfit group-hover:scale-105 transition-transform">
                  {stat.value}
                </div>
                <div className="text-slate-600 text-xs font-bold uppercase tracking-widest">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* Vision Section */}
      <section className="py-20 bg-white relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-20 items-center">
            <div>
              <h2 className="text-4xl md:text-5xl font-black text-slate-900 mb-8 font-outfit leading-tight text-center lg:text-left">
                The <span className="text-purple-600">AI-Native</span> Workflow
              </h2>
              <p className="text-xl text-slate-600 leading-relaxed mb-8 font-outfit text-center lg:text-left">
                Content creation is evolving. In 2026, successful creators
                aren't just experts at filming; they are experts at{" "}
                <strong>Leverage</strong>.{" "}
                <span className="font-semibold text-purple-700">
                  {siteConfig.name}
                </span>{" "}
                provides that leverage.
              </p>
              <div className="space-y-6">
                {values.map((val, i) => (
                  <div
                    key={i}
                    className="flex gap-4 items-start p-4 rounded-2xl hover:bg-slate-50 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 flex-shrink-0">
                      <val.icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">{val.title}</h3>
                      <p className="text-slate-500">{val.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative">
              <div className="aspect-square glass-premium rounded-[3rem] p-4 relative overflow-hidden group shadow-2xl">
                <div className="absolute inset-x-0 bottom-0 top-1/2 bg-gradient-to-t from-purple-500/20 to-transparent p-12 flex flex-col justify-end">
                  <h3 className="text-3xl font-black text-slate-900 mb-2 font-outfit">
                    Transparent &amp; Browser-First
                  </h3>
                  <p className="text-slate-600 font-medium">
                    Every calculator shows its exact formula, every tool runs
                    without your YouTube login, and every benchmark is compiled
                    from public YouTube data — clearly labeled when it&apos;s an
                    estimate.
                  </p>
                </div>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-5 group-hover:scale-110 transition-transform duration-1000">
                  <FaBrain className="w-96 h-96" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Founder Section */}
      <section className="pb-20 relative z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row gap-8 md:gap-10 items-start bg-white rounded-[2.5rem] p-8 md:p-12 border border-slate-100 shadow-sm">
            {founder.photo ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={founder.photo}
                alt={`${founder.name} — founder of ${siteConfig.name}`}
                width={112}
                height={112}
                loading="lazy"
                className="w-28 h-28 rounded-full object-cover shadow-lg shrink-0"
              />
            ) : (
              <div className="w-28 h-28 rounded-full bg-gradient-to-br from-purple-600 to-fuchsia-600 flex items-center justify-center text-white font-black text-4xl shadow-lg shrink-0">
                {founder.name.charAt(0)}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-purple-600 mb-3">
                Who runs this site
              </p>
              <h2 className="text-2xl md:text-3xl font-black text-slate-900 mb-4 font-outfit">
                Built and run by one person: {founder.name}
              </h2>
              <p className="text-slate-600 leading-relaxed mb-4">
                {siteConfig.name} isn&apos;t a media company with a rotating cast
                of bylines — it&apos;s an independent tool suite built and
                maintained by {founder.name}. The same person who coded the{" "}
                {tools.length} tools on this site writes every guide you&apos;ll
                read here.
              </p>
              <p className="text-slate-600 leading-relaxed mb-6">
                The CPM benchmarks and earnings figures published here are
                compiled from public YouTube data and creator-reported numbers,
                with the compile date shown on each page. When a number is an
                estimate, the guide says so. No invented test results, no
                anonymous personas — if you want to check anything, you can
                reach the person who actually made it.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/methodology"
                  className="inline-flex items-center gap-2 bg-slate-900 hover:bg-purple-700 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-colors"
                >
                  Data &amp; Tax Methodology
                  <FaArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
                <Link
                  href={getAuthorPageUrl(founder)}
                  className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-colors"
                >
                  Author profile &amp; all guides
                  <FaArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
                {(founder.socialLinks ?? []).map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="me noopener noreferrer"
                    className="inline-flex items-center gap-2 border border-purple-200 text-purple-700 hover:bg-purple-50 font-bold px-5 py-2.5 rounded-xl text-sm transition-colors"
                  >
                    {link.name}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 relative">
        <ScrollReveal>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-4xl md:text-5xl font-black text-slate-900 mb-6 font-outfit tracking-tight">
                Tools for Every Stage
              </h2>
              <p className="text-slate-500 text-xl max-w-2xl mx-auto font-outfit">
                Our suite covers the entire lifecycle of a viral video.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-8">
              {features.map((feature, i) => (
                <div
                  key={i}
                  className="group card-3d rounded-[2.5rem] p-8 md:p-10 relative overflow-hidden"
                >
                  <div className="relative z-10 text-center md:text-left">
                    <div
                      className={`w-16 h-16 mb-6 mx-auto md:mx-0 rounded-2xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center text-white shadow-xl group-hover:scale-105 transition-transform`}
                    >
                      <feature.icon className="w-7 h-7" />
                    </div>
                    <h3 className="font-black text-2xl sm:text-3xl text-slate-900 mb-4 font-outfit tracking-tight">
                      {feature.title}
                    </h3>
                    <p className="text-slate-600 text-lg leading-relaxed font-outfit font-medium">
                      {feature.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* CTA Section */}
      <section className="py-16 relative overflow-hidden mx-4 md:mx-8 mb-8 rounded-[3rem]">
        <div className="absolute inset-0 bg-slate-900" />
        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-purple-900/40 blur-[150px] rounded-full" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-indigo-900/40 blur-[150px] rounded-full" />

        <div className="max-w-4xl mx-auto px-6 text-center relative z-10 py-10">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-6 font-outfit tracking-tighter">
            Join the{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">
              Future
            </span>{" "}
            of Creation
          </h2>
          <p className="text-lg sm:text-xl text-slate-300 mb-10 max-w-2xl mx-auto leading-relaxed font-outfit">
            Start using professional tools today—absolutely free, no sign-up
            needed.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 justify-center">
            <Link
              href="/tools"
              className="inline-flex items-center justify-center bg-white text-slate-900 hover:bg-slate-100 border-none font-bold shadow-2xl px-8 py-4 text-lg rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600"
            >
              Explore All Tools
              <FaArrowRight className="ml-2" aria-hidden="true" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center border border-white/25 text-white hover:bg-white/10 hover:border-white px-8 py-4 text-lg font-bold rounded-2xl backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600"
            >
              Get in Touch
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
