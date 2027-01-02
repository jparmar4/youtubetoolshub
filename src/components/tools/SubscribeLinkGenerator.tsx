"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toast";
import {
  FaLink,
  FaCheckCircle,
  FaCopy,
  FaQrcode,
  FaYoutube,
  FaCode,
  FaLightbulb,
  FaDownload,
  FaUserPlus,
  FaExclamationTriangle,
  FaExternalLinkAlt,
} from "react-icons/fa";

// --- Pure TypeScript ISO/IEC 18004 QR Code Encoder (Byte mode, Versions 1–10, ECC M/L) ---
type QREcLevel = "M" | "L";

interface QRVersionSpec {
  version: number;
  ecLevel: QREcLevel;
  totalCodewords: number;
  groups: ReadonlyArray<readonly [count: number, dataCodewords: number, ecCodewords: number]>;
}

const QR_VERSION_SPECS: ReadonlyArray<QRVersionSpec> = [
  // ECC M (preferred for ~15% error recovery)
  { version: 1, ecLevel: "M", totalCodewords: 26, groups: [[1, 16, 10]] },
  { version: 2, ecLevel: "M", totalCodewords: 44, groups: [[1, 28, 16]] },
  { version: 3, ecLevel: "M", totalCodewords: 70, groups: [[1, 44, 26]] },
  { version: 4, ecLevel: "M", totalCodewords: 100, groups: [[2, 32, 18]] },
  { version: 5, ecLevel: "M", totalCodewords: 134, groups: [[2, 43, 24]] },
  { version: 6, ecLevel: "M", totalCodewords: 172, groups: [[4, 27, 16]] },
  { version: 7, ecLevel: "M", totalCodewords: 196, groups: [[4, 31, 18]] },
  { version: 8, ecLevel: "M", totalCodewords: 242, groups: [[2, 38, 22], [2, 39, 22]] },
  { version: 9, ecLevel: "M", totalCodewords: 292, groups: [[3, 36, 22], [2, 37, 22]] },
  { version: 10, ecLevel: "M", totalCodewords: 346, groups: [[4, 43, 26], [1, 44, 26]] },
  // ECC L fallback for long URLs (up to 271 UTF-8 bytes)
  { version: 10, ecLevel: "L", totalCodewords: 346, groups: [[2, 68, 18], [2, 69, 18]] },
];

const ALIGNMENT_POSITIONS: ReadonlyArray<ReadonlyArray<number>> = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

