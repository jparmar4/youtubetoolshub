"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useSession } from "next-auth/react";

export const VIDEO_PACK_STORAGE_KEY = "yt_hub_video_pack_v1";
export const VIDEO_PACK_PROJECTS_STORAGE_KEY = "yt_hub_video_pack_projects_v2";
const VIDEO_PACK_CHANGE_EVENT = "yt-hub-video-pack-change";

export interface VideoPack {
  topic: string;
  selectedTitle: string;
  titleVariants: string[];
  description: string;
  chapters: string[];
  tags: string[];
  thumbnailPrompt: string;
  notes: string;
  updatedAt: string;
}

export interface VideoPackProject {
  id: string;
  name: string;
  pack: VideoPack;
}

interface StoredProjectsState {
  activeId: string;
  projects: VideoPackProject[];
}

export const EMPTY_VIDEO_PACK: VideoPack = {
  topic: "",
  selectedTitle: "",
  titleVariants: [],
  description: "",
  chapters: [],
  tags: [],
  thumbnailPrompt: "",
  notes: "",
  updatedAt: "",
};

const DEFAULT_PROJECT_ID = "default-pack";

function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

function normalizeStoredPack(raw: unknown): VideoPack {
  if (!raw || typeof raw !== "object") return { ...EMPTY_VIDEO_PACK };
  const obj = raw as Record<string, unknown>;
  return {
    topic: typeof obj.topic === "string" ? obj.topic : "",
    selectedTitle: typeof obj.selectedTitle === "string" ? obj.selectedTitle : "",
    titleVariants: sanitizeStringArray(obj.titleVariants),
    description: typeof obj.description === "string" ? obj.description : "",
    chapters: sanitizeStringArray(obj.chapters),
    tags: sanitizeStringArray(obj.tags),
    thumbnailPrompt: typeof obj.thumbnailPrompt === "string" ? obj.thumbnailPrompt : "",
    notes: typeof obj.notes === "string" ? obj.notes : "",
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : "",
  };
}

function normalizeProjectsState(raw: unknown, legacyPack?: VideoPack): StoredProjectsState {
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.projects) && obj.projects.length > 0) {
      const cleaned: VideoPackProject[] = obj.projects
        .filter((p): p is Record<string, unknown> => Boolean(p) && typeof p === "object")
        .slice(0, 15)
        .map((p, idx) => ({
          id: typeof p.id === "string" && p.id.trim() ? p.id.trim() : `pack-${idx + 1}`,
          name:
            typeof p.name === "string" && p.name.trim()
              ? p.name.trim().slice(0, 60)
              : `Video Project ${idx + 1}`,
          pack: normalizeStoredPack(p.pack),
        }));
      if (cleaned.length > 0) {
        const activeId =
          typeof obj.activeId === "string" && cleaned.some((p) => p.id === obj.activeId)
            ? obj.activeId
            : cleaned[0].id;
        return { activeId, projects: cleaned };
      }
    }
  }

  return {
    activeId: DEFAULT_PROJECT_ID,
    projects: [
      {
        id: DEFAULT_PROJECT_ID,
        name: "Primary Video Brief",
        pack: legacyPack || { ...EMPTY_VIDEO_PACK },
      },
    ],
  };
}

export function computeVideoPackItemCount(pack: VideoPack): number {
  let count = 0;
  if (pack.topic.trim()) count += 1;
  if (pack.titleVariants.length > 0) {
    count += pack.titleVariants.length;
    const selected = pack.selectedTitle.trim();
    if (selected && !pack.titleVariants.includes(selected)) {
      count += 1;
    }
  } else if (pack.selectedTitle.trim()) {
    count += 1;
  }
  if (pack.description.trim()) count += 1;
  if (pack.chapters.length > 0) count += 1;
  if (pack.tags.length > 0) count += 1;
  if (pack.thumbnailPrompt.trim()) count += 1;
  if (pack.notes.trim()) count += 1;
  return count;
}

