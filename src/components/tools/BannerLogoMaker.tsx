"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FaDownload, FaImage, FaRedo, FaTrash, FaUpload } from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import UsageBanner from "@/components/ui/UsageBanner";
import { useUsage } from "@/hooks/useUsage";

type BannerStyle = "spotlight" | "stripes" | "grid-glow" | "minimal";
type FontPreset = "bold-sans" | "condensed" | "editorial" | "tech";

const FONT_FAMILIES: Record<FontPreset, { label: string; titleFont: string; bodyFont: string }> = {
  "bold-sans": {
    label: "Creator Bold Sans",
    titleFont: "900 124px 'Segoe UI', Inter, Arial, sans-serif",
    bodyFont: "500 54px 'Segoe UI', Inter, Arial, sans-serif",
  },
  condensed: {
    label: "Impact Condensed Display",
    titleFont: "900 134px Impact, 'Arial Narrow', Arial, sans-serif",
    bodyFont: "600 52px 'Segoe UI', Arial, sans-serif",
  },
  editorial: {
    label: "Editorial Documentary Serif",
    titleFont: "700 120px Georgia, 'Times New Roman', serif",
    bodyFont: "400 54px 'Segoe UI', Arial, sans-serif",
  },
  tech: {
    label: "Modern Tech Mono",
    titleFont: "800 112px 'Consolas', 'Courier New', monospace",
    bodyFont: "500 50px 'Segoe UI', Arial, sans-serif",
  },
};

const COLOR_PRESETS = [
  { name: "Studio Violet", bg: "#0f0a1f", accent: "#7c3aed", text: "#ffffff", style: "spotlight" as BannerStyle },
  { name: "YouTube Red Dark", bg: "#111827", accent: "#ef4444", text: "#ffffff", style: "stripes" as BannerStyle },
  { name: "Emerald Finance", bg: "#061b16", accent: "#10b981", text: "#ffffff", style: "grid-glow" as BannerStyle },
  { name: "Minimal Light", bg: "#f8fafc", accent: "#4f46e5", text: "#0f172a", style: "minimal" as BannerStyle },
  { name: "Creator Gold", bg: "#181410", accent: "#f59e0b", text: "#fffbeb", style: "spotlight" as BannerStyle },
];

function getInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join("") || "YT"
  );
}

function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL("image/png");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function drawCircularImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  radius: number,
  ringColor: string,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 10, 0, Math.PI * 2);
  ctx.fillStyle = ringColor;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  let drawW = radius * 2;
  let drawH = radius * 2;
  if (aspect > 1) {
    drawW = drawH * aspect;
  } else {
    drawH = drawW / aspect;
  }
  ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  ctx.restore();
}