const REMAINDER_BITS = [0, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < ecCount; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const msg = new Uint8Array(data.length + ecCount);
  msg.set(data);
  for (let i = 0; i < data.length; i++) {
    const factor = msg[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return msg.slice(data.length);
}

function getBchFormatInfo(ecLevel: QREcLevel, maskId: number): number {
  const ecBits = ecLevel === "L" ? 1 : 0; // L=01, M=00
  const data = (ecBits << 3) | maskId;
  let rem = data << 10;
  for (let i = 4; i >= 0; i--) {
    if ((rem >> (i + 10)) & 1) {
      rem ^= 0x537 << i;
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function getBchVersionInfo(version: number): number {
  let rem = version << 12;
  for (let i = 5; i >= 0; i--) {
    if ((rem >> (i + 12)) & 1) {
      rem ^= 0x1f25 << i;
    }
  }
  return (version << 12) | rem;
}

function applyMaskPredicate(maskId: number, r: number, c: number): boolean {
  switch (maskId) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function scorePenalty(matrix: Uint8Array[], size: number): number {
  let penalty = 0;

  // N1: 5+ consecutive same-color modules in row or column
  for (let r = 0; r < size; r++) {
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (matrix[r][c] === matrix[r][c - 1]) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c++) {
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (matrix[r][c] === matrix[r - 1][c]) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // N2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = matrix[r][c];
      if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // N3: 1:1:3:1:1 ratio with 4 light modules before or after
  const isPatternA = (arr: number[], i: number) =>
    arr[i] === 1 &&
    arr[i + 1] === 0 &&
    arr[i + 2] === 1 &&
    arr[i + 3] === 1 &&
    arr[i + 4] === 1 &&
    arr[i + 5] === 0 &&
    arr[i + 6] === 1 &&
    arr[i + 7] === 0 &&
    arr[i + 8] === 0 &&
    arr[i + 9] === 0 &&
    arr[i + 10] === 0;
  const isPatternB = (arr: number[], i: number) =>
    arr[i] === 0 &&
    arr[i + 1] === 0 &&
    arr[i + 2] === 0 &&
    arr[i + 3] === 0 &&
    arr[i + 4] === 1 &&
    arr[i + 5] === 0 &&
    arr[i + 6] === 1 &&
    arr[i + 7] === 1 &&
    arr[i + 8] === 1 &&
    arr[i + 9] === 0 &&
    arr[i + 10] === 1;

  const line = new Array<number>(size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) line[c] = matrix[r][c];
    for (let c = 0; c <= size - 11; c++) {
      if (isPatternA(line, c) || isPatternB(line, c)) penalty += 40;
    }
  }
  for (let c = 0; c < size; c++) {
    for (let r = 0; r < size; r++) line[r] = matrix[r][c];
    for (let r = 0; r <= size - 11; r++) {
      if (isPatternA(line, r) || isPatternB(line, r)) penalty += 40;
    }
  }

  // N4: dark module ratio deviation from 50%
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c] === 1) darkCount++;
    }
  }
  const percent = (darkCount * 100) / (size * size);
  const prev5 = Math.floor(percent / 5) * 5;
  const next5 = Math.ceil(percent / 5) * 5;
  const diff = Math.min(Math.abs(prev5 - 50), Math.abs(next5 - 50)) / 5;
  penalty += diff * 10;

  return penalty;
}

export interface QRMatrixResult {
  size: number;
  version: number;
  ecLevel: QREcLevel;
  modules: Uint8Array[];
}

export function generateQRMatrix(text: string): QRMatrixResult | null {
  const bytes = new TextEncoder().encode(text);
  let chosenSpec: QRVersionSpec | null = null;
  let totalDataCodewords = 0;

  for (const spec of QR_VERSION_SPECS) {
    const countBits = spec.version <= 9 ? 8 : 16;
    const dataCw = spec.groups.reduce((sum, [count, d]) => sum + count * d, 0);
    const neededBits = 4 + countBits + bytes.length * 8;
    if (neededBits <= dataCw * 8) {
      chosenSpec = spec;
      totalDataCodewords = dataCw;
      break;
    }
  }

  if (!chosenSpec) return null;

  const { version, ecLevel, groups } = chosenSpec;
  const countBits = version <= 9 ? 8 : 16;

  // Build data bit stream (Byte mode 0100)
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, countBits);
  for (const b of bytes) pushBits(b, 8);

  const maxDataBits = totalDataCodewords * 8;
  const terminatorLen = Math.min(4, maxDataBits - bits.length);
  for (let i = 0; i < terminatorLen; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords = new Uint8Array(totalDataCodewords);
  let byteIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    dataCodewords[byteIdx++] = val;
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (byteIdx < totalDataCodewords) {
    dataCodewords[byteIdx++] = padBytes[padIdx % 2];
    padIdx++;
  }

  // Split into RS blocks and interleave
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const [count, dCount, eCount] of groups) {
    for (let i = 0; i < count; i++) {
      const block = dataCodewords.slice(offset, offset + dCount);
      offset += dCount;
      dataBlocks.push(block);
      ecBlocks.push(rsEncode(block, eCount));
    }
  }

  const finalBits: number[] = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) {
        for (let b = 7; b >= 0; b--) finalBits.push((block[i] >> b) & 1);
      }
    }
  }
  const maxEcLen = Math.max(...ecBlocks.map((b) => b.length));
  for (let i = 0; i < maxEcLen; i++) {
    for (const block of ecBlocks) {
      if (i < block.length) {
        for (let b = 7; b >= 0; b--) finalBits.push((block[i] >> b) & 1);
      }
    }
  }
  for (let i = 0; i < REMAINDER_BITS[version]; i++) finalBits.push(0);

  // Build function module layout
  const size = 17 + 4 * version;
  const base = Array.from({ length: size }, () => new Uint8Array(size));
  const isFn = Array.from({ length: size }, () => new Uint8Array(size));

  const setFn = (r: number, c: number, dark: number) => {
    base[r][c] = dark;
    isFn[r][c] = 1;
  };

  const placeFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inBorder = dr === -1 || dr === 7 || dc === -1 || dc === 7;
        const inOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFn(r, c, !inBorder && (inOuter || inInner) ? 1 : 0);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, i % 2 === 0 ? 1 : 0);
    setFn(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // Dark module
  setFn(4 * version + 9, 8, 1);

  // Alignment patterns
  const alignCoords = ALIGNMENT_POSITIONS[version];
  for (const ar of alignCoords) {
    for (const ac of alignCoords) {
      if (
        (ar <= 8 && ac <= 8) ||
        (ar <= 8 && ac >= size - 8) ||
        (ar >= size - 8 && ac <= 8)
      ) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1 ? 1 : 0;
          setFn(ar + dr, ac + dc, dark);
        }
      }
    }
  }

  // Reserve format info modules
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFn[8][i] = 1;
      isFn[i][8] = 1;
    }
  }
  for (let i = size - 8; i < size; i++) {
    isFn[8][i] = 1;
    if (i > size - 8) isFn[i][8] = 1;
  }

  // Reserve & write version info for v7+
  if (version >= 7) {
    const vBits = getBchVersionInfo(version);
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >> i) & 1;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      setFn(r, c, bit);
      setFn(c, r, bit);
    }
  }

  // Place data bits in 2-column zigzag
  let bitCursor = 0;
  let goingUp = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = goingUp ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (isFn[r][c] === 0) {
          base[r][c] = bitCursor < finalBits.length ? finalBits[bitCursor++] : 0;
        }
      }
    }
    goingUp = !goingUp;
  }

  // Evaluate all 8 masks and pick lowest penalty
  let bestMask = 0;
  let bestPenalty = Infinity;
  let bestMatrix: Uint8Array[] = base;

  const formatColsTopLeft = [0, 1, 2, 3, 4, 5, 7, 8];
  const formatRowsTopLeft = [7, 5, 4, 3, 2, 1, 0];

  for (let maskId = 0; maskId < 8; maskId++) {
    const candidate = base.map((row) => new Uint8Array(row));
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (isFn[r][c] === 0 && applyMaskPredicate(maskId, r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }

    const fmt = getBchFormatInfo(ecLevel, maskId);
    for (let i = 0; i < 8; i++) {
      const bit = (fmt >> (14 - i)) & 1;
      candidate[8][formatColsTopLeft[i]] = bit;
      candidate[8][size - 1 - i] = (fmt >> i) & 1;
    }
    for (let i = 0; i < 7; i++) {
      const bit = (fmt >> (6 - i)) & 1;
      candidate[formatRowsTopLeft[i]][8] = bit;
      candidate[size - 1 - i][8] = (fmt >> (14 - i)) & 1;
    }

    const p = scorePenalty(candidate, size);
    if (p < bestPenalty) {
      bestPenalty = p;
      bestMask = maskId;
      bestMatrix = candidate;
    }
  }

  void bestMask;
  return { size, version, ecLevel, modules: bestMatrix };
}