export function formatVideoPackMarkdown(pack: VideoPack): string {
  const title = pack.selectedTitle.trim() || pack.topic.trim() || "Untitled YouTube Video Brief";
  const lines: string[] = [
    `# Video Brief: ${title}`,
    "",
    `> Generated with **YouTube Tools Hub** (youtubetoolshub.com)${
      pack.updatedAt ? ` · Last updated: ${new Date(pack.updatedAt).toLocaleString()}` : ""
    }`,
    "",
    "---",
    "",
    "## Topic / Core Angle",
    pack.topic.trim() || "_Not set yet_",
    "",
    "## Selected Title",
    pack.selectedTitle.trim() || "_Not selected yet_",
    "",
  ];

  if (pack.titleVariants.length > 0) {
    lines.push("## Title Variants");
    for (const variant of pack.titleVariants) {
      const marker = variant === pack.selectedTitle.trim() ? " *(selected)*" : "";
      lines.push(`- ${variant}${marker}`);
    }
    lines.push("");
  }

  lines.push("## SEO Description");
  lines.push(pack.description.trim() || "_No description saved yet_");
  lines.push("");

  lines.push("## Chapters / Timestamps");
  if (pack.chapters.length > 0) {
    for (const ch of pack.chapters) {
      lines.push(ch);
    }
  } else {
    lines.push("_No chapters saved yet_");
  }
  lines.push("");

  lines.push("## YouTube Tags");
  if (pack.tags.length > 0) {
    lines.push(pack.tags.join(", "));
  } else {
    lines.push("_No tags saved yet_");
  }
  lines.push("");

  lines.push("## Thumbnail Concept / Prompt");
  lines.push(pack.thumbnailPrompt.trim() || "_No thumbnail prompt saved yet_");
  lines.push("");

  lines.push("## Creator Notes");
  lines.push(pack.notes.trim() || "_No notes yet_");
  lines.push("");

  return lines.join("\n");
}

interface SaveIdeaInput {
  title: string;
  topic?: string;
  thumbnailPrompt?: string;
  notes?: string;
}

interface VideoPackContextValue {
  pack: VideoPack;
  projects: VideoPackProject[];
  activeProjectId: string;
  cloudSynced: boolean;
  isHydrated: boolean;
  isOpen: boolean;
  itemCount: number;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  createProject: (name?: string) => void;
  switchProject: (id: string) => void;
  deleteProject: (id: string) => void;
  updatePack: (patch: Partial<VideoPack>) => void;
  saveTitleVariant: (title: string, options?: { select?: boolean; topic?: string }) => void;
  saveTitleVariantsBatch: (titles: string[], topic?: string) => void;
  selectTitle: (title: string) => void;
  removeTitleVariant: (title: string) => void;
  saveDescription: (description: string, topic?: string) => void;
  saveTags: (tags: string[], topic?: string) => void;
  removeTag: (tag: string) => void;
  saveChapters: (chapters: string[], topic?: string) => void;
  saveIdea: (idea: SaveIdeaInput) => void;
  clearPack: () => void;
  exportBriefMarkdown: () => string;
}

const VideoPackContext = createContext<VideoPackContextValue | undefined>(undefined);

const DEFAULT_PROJECTS_STATE: StoredProjectsState = {
  activeId: DEFAULT_PROJECT_ID,
  projects: [
    { id: DEFAULT_PROJECT_ID, name: "Primary Video Brief", pack: EMPTY_VIDEO_PACK },
  ],
};

let cachedRawState: string | null | undefined;
let cachedParsedState: StoredProjectsState = DEFAULT_PROJECTS_STATE;

function readProjectsSnapshot(): StoredProjectsState {
  if (typeof window === "undefined") return DEFAULT_PROJECTS_STATE;
  try {
    const rawV2 = window.localStorage.getItem(VIDEO_PACK_PROJECTS_STORAGE_KEY);
    if (rawV2 !== null) {
      if (rawV2 === cachedRawState) return cachedParsedState;
      cachedRawState = rawV2;
      cachedParsedState = normalizeProjectsState(JSON.parse(rawV2));
      return cachedParsedState;
    }

    const rawLegacy = window.localStorage.getItem(VIDEO_PACK_STORAGE_KEY);
    if (rawLegacy === cachedRawState) return cachedParsedState;
    cachedRawState = rawLegacy;
    const legacyPack = rawLegacy ? normalizeStoredPack(JSON.parse(rawLegacy)) : EMPTY_VIDEO_PACK;
    cachedParsedState = normalizeProjectsState(null, legacyPack);
    return cachedParsedState;
  } catch {
    return cachedParsedState;
  }
}

