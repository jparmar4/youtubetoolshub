"use client";

import { useCallback, useSyncExternalStore } from "react";

const WORKSPACE_STORAGE_KEY = "yt_creator_workspace_v1";
const WORKSPACE_EVENT = "yt_creator_workspace_changed";

export interface ChecklistStep {
  id: string;
  label: string;
  description: string;
  toolSlug: string;
  toolLabel: string;
}

export const PRE_PUBLISH_STEPS: ChecklistStep[] = [
  {
    id: "topic-outlier",
    label: "Validate high-demand topic",
    description: "Check breakout outliers in your niche or trending topics.",
    toolSlug: "channel-outlier-scanner",
    toolLabel: "Outlier Scanner",
  },
  {
    id: "title-ctr",
    label: "Craft & score clickable title",
    description: "Generate hooks and test CTR punchiness before locking.",
    toolSlug: "youtube-title-ab-tester",
    toolLabel: "Title A/B Tester",
  },
  {
    id: "thumb-preview",
    label: "Test thumbnail in mobile feed",
    description: "Preview legibility alongside competing feed videos.",
    toolSlug: "youtube-thumbnail-feed-previewer",
    toolLabel: "Feed Previewer",
  },
  {
    id: "hook-retention",
    label: "Sharpen first 30-second hook",
    description: "Trim slow intros that trigger early retention drops.",
    toolSlug: "hook-auditor",
    toolLabel: "Hook Auditor",
  },
  {
    id: "seo-packaging",
    label: "Generate SEO description & tags",
    description: "Front-load search intent keywords and clean timestamps.",
    toolSlug: "youtube-description-generator",
    toolLabel: "Description Studio",
  },
  {
    id: "audio-loudness",
    label: "Verify -14 LUFS loudness",
    description: "Check vocal clarity and avoid YouTube volume normalization penalty.",
    toolSlug: "youtube-loudness-checker",
    toolLabel: "Loudness Checker",
  },
];

export interface CreatorWorkspaceState {
  channelQuery: string;
  trendingRegion: string;
  draftTopic: string;
  completedChecklist: string[];
  subscriberGoal: number;
}

export const DEFAULT_WORKSPACE_STATE: CreatorWorkspaceState = {
  channelQuery: "",
  trendingRegion: "us",
  draftTopic: "",
  completedChecklist: [],
  subscriberGoal: 1000,
};

function sanitizeState(raw: unknown): CreatorWorkspaceState {
  if (!raw || typeof raw !== "object") return DEFAULT_WORKSPACE_STATE;
  const obj = raw as Record<string, unknown>;
  const validStepIds = new Set(PRE_PUBLISH_STEPS.map((s) => s.id));

  return {
    channelQuery:
      typeof obj.channelQuery === "string" ? obj.channelQuery.slice(0, 160) : "",
    trendingRegion:
      typeof obj.trendingRegion === "string" && /^[a-z]{2}$/i.test(obj.trendingRegion)
        ? obj.trendingRegion.toLowerCase()
        : "us",
    draftTopic:
      typeof obj.draftTopic === "string" ? obj.draftTopic.slice(0, 140) : "",
    completedChecklist: Array.isArray(obj.completedChecklist)
      ? obj.completedChecklist.filter(
          (id): id is string => typeof id === "string" && validStepIds.has(id)
        )
      : [],
    subscriberGoal:
      typeof obj.subscriberGoal === "number" &&
      Number.isFinite(obj.subscriberGoal) &&
      obj.subscriberGoal >= 100
        ? obj.subscriberGoal
        : 1000,
  };
}

let cachedRaw: string | null = null;
let cachedSnapshot: CreatorWorkspaceState = DEFAULT_WORKSPACE_STATE;

function getSnapshot(): CreatorWorkspaceState {
  if (typeof window === "undefined") return DEFAULT_WORKSPACE_STATE;
  try {
    const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedSnapshot = raw ? sanitizeState(JSON.parse(raw)) : DEFAULT_WORKSPACE_STATE;
    }
    return cachedSnapshot;
  } catch {
    return DEFAULT_WORKSPACE_STATE;
  }
}