const CHANNEL_TAB_SUFFIX_RE = /\/(?:videos|shorts|streams|featured|about|playlists|community)$/i;

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function canonicalizeSubscribeData(
  rawInput: string,
  utm?: { source?: string; medium?: string; campaign?: string },
) {
  let input = rawInput.trim();
  if (!input) {
    input = "@YourChannel";
  }

  // Prepend https:// if user pasted a bare YouTube domain without protocol
  if (/^(?:www\.|m\.)?youtube\.com(?:[/?#]|$)/i.test(input)) {
    input = `https://${input}`;
  }

  const isVideoUrl =
    /(?:youtube\.com\/(?:watch\b|shorts\/|live\/)|youtu\.be\/)/i.test(input);

  let canonicalBase = "";
  let extraQuery = "";
  let displayName = input;

  if (/^https?:\/\//i.test(input)) {
    try {
      const u = new URL(input);
      u.searchParams.delete("sub_confirmation");
      const rawPath = u.pathname.replace(/\/+$/, "");
      const cleanedPath = rawPath.replace(CHANNEL_TAB_SUFFIX_RE, "");
      const finalPath = cleanedPath || rawPath || "/";
      canonicalBase = `https://www.youtube.com${finalPath === "/" ? "" : finalPath}`;
      const remainingSearch = u.searchParams.toString();
      extraQuery = remainingSearch ? `${remainingSearch}&` : "";
      displayName = (finalPath === "/" ? u.hostname : finalPath.split("/").filter(Boolean).pop()) || input;
    } catch {
      canonicalBase = input.replace(/[?&]sub_confirmation=[^&#]*/gi, "");
    }
  } else {
    const stripped = input.replace(/[?&]sub_confirmation=[^&#]*/gi, "").replace(/[?&]+$/, "");
    if (stripped.startsWith("@")) {
      const cleanHandle = stripped.replace(CHANNEL_TAB_SUFFIX_RE, "").replace(/\/+$/, "");
      canonicalBase = `https://www.youtube.com/${cleanHandle}`;
      displayName = cleanHandle.split("/").pop() || cleanHandle;
    } else if (stripped.startsWith("UC") && stripped.length >= 22 && !stripped.includes("/")) {
      canonicalBase = `https://www.youtube.com/channel/${stripped}`;
      displayName = stripped;
    } else if (stripped.includes("/")) {
      const normalizedPath = stripped.replace(/^\/+/, "").replace(/\/+$/, "").replace(CHANNEL_TAB_SUFFIX_RE, "");
      canonicalBase = `https://www.youtube.com/${normalizedPath}`;
      displayName = normalizedPath.split("/").pop() || normalizedPath;
    } else {
      canonicalBase = `https://www.youtube.com/@${stripped}`;
      displayName = `@${stripped}`;
    }
  }

  const utmParams = new URLSearchParams();
  if (utm?.source?.trim()) utmParams.set("utm_source", utm.source.trim());
  if (utm?.medium?.trim()) utmParams.set("utm_medium", utm.medium.trim());
  if (utm?.campaign?.trim()) utmParams.set("utm_campaign", utm.campaign.trim());
  const utmSuffix = utmParams.toString() ? `&${utmParams.toString()}` : "";

  const subLink = `${canonicalBase}?${extraQuery}sub_confirmation=1${utmSuffix}`;
  const escapedSubLink = escapeHtmlAttr(subLink);
  const htmlButton = `<a href="${escapedSubLink}" target="_blank" rel="noopener noreferrer" style="background:#ff0000;color:#ffffff;padding:12px 24px;border-radius:24px;font-weight:bold;text-decoration:none;display:inline-flex;align-items:center;gap:8px;">Subscribe on YouTube</a>`;
  const markdownLink = `[Subscribe to ${displayName} on YouTube](${subLink})`;

  return {
    subLink,
    htmlButton,
    markdownLink,
    displayName,
    isVideoUrl,
  };
}

export default function SubscribeLinkGenerator() {
  const [channelInput, setChannelInput] = useState<string>("@MrBeast");
  const [utmSource, setUtmSource] = useState<string>("");
  const [utmMedium, setUtmMedium] = useState<string>("");
  const [utmCampaign, setUtmCampaign] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const cleanData = useMemo(
    () =>
      canonicalizeSubscribeData(channelInput, {
        source: utmSource,
        medium: utmMedium,
        campaign: utmCampaign,
      }),
    [channelInput, utmSource, utmMedium, utmCampaign],
  );
  const qrMatrix = useMemo(() => generateQRMatrix(cleanData.subLink), [cleanData.subLink]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      toast.error("Copy failed — your browser blocked clipboard access. Please copy manually.");
    }
  };

  const handleDownloadQR = () => {
    if (!qrMatrix) {
      toast.error("URL is too long for a QR code. Shorten your channel URL and try again.");
      return;
    }
    try {
      const exportSize = 600;
      const quietZone = 4;
      const totalModules = qrMatrix.size + quietZone * 2;
      const cellSize = exportSize / totalModules;

      const canvas = document.createElement("canvas");
      canvas.width = exportSize;
      canvas.height = exportSize;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        toast.error("Could not initialize image canvas for QR export.");
        return;
      }

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, exportSize, exportSize);

      ctx.fillStyle = "#0f172a";
      for (let r = 0; r < qrMatrix.size; r++) {
        for (let c = 0; c < qrMatrix.size; c++) {
          if (qrMatrix.modules[r][c] === 1) {
            const x = Math.floor((c + quietZone) * cellSize);
            const y = Math.floor((r + quietZone) * cellSize);
            const w = Math.ceil((c + quietZone + 1) * cellSize) - x;
            const h = Math.ceil((r + quietZone + 1) * cellSize) - y;
            ctx.fillRect(x, y, w, h);
          }
        }
      }

      canvas.toBlob((blob) => {
        if (!blob) {
          toast.error("Could not generate QR PNG image.");
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "youtube-subscribe-qr.png";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, "image/png");
    } catch {
      toast.error("QR download failed. Please try again.");
    }
  };

  const qrSvgPaths = useMemo(() => {
    if (!qrMatrix) return "";
    const parts: string[] = [];
    for (let r = 0; r < qrMatrix.size; r++) {
      for (let c = 0; c < qrMatrix.size; c++) {
        if (qrMatrix.modules[r][c] === 1) {
          parts.push(`M${c + 4},${r + 4}h1v1h-1z`);
        }
      }
    }
    return parts.join("");
  }, [qrMatrix]);

  const handleDownloadQRSvg = () => {
    if (!qrMatrix) return;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${qrMatrix.size + 8} ${qrMatrix.size + 8}" width="600" height="600" shape-rendering="crispEdges"><rect width="${qrMatrix.size + 8}" height="${qrMatrix.size + 8}" fill="#ffffff"/><path d="${qrSvgPaths}" fill="#0f172a"/></svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "youtube-subscribe-qr.svg";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolPageLayout
      title="YouTube Subscribe Link Generator (?sub_confirmation=1)"
      slug="youtube-subscribe-link-generator"
      description="Create an instant YouTube auto-subscribe link with confirmation popup, embed button, and QR code for free."
    >
      <div className="space-y-8">
        {/* Header Alert */}
        <div className="rounded-2xl border border-red-200/80 bg-gradient-to-r from-red-50/80 via-white to-orange-50/60 p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-black text-red-700">
                <FaYoutube /> 1-Click Conversion Trick
              </span>
              <h2 className="mt-2 text-xl sm:text-2xl font-black text-slate-900">
                YouTube Auto-Subscribe Link & QR Code Generator
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Generate a direct URL with <code className="text-red-600 font-bold">?sub_confirmation=1</code> that forces a subscription prompt when clicked.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center">
              <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-lg">
                No Login Required
              </span>
            </div>
          </div>
        </div>

        {/* Generator Controls & Input */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <label htmlFor="subscribe-channel-input" className="block text-sm font-bold text-slate-800">
            Enter YouTube Channel Handle, URL, or Channel ID
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">
                <FaLink />
              </span>
              <Input
                id="subscribe-channel-input"
                type="text"
                value={channelInput}
                onChange={(e) => setChannelInput(e.target.value)}
                placeholder="@YourChannel or https://youtube.com/@YourHandle"
                className="pl-10 text-base font-semibold"
              />
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Supports channel handles (<code className="text-slate-700">@MrBeast</code>), full URLs (<code className="text-slate-700">https://youtube.com/@hubermanlab</code>), or standard Channel IDs (<code className="text-slate-700">UCX6OQ3DkcsbYNE6H8uQQuVA</code>).
          </p>

          {cleanData.isVideoUrl && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
              <FaExclamationTriangle className="text-amber-600 w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>Video URL Detected:</strong> YouTube ignores <code className="font-bold">?sub_confirmation=1</code> on individual <code className="font-mono">/watch?v=</code> or <code className="font-mono">/shorts/</code> links. Paste your channel&apos;s <code className="font-bold">@handle</code> or <code className="font-bold">UC...</code> ID instead —{" "}
                <Link href={`/tools/youtube-channel-id-finder?query=${encodeURIComponent(channelInput)}`} className="font-extrabold text-purple-700 underline">
                  Find this video&apos;s Channel ID →
                </Link>
              </div>
            </div>
          )}

          {/* Optional UTM Campaign Tracking Builder */}
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="UTM Source (Optional)"
              placeholder="e.g. instagram, newsletter"
              value={utmSource}
              onChange={(e) => setUtmSource(e.target.value)}
              className="text-xs"
            />
            <Input
              label="UTM Medium (Optional)"
              placeholder="e.g. bio, qr_card"
              value={utmMedium}
              onChange={(e) => setUtmMedium(e.target.value)}
              className="text-xs"
            />
            <Input
              label="UTM Campaign (Optional)"
              placeholder="e.g. launch_2027"
              value={utmCampaign}
              onChange={(e) => setUtmCampaign(e.target.value)}
              className="text-xs"
            />
          </div>
        </div>

        {/* Results & Export Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Output Links & Formats */}
          <div className="lg:col-span-7 space-y-4">
            {/* 1. Direct URL */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <FaLink className="text-red-500" /> Direct Auto-Subscribe Link
                </span>
                <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                  Best for Bio Links & Descriptions
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  aria-label="Direct auto-subscribe link"
                  value={cleanData.subLink}
                  className="w-full bg-slate-50 border border-slate-200 px-3 py-2 text-sm font-mono rounded-lg text-slate-800"
                />
                <button
                  type="button"
                  onClick={() => void handleCopy(cleanData.subLink, "url")}
                  className="cursor-pointer px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-sm rounded-lg flex items-center gap-1.5 transition-all shadow-sm shrink-0"
                >
                  {copiedKey === "url" ? <FaCheckCircle /> : <FaCopy />}
                  {copiedKey === "url" ? "Copied!" : "Copy"}
                </button>
                <a
                  href={cleanData.subLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-lg inline-flex items-center gap-1 shrink-0"
                  title="Test live YouTube subscribe popup in new tab"
                >
                  Test <FaExternalLinkAlt className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>

            {/* 2. HTML Button Embed Code */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <FaCode className="text-indigo-500" /> HTML Subscribe Button (Website Embed)
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy(cleanData.htmlButton, "html")}
                  className="cursor-pointer text-xs text-indigo-600 font-bold flex items-center gap-1 hover:underline"
                >
                  {copiedKey === "html" ? <FaCheckCircle /> : <FaCopy />}
                  {copiedKey === "html" ? "Copied HTML!" : "Copy Code"}
                </button>
              </div>
              <pre className="bg-slate-900 text-slate-200 p-3 rounded-lg text-xs font-mono overflow-x-auto">
                {cleanData.htmlButton}
              </pre>
            </div>

            {/* 3. Markdown Link */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <FaLink className="text-blue-500" /> Markdown Format (GitHub / Substack / Notion)
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy(cleanData.markdownLink, "md")}
                  className="cursor-pointer text-xs text-blue-600 font-bold flex items-center gap-1 hover:underline"
                >
                  {copiedKey === "md" ? <FaCheckCircle /> : <FaCopy />}
                  {copiedKey === "md" ? "Copied Markdown!" : "Copy Markdown"}
                </button>
              </div>
              <input
                type="text"
                readOnly
                aria-label="Markdown subscribe link"
                value={cleanData.markdownLink}
                className="w-full bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-mono rounded-lg text-slate-800"
              />
            </div>
          </div>

          {/* QR Code & Live Modal Simulation */}
          <div className="lg:col-span-5 space-y-4">
            {/* QR Code Download Box */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm text-center flex flex-col items-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-3">
                <FaQrcode className="text-purple-500" /> High-Resolution Subscribe QR Code
              </span>
              {qrMatrix ? (
                <>
                  <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-inner inline-block">
                    <svg
                      role="img"
                      aria-label={`YouTube subscribe QR code for ${cleanData.displayName}`}
                      viewBox={`0 0 ${qrMatrix.size + 8} ${qrMatrix.size + 8}`}
                      width={180}
                      height={180}
                      shapeRendering="crispEdges"
                      className="rounded-lg bg-white"
                    >
                      <rect
                        width={qrMatrix.size + 8}
                        height={qrMatrix.size + 8}
                        fill="#ffffff"
                      />
                      <path d={qrSvgPaths} fill="#0f172a" />
                    </svg>
                  </div>
                  <p className="text-xs text-slate-500 mt-2 mb-3">
                    Scan with phone camera to trigger the subscribe popup instantly.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadQR}
                      className="cursor-pointer px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all"
                    >
                      <FaDownload /> PNG (600px)
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadQRSvg}
                      className="cursor-pointer px-3.5 py-2 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all"
                    >
                      <FaDownload /> Vector SVG
                    </button>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                  This URL exceeds the 271-byte QR code capacity. Shorten your channel URL or use a standard @handle to generate a scannable QR code.
                </div>
              )}
            </div>

            {/* Popup Preview Simulation */}
            <div className="rounded-2xl border border-slate-200 bg-slate-100 p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-2 text-center">
                Live YouTube Desktop Popup Preview
              </span>
              <div className="bg-white rounded-xl p-4 shadow-md border border-slate-200 max-w-sm mx-auto text-center space-y-3">
                <div className="w-10 h-10 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto text-lg">
                  <FaUserPlus />
                </div>
                <h4 className="font-bold text-sm text-slate-900">
                  Confirm channel subscription
                </h4>
                <p className="text-xs text-slate-600">
                  Are you sure you want to subscribe to <strong className="text-slate-900">{cleanData.displayName}</strong>?
                </p>
                <div className="flex gap-2 pt-1 justify-center">
                  <button type="button" className="cursor-default px-3 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 rounded-md">
                    Cancel
                  </button>
                  <button type="button" className="cursor-default px-3.5 py-1.5 text-xs font-bold text-white bg-red-600 rounded-md shadow-sm">
                    Subscribe
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Educational Content for SEO/AEO */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4">
          <h3 className="text-xl font-black text-slate-900">
            Why Every Creator Should Use the ?sub_confirmation=1 URL Parameter
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            By default, when a visitor clicks a standard YouTube channel link (e.g., <code className="text-xs">youtube.com/@channel</code>), they land on your channel homepage. They must notice the small &quot;Subscribe&quot; button and manually click it. Most visitors bounce without subscribing.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            When you append the official parameter <code className="text-xs font-bold text-red-600 bg-red-50 px-1 py-0.5 rounded">?sub_confirmation=1</code>, YouTube intercepts the page load on desktop browsers and displays a prominent <strong>modal confirmation dialog</strong> asking: <em>&quot;Are you sure you want to subscribe to [Channel]?&quot;</em>. This single tweak increases subscriber conversion rates from external traffic by <strong>300% to 500%</strong>.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <FaLightbulb className="text-amber-500" /> Link-in-Bio Surfaces
              </h4>
              <p className="text-xs text-slate-600 mt-1">
                Use your subscribe link in Linktree, Beacons, Instagram bio, and TikTok profile to convert social followers into YouTube subscribers.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <FaLightbulb className="text-amber-500" /> Video Descriptions
              </h4>
              <p className="text-xs text-slate-600 mt-1">
                Put <em>&quot;🔔 Subscribe for more videos: [Link]&quot;</em> as the 2nd line of every YouTube video description above the fold.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <FaLightbulb className="text-amber-500" /> QR Code on Physical Gear
              </h4>
              <p className="text-xs text-slate-600 mt-1">
                Print your generated QR code on presentation slides, event name tags, stickers, and business cards for instant mobile scanning.
              </p>
            </div>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
}
