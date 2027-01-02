import { Metadata } from "next";
import SharedBriefClient from "@/components/video-pack/SharedBriefClient";
import { noIndexRobots } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Shareable YouTube Video Production Brief",
  description:
    "Read-only YouTube video production brief for editors and thumbnail designers — title, thumbnail copy, hook, chapters, description, and SEO tags.",
  robots: noIndexRobots,
};

export default function SharedBriefPage() {
  return (
    <div className="min-h-screen bg-slate-50 relative overflow-x-clip">
      <div className="nebula-bg" />
      <div className="relative z-10">
        <SharedBriefClient />
      </div>
    </div>
  );
}