function getServerSnapshot(): CreatorWorkspaceState {
  return DEFAULT_WORKSPACE_STATE;
}

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(WORKSPACE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(WORKSPACE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function writeState(next: CreatorWorkspaceState) {
  if (typeof window === "undefined") return;
  try {
    const clean = sanitizeState(next);
    const serialized = JSON.stringify(clean);
    cachedRaw = serialized;
    cachedSnapshot = clean;
    localStorage.setItem(WORKSPACE_STORAGE_KEY, serialized);
    window.dispatchEvent(new CustomEvent(WORKSPACE_EVENT));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/**
 * Shared client store for the creator's saved channel, launchpad draft,
 * pre-publish checklist, trending region, and subscriber milestone goal.
 */
export function useCreatorWorkspace() {
  const workspace = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const updateWorkspace = useCallback(
    (updater: Partial<CreatorWorkspaceState> | ((prev: CreatorWorkspaceState) => CreatorWorkspaceState)) => {
      const current = getSnapshot();
      const next =
        typeof updater === "function"
          ? updater(current)
          : { ...current, ...updater };
      writeState(next);
    },
    []
  );

  const toggleChecklistStep = useCallback((stepId: string) => {
    const current = getSnapshot();
    const exists = current.completedChecklist.includes(stepId);
    const nextSteps = exists
      ? current.completedChecklist.filter((id) => id !== stepId)
      : [...current.completedChecklist, stepId];
    writeState({ ...current, completedChecklist: nextSteps });
  }, []);

  const resetChecklist = useCallback(() => {
    const current = getSnapshot();
    writeState({ ...current, completedChecklist: [], draftTopic: "" });
  }, []);

  return {
    workspace,
    updateWorkspace,
    toggleChecklistStep,
    resetChecklist,
  };
}

/**
 * Extracts a short readable text preview and optional image URL from saved vault content.
 */
export function summarizeVaultContent(content: unknown): {
  preview: string;
  imageUrl?: string;
  copyText: string;
} {
  if (typeof content === "string") {
    const trimmed = content.trim();
    return {
      preview: trimmed.replace(/[#*`]+/g, "").slice(0, 140) || "Saved generation",
      copyText: trimmed,
    };
  }

  if (Array.isArray(content)) {
    const joined = content
      .map((entry) => (typeof entry === "string" ? entry : JSON.stringify(entry)))
      .filter(Boolean)
      .join("\n");
    return {
      preview: joined.replace(/\s+/g, " ").slice(0, 140) || "Saved list",
      copyText: joined,
    };
  }

  if (content && typeof content === "object") {
    const obj = content as Record<string, unknown>;
    const imageUrl =
      typeof obj.imageUrl === "string" && obj.imageUrl.startsWith("http")
        ? obj.imageUrl
        : undefined;

    const preferredKeys = [
      "result",
      "summary",
      "text",
      "title",
      "prompt",
      "topic",
      "channel",
      "description",
      "items",
    ];
    for (const key of preferredKeys) {
      const val = obj[key];
      if (typeof val === "string" && val.trim()) {
        return {
          preview: val.replace(/[#*`]+/g, "").replace(/\s+/g, " ").trim().slice(0, 140),
          imageUrl,
          copyText: val.trim(),
        };
      }
      if (Array.isArray(val) && val.length > 0) {
        const firstText = val
          .map((item) => (typeof item === "string" ? item : JSON.stringify(item)))
          .join("\n");
        return {
          preview: firstText.replace(/\s+/g, " ").slice(0, 140),
          imageUrl,
          copyText: firstText,
        };
      }
    }

    const stringified = JSON.stringify(obj, null, 2);
    return {
      preview: imageUrl
        ? "AI generated thumbnail image"
        : stringified.replace(/\s+/g, " ").slice(0, 120),
      imageUrl,
      copyText: stringified,
    };
  }

  return {
    preview: "Saved creation",
    copyText: "",
  };
}