function getServerProjectsSnapshot(): StoredProjectsState {
  return DEFAULT_PROJECTS_STATE;
}

function subscribeToPack(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === VIDEO_PACK_STORAGE_KEY ||
      event.key === VIDEO_PACK_PROJECTS_STORAGE_KEY
    ) {
      callback();
    }
  };
  const onLocalChange = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(VIDEO_PACK_CHANGE_EVENT, onLocalChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(VIDEO_PACK_CHANGE_EVENT, onLocalChange);
  };
}

function subscribeNoop(): () => void {
  return () => {};
}

export function VideoPackProvider({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const state = useSyncExternalStore(
    subscribeToPack,
    readProjectsSnapshot,
    getServerProjectsSnapshot,
  );
  const isHydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const [isOpen, setIsOpen] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedCloudRef = useRef(false);

  const activeProject = useMemo(
    () => state.projects.find((p) => p.id === state.activeId) || state.projects[0],
    [state],
  );
  const pack = activeProject?.pack || EMPTY_VIDEO_PACK;

  const writeStateToLocal = useCallback((next: StoredProjectsState) => {
    const serialized = JSON.stringify(next);
    cachedRawState = serialized;
    cachedParsedState = next;
    const active = next.projects.find((p) => p.id === next.activeId) || next.projects[0];
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(VIDEO_PACK_PROJECTS_STORAGE_KEY, serialized);
        if (active) {
          window.localStorage.setItem(VIDEO_PACK_STORAGE_KEY, JSON.stringify(active.pack));
        }
      } catch {
        // ignore storage quota errors
      }
      window.dispatchEvent(new Event(VIDEO_PACK_CHANGE_EVENT));
    }
  }, []);

  const scheduleCloudPush = useCallback(
    (next: StoredProjectsState) => {
      if (status !== "authenticated") return;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        fetch("/api/workspace", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoPacks: next }),
        })
          .then((res) => {
            if (res.ok) setCloudSynced(true);
          })
          .catch(() => {});
      }, 900);
    },
    [status],
  );

  // Pull and timestamp-merge cloud video packs once on sign-in so multi-device edits aren't overwritten
  useEffect(() => {
    if (status !== "authenticated" || loadedCloudRef.current) return;
    loadedCloudRef.current = true;
    let cancelled = false;

    fetch("/api/workspace")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.videoPacks) return;
        const remote = normalizeProjectsState(data.videoPacks);
        const local = readProjectsSnapshot();
        const localItems = local.projects.reduce(
          (sum, p) => sum + computeVideoPackItemCount(p.pack),
          0,
        );
        const remoteItems = remote.projects.reduce(
          (sum, p) => sum + computeVideoPackItemCount(p.pack),
          0,
        );
        if (remoteItems > 0 && localItems === 0) {
          writeStateToLocal(remote);
        } else if (remoteItems > 0 && localItems > 0) {
          const byId = new Map(local.projects.map((p) => [p.id, p]));
          let changed = false;
          for (const rp of remote.projects) {
            const lp = byId.get(rp.id);
            if (!lp) {
              if (computeVideoPackItemCount(rp.pack) > 0) {
                byId.set(rp.id, rp);
                changed = true;
              }
            } else {
              const rTime = Date.parse(rp.pack.updatedAt || "") || 0;
              const lTime = Date.parse(lp.pack.updatedAt || "") || 0;
              if (rTime > lTime) {
                byId.set(rp.id, rp);
                changed = true;
              }
            }
          }
          if (changed) {
            writeStateToLocal({
              activeId: byId.has(local.activeId) ? local.activeId : remote.activeId,
              projects: Array.from(byId.values()).slice(0, 12),
            });
          }
        }
        setCloudSynced(true);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [status, writeStateToLocal]);

  const persistState = useCallback(
    (updater: (prev: StoredProjectsState) => StoredProjectsState) => {
      const prev = readProjectsSnapshot();
      const next = updater(prev);
      writeStateToLocal(next);
      scheduleCloudPush(next);
    },
    [writeStateToLocal, scheduleCloudPush],
  );

  const persistPack = useCallback(
    (updater: (prev: VideoPack) => VideoPack) => {
      persistState((prevState) => {
        const nextProjects = prevState.projects.map((proj) => {
          if (proj.id !== prevState.activeId) return proj;
          const updated: VideoPack = {
            ...updater(proj.pack),
            updatedAt: new Date().toISOString(),
          };
          const autoName =
            proj.name === "Primary Video Brief" && (updated.selectedTitle || updated.topic)
              ? (updated.selectedTitle || updated.topic).slice(0, 42)
              : proj.name;
          return { ...proj, name: autoName, pack: updated };
        });
        return { ...prevState, projects: nextProjects };
      });
    },
    [persistState],
  );

  const createProject = useCallback(
    (rawName?: string) => {
      persistState((prevState) => {
        if (prevState.projects.length >= 15) return prevState;
        const id = `pack-${Date.now().toString(36)}`;
        const name =
          rawName && rawName.trim()
            ? rawName.trim().slice(0, 60)
            : `Video Brief #${prevState.projects.length + 1}`;
        return {
          activeId: id,
          projects: [
            ...prevState.projects,
            { id, name, pack: { ...EMPTY_VIDEO_PACK, updatedAt: new Date().toISOString() } },
          ],
        };
      });
    },
    [persistState],
  );

  const switchProject = useCallback(
    (id: string) => {
      persistState((prevState) => {
        if (!prevState.projects.some((p) => p.id === id)) return prevState;
        return { ...prevState, activeId: id };
      });
    },
    [persistState],
  );

  const deleteProject = useCallback(
    (id: string) => {
      persistState((prevState) => {
        const remaining = prevState.projects.filter((p) => p.id !== id);
        if (remaining.length === 0) {
          return DEFAULT_PROJECTS_STATE;
        }
        const activeId =
          prevState.activeId === id ? remaining[0].id : prevState.activeId;
        return { activeId, projects: remaining };
      });
    },
    [persistState],
  );

  const updatePack = useCallback(
    (patch: Partial<VideoPack>) => {
      persistPack((prev) => ({
        ...prev,
        ...patch,
        titleVariants:
          patch.titleVariants !== undefined
            ? sanitizeStringArray(patch.titleVariants)
            : prev.titleVariants,
        chapters:
          patch.chapters !== undefined
            ? sanitizeStringArray(patch.chapters)
            : prev.chapters,
        tags:
          patch.tags !== undefined ? sanitizeStringArray(patch.tags) : prev.tags,
      }));
    },
    [persistPack],
  );

  const saveTitleVariant = useCallback(
    (rawTitle: string, options?: { select?: boolean; topic?: string }) => {
      const title = rawTitle.trim();
      if (!title) return;
      persistPack((prev) => {
        const variants = prev.titleVariants.includes(title)
          ? prev.titleVariants
          : [title, ...prev.titleVariants];
        const shouldSelect = options?.select ?? !prev.selectedTitle.trim();
        return {
          ...prev,
          topic: prev.topic.trim() || options?.topic?.trim() || prev.topic,
          selectedTitle: shouldSelect ? title : prev.selectedTitle,
          titleVariants: variants,
        };
      });
    },
    [persistPack],
  );

  const saveTitleVariantsBatch = useCallback(
    (rawTitles: string[], topic?: string) => {
      const cleaned = sanitizeStringArray(rawTitles);
      if (cleaned.length === 0) return;
      persistPack((prev) => {
        const merged = sanitizeStringArray([...prev.titleVariants, ...cleaned]);
        return {
          ...prev,
          topic: prev.topic.trim() || topic?.trim() || prev.topic,
          selectedTitle: prev.selectedTitle.trim() || cleaned[0] || "",
          titleVariants: merged,
        };
      });
    },
    [persistPack],
  );

  const selectTitle = useCallback(
    (title: string) => {
      const trimmed = title.trim();
      persistPack((prev) => ({
        ...prev,
        selectedTitle: trimmed,
        titleVariants:
          trimmed && !prev.titleVariants.includes(trimmed)
            ? [trimmed, ...prev.titleVariants]
            : prev.titleVariants,
      }));
    },
    [persistPack],
  );

  const removeTitleVariant = useCallback(
    (title: string) => {
      persistPack((prev) => {
        const nextVariants = prev.titleVariants.filter((t) => t !== title);
        const nextSelected =
          prev.selectedTitle === title ? nextVariants[0] || "" : prev.selectedTitle;
        return {
          ...prev,
          selectedTitle: nextSelected,
          titleVariants: nextVariants,
        };
      });
    },
    [persistPack],
  );

  const saveDescription = useCallback(
    (description: string, topic?: string) => {
      const trimmed = description.trim();
      if (!trimmed) return;
      persistPack((prev) => ({
        ...prev,
        topic: prev.topic.trim() || topic?.trim() || prev.topic,
        description: trimmed,
      }));
    },
    [persistPack],
  );

  const saveTags = useCallback(
    (tags: string[], topic?: string) => {
      const cleaned = sanitizeStringArray(tags);
      if (cleaned.length === 0) return;
      persistPack((prev) => ({
        ...prev,
        topic: prev.topic.trim() || topic?.trim() || prev.topic,
        tags: cleaned,
      }));
    },
    [persistPack],
  );

  const removeTag = useCallback(
    (tag: string) => {
      persistPack((prev) => ({
        ...prev,
        tags: prev.tags.filter((t) => t !== tag),
      }));
    },
    [persistPack],
  );

  const saveChapters = useCallback(
    (chapters: string[], topic?: string) => {
      const cleaned = sanitizeStringArray(chapters);
      if (cleaned.length === 0) return;
      persistPack((prev) => ({
        ...prev,
        topic: prev.topic.trim() || topic?.trim() || prev.topic,
        chapters: cleaned,
      }));
    },
    [persistPack],
  );

  const saveIdea = useCallback(
    (idea: SaveIdeaInput) => {
      const title = idea.title.trim();
      if (!title) return;
      persistPack((prev) => {
        const variants = prev.titleVariants.includes(title)
          ? prev.titleVariants
          : [title, ...prev.titleVariants];
        const nextTopic = idea.topic?.trim() || prev.topic.trim() || title;
        const incomingNote = idea.notes?.trim() || "";
        const nextNotes = incomingNote
          ? prev.notes.trim() && !prev.notes.includes(incomingNote)
            ? `${prev.notes.trim()}\n\n${incomingNote}`
            : incomingNote
          : prev.notes;

        return {
          ...prev,
          topic: nextTopic,
          selectedTitle: prev.selectedTitle.trim() || title,
          titleVariants: variants,
          thumbnailPrompt: idea.thumbnailPrompt?.trim() || prev.thumbnailPrompt,
          notes: nextNotes,
        };
      });
    },
    [persistPack],
  );

  const clearPack = useCallback(() => {
    persistPack(() => ({ ...EMPTY_VIDEO_PACK }));
  }, [persistPack]);

  const exportBriefMarkdown = useCallback(() => formatVideoPackMarkdown(pack), [pack]);
  const itemCount = useMemo(() => computeVideoPackItemCount(pack), [pack]);

  const openDrawer = useCallback(() => setIsOpen(true), []);
  const closeDrawer = useCallback(() => setIsOpen(false), []);
  const toggleDrawer = useCallback(() => setIsOpen((prev) => !prev), []);

  const value = useMemo<VideoPackContextValue>(
    () => ({
      pack,
      projects: state.projects,
      activeProjectId: state.activeId,
      cloudSynced,
      isHydrated,
      isOpen,
      itemCount,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      createProject,
      switchProject,
      deleteProject,
      updatePack,
      saveTitleVariant,
      saveTitleVariantsBatch,
      selectTitle,
      removeTitleVariant,
      saveDescription,
      saveTags,
      removeTag,
      saveChapters,
      saveIdea,
      clearPack,
      exportBriefMarkdown,
    }),
    [
      pack,
      state.projects,
      state.activeId,
      cloudSynced,
      isHydrated,
      isOpen,
      itemCount,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      createProject,
      switchProject,
      deleteProject,
      updatePack,
      saveTitleVariant,
      saveTitleVariantsBatch,
      selectTitle,
      removeTitleVariant,
      saveDescription,
      saveTags,
      removeTag,
      saveChapters,
      saveIdea,
      clearPack,
      exportBriefMarkdown,
    ],
  );

  return (
    <VideoPackContext.Provider value={value}>{children}</VideoPackContext.Provider>
  );
}

export function useVideoPack(): VideoPackContextValue {
  const ctx = useContext(VideoPackContext);
  if (!ctx) {
    throw new Error("useVideoPack must be used inside a VideoPackProvider");
  }
  return ctx;
}
