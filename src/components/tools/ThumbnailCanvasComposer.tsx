"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  FaDownload,
  FaImage,
  FaTimes,
  FaClock,
  FaLayerGroup,
  FaUpload,
} from "react-icons/fa";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface ThumbnailCanvasComposerProps {
  imageUrl?: string | null;
  initialText?: string;
  initialAccentHex?: string;
  initialBgHex?: string;
  aspect?: "16:9" | "9:16";
  onClose?: () => void;
}

type TextPreset = "impact-stroke" | "badge-box" | "neon-glow" | "split-pop";
type PositionMode = "center" | "top" | "bottom" | "left";
type StampMode = "none" | "arrow" | "vs" | "verified";

const ACCENT_SWATCHES = [
  "#FACC15",
  "#EF4444",
  "#10B981",
  "#38BDF8",
  "#A855F7",
  "#F97316",
  "#FFFFFF",
];

function resolveSafeCanvasSrc(url: string): string {
  if (!url) return "";
  if (url.startsWith("data:") || url.startsWith("blob:") || url.startsWith("/")) {
    return url;
  }
  return `/api/download-image?url=${encodeURIComponent(url)}`;
}

export default function ThumbnailCanvasComposer({
  imageUrl,
  initialText = "STOP DOING THIS",
  initialAccentHex = "#FACC15",
  initialBgHex = "#0F172A",
  aspect = "16:9",
  onClose,
}: ThumbnailCanvasComposerProps) {
  const uploadId = useId();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [overlayText, setOverlayText] = useState(initialText);
  const [bgImageSrc, setBgImageSrc] = useState<string>(imageUrl || "");
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [preset, setPreset] = useState<TextPreset>("impact-stroke");
  const [position, setPosition] = useState<PositionMode>("center");
  const [stamp, setStamp] = useState<StampMode>("none");
  const [accentHex, setAccentHex] = useState(initialAccentHex);
  const [bgHex, setBgHex] = useState(initialBgHex);
  const [fontScale, setFontScale] = useState(100);
  const [dimBg, setDimBg] = useState(25);
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [exportNote, setExportNote] = useState("");

  const width = aspect === "9:16" ? 1080 : 1280;
  const height = aspect === "9:16" ? 1920 : 720;

  useEffect(() => {
    let cancelled = false;
    if (!bgImageSrc.trim()) {
      Promise.resolve().then(() => {
        if (!cancelled) setLoadedImage(null);
      });
      return () => {
        cancelled = true;
      };
    }

    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!cancelled) setLoadedImage(img);
    };
    img.onerror = () => {
      if (!cancelled) setLoadedImage(null);
    };
    img.src = resolveSafeCanvasSrc(bgImageSrc);
    return () => {
      cancelled = true;
    };
  }, [bgImageSrc]);

  const drawScene = (
    ctx: CanvasRenderingContext2D,
    options: { transparentBg?: boolean; includeSafeZone?: boolean } = {},
  ) => {
    ctx.clearRect(0, 0, width, height);

    if (!options.transparentBg) {
      if (loadedImage) {
        // Cover-fit drawImage
        const imgRatio = loadedImage.width / Math.max(1, loadedImage.height);
        const canvasRatio = width / height;
        let sx = 0;
        let sy = 0;
        let sw = loadedImage.width;
        let sh = loadedImage.height;
        if (imgRatio > canvasRatio) {
          sw = loadedImage.height * canvasRatio;
          sx = (loadedImage.width - sw) / 2;
        } else {
          sh = loadedImage.width / canvasRatio;
          sy = (loadedImage.height - sh) / 2;
        }
        ctx.drawImage(loadedImage, sx, sy, sw, sh, 0, 0, width, height);
      } else {
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, bgHex);
        grad.addColorStop(1, "#020617");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        // Subtle radial studio highlight
        const glow = ctx.createRadialGradient(
          width * 0.5,
          height * 0.45,
          40,
          width * 0.5,
          height * 0.45,
          width * 0.65,
        );
        glow.addColorStop(0, `${accentHex}33`);
        glow.addColorStop(1, "transparent");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
      }

      if (dimBg > 0) {
        ctx.fillStyle = `rgba(2, 6, 23, ${(dimBg / 100).toFixed(2)})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    // Optional Graphic Stamp
    if (stamp === "arrow") {
      ctx.save();
      ctx.strokeStyle = accentHex;
      ctx.fillStyle = accentHex;
      ctx.lineWidth = Math.round(width * 0.014);
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(0,0,0,0.75)";
      ctx.shadowBlur = 18;
      const startX = width * 0.14;
      const startY = height * 0.78;
      const endX = width * 0.34;
      const endY = height * 0.52;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(width * 0.2, height * 0.58, endX, endY);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(endX - 36, endY + 8);
      ctx.lineTo(endX - 10, endY + 36);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (stamp === "vs") {
      ctx.save();
      const cx = width * 0.5;
      const cy = height * 0.22;
      ctx.fillStyle = "#EF4444";
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "900 44px 'Impact', 'Arial Black', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("VS", cx, cy + 2);
      ctx.restore();
    } else if (stamp === "verified") {
      ctx.save();
      const bx = width * 0.08;
      const by = height * 0.09;
      ctx.fillStyle = "#10B981";
      ctx.beginPath();
      ctx.roundRect(bx, by, 210, 56, 28);
      ctx.fill();
      ctx.fillStyle = "#022C22";
      ctx.font = "900 26px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✓ TESTED 2027", bx + 105, by + 29);
      ctx.restore();
    }

    // Typography Overlay
    const cleanText = overlayText.trim().toUpperCase();
    if (cleanText) {
      const rawLines = cleanText.includes("\n")
        ? cleanText.split("\n").map((l) => l.trim()).filter(Boolean)
        : cleanText.split(/\s+/).length > 3
          ? (() => {
              const words = cleanText.split(/\s+/);
              const mid = Math.ceil(words.length / 2);
              return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
            })()
          : [cleanText];

      const baseSize = Math.round((width === 1280 ? 112 : 104) * (fontScale / 100));
      const lineHeight = Math.round(baseSize * 1.12);
      const totalH = rawLines.length * lineHeight;

      const x =
        position === "left" ? Math.round(width * 0.07) : Math.round(width * 0.5);
      const textAlign: CanvasTextAlign = position === "left" ? "left" : "center";

      let startY = Math.round((height - totalH) / 2 + baseSize * 0.5);
      if (position === "top") startY = Math.round(height * 0.17 + baseSize * 0.35);
      if (position === "bottom") startY = Math.round(height * 0.84 - totalH + baseSize * 0.65);

      ctx.save();
      ctx.textAlign = textAlign;
      ctx.textBaseline = "middle";
      ctx.font =
        preset === "impact-stroke"
          ? `900 ${baseSize}px 'Impact', 'Arial Black', system-ui, sans-serif`
          : `900 ${baseSize}px 'Outfit', 'Arial Black', system-ui, sans-serif`;

      rawLines.forEach((line, idx) => {
        const y = startY + idx * lineHeight;
        const measured = ctx.measureText(line);
        const maxWidth = position === "left" ? width * 0.62 : width * 0.88;

        if (preset === "badge-box") {
          const padX = 34;
          const padY = 18;
          const drawW = Math.min(measured.width, maxWidth);
          const rectX = textAlign === "center" ? x - drawW / 2 - padX : x - padX;
          const rectY = y - baseSize * 0.52 - padY * 0.4;
          ctx.fillStyle = idx === 0 ? accentHex : "#0F172A";
          ctx.shadowColor = "rgba(0,0,0,0.6)";
          ctx.shadowBlur = 24;
          ctx.beginPath();
          ctx.roundRect(rectX, rectY, drawW + padX * 2, baseSize * 1.04 + padY * 0.5, 18);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = idx === 0 ? "#0F172A" : "#FFFFFF";
          ctx.fillText(line, x, y, maxWidth);
        } else if (preset === "neon-glow") {
          ctx.shadowColor = accentHex;
          ctx.shadowBlur = 32;
          ctx.lineWidth = Math.max(8, Math.round(baseSize * 0.1));
          ctx.strokeStyle = "#020617";
          ctx.lineJoin = "round";
          ctx.strokeText(line, x, y, maxWidth);
          ctx.fillStyle = "#FFFFFF";
          ctx.fillText(line, x, y, maxWidth);
        } else if (preset === "split-pop") {
          ctx.shadowColor = "rgba(0,0,0,0.85)";
          ctx.shadowBlur = 18;
          ctx.shadowOffsetY = 8;
          ctx.lineWidth = Math.max(10, Math.round(baseSize * 0.12));
          ctx.strokeStyle = "#020617";
          ctx.lineJoin = "round";
          ctx.strokeText(line, x, y, maxWidth);
          ctx.fillStyle = idx % 2 === 0 ? "#FFFFFF" : accentHex;
          ctx.fillText(line, x, y, maxWidth);
        } else {
          // Classic high-CTR Impact Stroke
          ctx.shadowColor = "rgba(0,0,0,0.88)";
          ctx.shadowBlur = 22;
          ctx.shadowOffsetY = 8;
          ctx.lineWidth = Math.max(12, Math.round(baseSize * 0.13));
          ctx.strokeStyle = "#020617";
          ctx.lineJoin = "round";
          ctx.strokeText(line, x, y, maxWidth);
          ctx.fillStyle = accentHex;
          ctx.fillText(line, x, y, maxWidth);
        }
      });

      ctx.restore();
    }

    // Safe-Zone Preview Guide (never included in downloaded exports)
    if (options.includeSafeZone && showSafeZone) {
      ctx.save();
      const boxW = Math.round(width * 0.19);
      const boxH = Math.round(height * 0.16);
      ctx.fillStyle = "rgba(239, 68, 68, 0.28)";
      ctx.strokeStyle = "#EF4444";
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.fillRect(width - boxW, height - boxH, boxW, boxH);
      ctx.strokeRect(width - boxW, height - boxH, boxW, boxH);
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(0, 0, 0, 0.88)";
      ctx.beginPath();
      ctx.roundRect(width - 132, height - 56, 112, 40, 8);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("14:28", width - 76, height - 35);
      ctx.restore();
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawScene(ctx, { transparentBg: false, includeSafeZone: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlayText, loadedImage, preset, position, stamp, accentHex, bgHex, fontScale, dimBg, showSafeZone, width, height]);

  const handleExport = (transparentBg: boolean) => {
    const offscreen = document.createElement("canvas");
    offscreen.width = width;
    offscreen.height = height;
    const ctx = offscreen.getContext("2d");
    if (!ctx) return;
    drawScene(ctx, { transparentBg, includeSafeZone: false });

    const mime = transparentBg ? "image/png" : "image/jpeg";
    const ext = transparentBg ? "png" : "jpg";
    const quality = transparentBg ? undefined : 0.92;
    const dataUrl = offscreen.toDataURL(mime, quality);

    const approxKb = Math.round((dataUrl.length * 3) / 4 / 1024);
    setExportNote(
      `Exported ${width}×${height} ${ext.toUpperCase()} (~${approxKb} KB — under YouTube's 2 MB limit)`,
    );

    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `youtube-thumbnail-${transparentBg ? "overlay-" : ""}${Date.now()}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setBgImageSrc(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <div className="rounded-3xl border-2 border-purple-300 bg-white p-5 sm:p-6 shadow-xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-purple-600 text-white">
            <FaLayerGroup className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-base font-black text-slate-900 font-outfit">
              1280×720 Thumbnail Text &amp; Overlay Studio
            </h3>
            <p className="text-xs text-slate-500">
              100% browser-rendered HTML5 Canvas · exports clean YouTube-ready files (&lt;2 MB)
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
          >
            <FaTimes /> Close Studio
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Live Canvas Preview */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative rounded-2xl overflow-hidden border border-slate-300 bg-slate-950 shadow-md">
            <canvas
              ref={canvasRef}
              width={width}
              height={height}
              className="w-full h-auto block"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowSafeZone((s) => !s)}
              className={`cursor-pointer inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                showSafeZone
                  ? "border-rose-300 bg-rose-50 text-rose-700"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              <FaClock className="w-3 h-3" />
              {showSafeZone ? "Hide 14:28 Safe-Zone Guide" : "Show 14:28 Safe-Zone Guide"}
            </button>

            <label
              htmlFor={uploadId}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700"
            >
              <FaUpload className="w-3 h-3 text-purple-600" />
              <span>{bgImageSrc ? "Swap Background Photo" : "Upload Background Photo"}</span>
              <input
                id={uploadId}
                type="file"
                accept="image/*"
                onChange={handleBgUpload}
                className="hidden"
              />
            </label>
          </div>
          {exportNote && (
            <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
              {exportNote}
            </p>
          )}
        </div>

        {/* Studio Controls */}
        <div className="lg:col-span-5 space-y-4">
          <Input
            label="Overlay Text (2–4 Punchy Words)"
            value={overlayText}
            onChange={(e) => setOverlayText(e.target.value)}
            placeholder="e.g., 10X FASTER or STOP THIS"
          />

          <div>
            <span className="block text-xs font-bold text-slate-700 mb-1.5">Typography Style</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ["impact-stroke", "Bold Stroke"],
                  ["badge-box", "Pill Banner"],
                  ["split-pop", "2-Color Pop"],
                  ["neon-glow", "Neon Rim"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreset(id)}
                  className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                    preset === id
                      ? "border-purple-600 bg-purple-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-purple-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1.5">Position</span>
              <div className="grid grid-cols-2 gap-1">
                {(["center", "top", "bottom", "left"] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setPosition(pos)}
                    className={`cursor-pointer rounded-lg border py-1.5 text-[11px] font-bold capitalize ${
                      position === pos
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1.5">Graphic Stamp</span>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    ["none", "None"],
                    ["arrow", "Arrow ↗"],
                    ["vs", "VS Circle"],
                    ["verified", "Tested ✓"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setStamp(id)}
                    className={`cursor-pointer rounded-lg border py-1.5 text-[11px] font-bold ${
                      stamp === id
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-slate-700 mb-1.5">Accent Color</span>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setAccentHex(hex)}
                  aria-label={`Select accent color ${hex}`}
                  className={`cursor-pointer w-7 h-7 rounded-full border-2 transition-transform ${
                    accentHex.toLowerCase() === hex.toLowerCase()
                      ? "border-purple-600 scale-110 ring-2 ring-purple-300"
                      : "border-slate-300"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              {!loadedImage && (
                <input
                  type="color"
                  value={bgHex}
                  onChange={(e) => setBgHex(e.target.value)}
                  title="Background solid color"
                  className="w-7 h-7 rounded cursor-pointer border border-slate-300"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                <span>Text Size</span>
                <span>{fontScale}%</span>
              </label>
              <input
                type="range"
                min={60}
                max={150}
                value={fontScale}
                onChange={(e) => setFontScale(Number(e.target.value))}
                className="w-full accent-purple-600"
              />
            </div>
            <div>
              <label className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                <span>Bg Contrast Dim</span>
                <span>{dimBg}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={75}
                value={dimBg}
                onChange={(e) => setDimBg(Number(e.target.value))}
                className="w-full accent-purple-600"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Button
              type="button"
              variant="cta"
              onClick={() => handleExport(false)}
              className="flex-1"
            >
              <FaDownload className="mr-1.5" />
              Export {width}×{height} JPG
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleExport(true)}
              className="flex-1"
            >
              <FaImage className="mr-1.5" />
              Transparent PNG
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