export default function BannerLogoMaker() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [channelName, setChannelName] = useState("Creator Studio");
  const [tagline, setTagline] = useState("Deep-dive tutorials & teardown tests");
  const [scheduleBadge, setScheduleBadge] = useState("NEW VIDEOS EVERY TUESDAY");
  const [background, setBackground] = useState("#0f0a1f");
  const [accent, setAccent] = useState("#7c3aed");
  const [textColor, setTextColor] = useState("#ffffff");
  const [style, setStyle] = useState<BannerStyle>("spotlight");
  const [fontPreset, setFontPreset] = useState<FontPreset>("bold-sans");
  const [showGuide, setShowGuide] = useState(true);
  const [avatarImg, setAvatarImg] = useState<HTMLImageElement | null>(null);
  const [avatarName, setAvatarName] = useState("");
  const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();

  const drawBanner = useCallback(
    (withGuide: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (style === "spotlight") {
        const gradient = ctx.createRadialGradient(620, 720, 40, 620, 720, 1250);
        gradient.addColorStop(0, accent);
        gradient.addColorStop(1, background);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const secondary = ctx.createRadialGradient(2040, 640, 20, 2040, 640, 700);
        secondary.addColorStop(0, `${accent}55`);
        secondary.addColorStop(1, "transparent");
        ctx.fillStyle = secondary;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      if (style === "stripes") {
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = accent;
        for (let x = -600; x < canvas.width + 600; x += 260) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + 480, 0);
          ctx.lineTo(x - 160, canvas.height);
          ctx.lineTo(x - 640, canvas.height);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      if (style === "grid-glow") {
        ctx.save();
        ctx.strokeStyle = `${accent}33`;
        ctx.lineWidth = 2;
        for (let gx = 0; gx <= canvas.width; gx += 96) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, canvas.height);
          ctx.stroke();
        }
        for (let gy = 0; gy <= canvas.height; gy += 96) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(canvas.width, gy);
          ctx.stroke();
        }
        const glow = ctx.createRadialGradient(1280, 720, 60, 1280, 720, 920);
        glow.addColorStop(0, `${accent}66`);
        glow.addColorStop(1, "transparent");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }

      if (style === "minimal") {
        ctx.fillStyle = accent;
        ctx.fillRect(0, canvas.height - 44, canvas.width, 44);
        ctx.fillRect(0, 0, canvas.width, 16);
      }

      // YouTube Safe Area: 1546x423 centered inside 2560x1440
      const safeX = (canvas.width - 1546) / 2;
      const safeY = (canvas.height - 423) / 2;
      const badgeSize = 268;
      const badgeX = safeX + 54;
      const badgeY = canvas.height / 2;

      if (avatarImg) {
        drawCircularImage(
          ctx,
          avatarImg,
          badgeX + badgeSize / 2,
          badgeY,
          badgeSize / 2,
          accent,
        );
      } else {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(badgeX + badgeSize / 2, badgeY, badgeSize / 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "900 100px 'Segoe UI', Arial, sans-serif";
        ctx.fillText(getInitials(channelName), badgeX + badgeSize / 2, badgeY + 6);
      }

      const fontSet = FONT_FAMILIES[fontPreset];
      const textStartX = badgeX + badgeSize + 68;
      const maxTextWidth = 1090;

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      // Schedule pill above title
      if (scheduleBadge.trim()) {
        const pillText = scheduleBadge.trim().toUpperCase().slice(0, 34);
        ctx.font = "800 30px 'Segoe UI', Arial, sans-serif";
        const pillW = Math.min(720, ctx.measureText(pillText).width + 48);
        const pillY = badgeY - 148;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(textStartX, pillY, pillW, 52, 26);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillText(pillText, textStartX + 24, pillY + 27);
      }

      ctx.fillStyle = textColor;
      ctx.font = fontSet.titleFont;
      ctx.fillText(
        channelName || "Your Channel",
        textStartX,
        scheduleBadge.trim() ? badgeY - 14 : badgeY - 40,
        maxTextWidth,
      );

      ctx.font = fontSet.bodyFont;
      ctx.globalAlpha = 0.88;
      ctx.fillText(
        tagline || "Your channel value promise",
        textStartX + 4,
        scheduleBadge.trim() ? badgeY + 94 : badgeY + 74,
        maxTextWidth,
      );
      ctx.globalAlpha = 1;

      if (withGuide) {
        ctx.save();
        // Desktop max strip (2560 x 423)
        ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
        ctx.lineWidth = 4;
        ctx.setLineDash([18, 18]);
        ctx.strokeRect(4, safeY, canvas.width - 8, 423);
        ctx.fillStyle = "#38bdf8";
        ctx.font = "700 28px 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("DESKTOP MAX STRIP (2560 × 423)", 36, safeY - 22);

        // Mobile + Desktop universal safe zone (1546 x 423)
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 8;
        ctx.setLineDash([28, 22]);
        ctx.strokeRect(safeX, safeY, 1546, 423);
        ctx.setLineDash([]);
        ctx.fillStyle = "#fbbf24";
        ctx.font = "800 32px 'Segoe UI', Arial, sans-serif";
        ctx.fillText("MOBILE & DESKTOP SAFE AREA (1546 × 423)", safeX, safeY - 26);

        // TV outer hint
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.font = "700 28px 'Segoe UI', Arial, sans-serif";
        ctx.fillText("TV FULL CANVAS (2560 × 1440)", 36, 56);
        ctx.restore();
      }
    },
    [accent, avatarImg, background, channelName, fontPreset, scheduleBadge, style, tagline, textColor],
  );

  useEffect(() => {
    drawBanner(showGuide);
  }, [drawBanner, showGuide]);

  const handleAvatarUpload = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        setAvatarImg(img);
        setAvatarName(file.name);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const downloadBanner = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!checkLimit("youtube-banner-logo-maker")) return;

    drawBanner(false);
    downloadCanvas(canvas, "youtube-channel-banner-2560x1440.png");
    drawBanner(showGuide);
    increment("youtube-banner-logo-maker");
  };

  const downloadLogo = () => {
    if (!checkLimit("youtube-banner-logo-maker")) return;

    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 800;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (avatarImg) {
      drawCircularImage(ctx, avatarImg, 400, 400, 320, accent);
    } else {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(400, 400, 300, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 250px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(getInitials(channelName), 400, 420);
    }

    downloadCanvas(canvas, "youtube-channel-logo-800x800.png");
    increment("youtube-banner-logo-maker");
  };

  const reset = () => {
    setChannelName("Creator Studio");
    setTagline("Deep-dive tutorials & teardown tests");
    setScheduleBadge("NEW VIDEOS EVERY TUESDAY");
    setBackground("#0f0a1f");
    setAccent("#7c3aed");
    setTextColor("#ffffff");
    setStyle("spotlight");
    setFontPreset("bold-sans");
    setShowGuide(true);
    setAvatarImg(null);
    setAvatarName("");
  };

  return (
    <ToolPageLayout
      title="YouTube Banner & Logo Maker (2560×1440 Safe-Zone Studio)"
      slug="youtube-banner-logo-maker"
      description="Design a crisp 2560×1440 YouTube channel banner and 800×800 avatar with live Desktop, Mobile, and TV safe-zone guides, custom photo upload, and creator font pairings."
    >
      <div className="space-y-6">
        <UsageBanner toolSlug="youtube-banner-logo-maker" />
        <LimitReachedModal
          isOpen={!!limitReachedTool}
          onClose={closeLimitModal}
          toolSlug={limitReachedTool}
        />

        {/* Quick Style Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mr-1">
            Brand Presets:
          </span>
          {COLOR_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => {
                setBackground(preset.bg);
                setAccent(preset.accent);
                setTextColor(preset.text);
                setStyle(preset.style);
              }}
              className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border border-slate-200 bg-white hover:border-purple-400 text-slate-700 transition-colors"
            >
              <span
                className="w-3 h-3 rounded-full border border-slate-300"
                style={{ backgroundColor: preset.accent }}
              />
              {preset.name}
            </button>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Input
            label="Channel Name"
            value={channelName}
            maxLength={28}
            onChange={(event) => setChannelName(event.target.value)}
          />
          <Input
            label="Value Promise / Tagline"
            value={tagline}
            maxLength={48}
            onChange={(event) => setTagline(event.target.value)}
          />
          <Input
            label="Upload Schedule Pill (Optional)"
            value={scheduleBadge}
            maxLength={34}
            placeholder="NEW VIDEOS EVERY FRIDAY"
            onChange={(event) => setScheduleBadge(event.target.value)}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <ColorField label="Background" value={background} onChange={setBackground} />
          <ColorField label="Accent" value={accent} onChange={setAccent} />
          <ColorField label="Text Color" value={textColor} onChange={setTextColor} />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <label className="block text-sm font-medium text-slate-700">
            Background Style
            <select
              value={style}
              onChange={(event) => setStyle(event.target.value as BannerStyle)}
              className="mt-1.5 w-full rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-purple-500 focus:outline-none"
            >
              <option value="spotlight">Studio Dual Spotlight</option>
              <option value="grid-glow">Creator Grid Glow</option>
              <option value="stripes">Diagonal Accent Stripes</option>
              <option value="minimal">Clean Minimal Bars</option>
            </select>
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Typography Pairing
            <select
              value={fontPreset}
              onChange={(event) => setFontPreset(event.target.value as FontPreset)}
              className="mt-1.5 w-full rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-purple-500 focus:outline-none"
            >
              {Object.entries(FONT_FAMILIES).map(([key, item]) => (
                <option key={key} value={key}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col justify-end gap-2">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleAvatarUpload(file);
                e.target.value = "";
              }}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="cursor-pointer flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border-2 border-dashed border-slate-300 hover:border-purple-500 bg-slate-50 text-xs font-bold text-slate-700 transition-colors"
              >
                <FaUpload className="w-3.5 h-3.5 text-purple-600" />
                <span>{avatarName ? `Photo: ${avatarName.slice(0, 14)}` : "Upload Headshot / Logo"}</span>
              </button>
              {avatarImg && (
                <button
                  type="button"
                  onClick={() => {
                    setAvatarImg(null);
                    setAvatarName("");
                  }}
                  aria-label="Remove uploaded avatar"
                  className="cursor-pointer p-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                >
                  <FaTrash className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={showGuide}
            onChange={(event) => setShowGuide(event.target.checked)}
            className="h-4 w-4 accent-purple-600"
          />
          Show Mobile (1546×423), Desktop (2560×423), and TV (2560×1440) safe-zone guides
        </label>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm">
          <canvas
            ref={canvasRef}
            width={2560}
            height={1440}
            className="block h-auto w-full"
            aria-label="YouTube 2560x1440 banner preview"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <Button onClick={downloadBanner} variant="cta">
            <FaDownload className="mr-2" />
            Download 2560×1440 Banner PNG
          </Button>
          <Button variant="secondary" onClick={downloadLogo}>
            <FaImage className="mr-2" />
            Download 800×800 Avatar PNG
          </Button>
          <Button variant="ghost" onClick={reset}>
            <FaRedo className="mr-2" />
            Reset
          </Button>
        </div>

        <p className="text-xs leading-relaxed text-slate-500">
          Preview guides are automatically stripped before PNG export. Everything renders 100% locally in your browser with zero watermarks or image uploads to external servers.
        </p>
      </div>
    </ToolPageLayout>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <span className="mt-1.5 flex items-center gap-3 rounded-xl border-2 border-slate-200 bg-white px-3 py-2">
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-7 w-9 cursor-pointer border-0 bg-transparent"
        />
        <span className="font-mono text-xs uppercase text-slate-700">{value}</span>
      </span>
    </label>
  );
}
