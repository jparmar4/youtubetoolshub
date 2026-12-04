
export interface SavedItem {
    id: string;
    type: 'audit' | 'title' | 'idea' | 'hashtag' | 'other'; // Added 'other' for flexibility
    content: unknown;
    date: string;
    toolSlug: string;
}

async function isSignedInSession(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    try {
        const response = await fetch('/api/auth/session', { cache: 'no-store' });
        if (!response.ok) return false;
        const data = await response.json().catch(() => null);
        return Boolean(data && typeof data === 'object' && (data as { user?: { email?: unknown } }).user?.email);
    } catch {
        return false;
    }
}

export const saveItem = async (item: Omit<SavedItem, 'id' | 'date'>) => {
    if (typeof window === 'undefined') return;
    if (!(await isSignedInSession())) return null;

    try {
        const response = await fetch('/api/history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item),
        });

        if (!response.ok) throw new Error('Failed to save to cloud');
        const data = await response.json();

        return {
            ...item,
            id: data.id,
            date: new Date().toISOString()
        };
    } catch (error) {
        console.error("Save error:", error);
        return null;
    }
};

interface HistoryItem {
    id: string;
    tool_slug: string;
    content: unknown;
    created_at: string;
}

export const getSavedItems = async (): Promise<SavedItem[]> => {
    if (typeof window === 'undefined') return [];

    try {
        const response = await fetch('/api/history');
        if (response.status === 401) return []; // Not logged in
        if (!response.ok) throw new Error('Failed to fetch history');

        const data: unknown = await response.json();
        if (
            data &&
            typeof data === 'object' &&
            !Array.isArray(data) &&
            (data as { authenticated?: unknown }).authenticated === false
        ) {
            return [];
        }
        const items: HistoryItem[] = Array.isArray(data)
            ? (data as HistoryItem[])
            : data &&
                typeof data === 'object' &&
                Array.isArray((data as { items?: unknown }).items)
              ? ((data as { items: HistoryItem[] }).items)
              : [];

        return items.map((item) => {
            const slug =
                typeof item.tool_slug === 'string' && item.tool_slug.length > 0
                    ? item.tool_slug
                    : 'unknown-tool';

            return {
                id: item.id,
                // Map tool_slug to type
                type: slug.includes('audit') ? 'audit' :
                    slug.includes('title') ? 'title' :
                        slug.includes('idea') ? 'idea' :
                            slug.includes('hashtag') ? 'hashtag' : 'other',
                content: item.content,
                // Map created_at to date
                date: item.created_at || new Date().toISOString(),
                // Map tool_slug to toolSlug
                toolSlug: slug,
            };
        });
    } catch (error) {
        console.error("Fetch error:", error);
        return [];
    }
};

export const deleteItem = async (id: string) => {
    if (typeof window === 'undefined') return;
    if (!(await isSignedInSession())) return;

    try {
        await fetch(`/api/history?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (error) {
        console.error("Delete error:", error);
    }
};

export const getRecentTools = async (): Promise<string[]> => {
    // For now, we fetch latest items to infer recent tools
    const items = await getSavedItems();
    return Array.from(new Set(items.map(i => i.toolSlug))).slice(0, 5);
};

