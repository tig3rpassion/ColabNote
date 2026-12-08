import { NotebookDocument, RecentNotebookMeta } from '../types/notebook';

const INDEX_KEY = 'colabnote_recent_index_v1';
const DOC_PREFIX = 'colabnote_doc_v1_';
const MAX_RECENT_ITEMS = 20;

export function loadRecentNotebooks(): RecentNotebookMeta[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is RecentNotebookMeta => Boolean(item && typeof item.id === 'string'))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function loadNotebookById(id: string): NotebookDocument | null {
  try {
    const raw = localStorage.getItem(`${DOC_PREFIX}${id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NotebookDocument;
    if (!parsed || !Array.isArray(parsed.cells)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveNotebookToStorage(notebook: NotebookDocument): boolean {
  try {
    const codeCellCount = notebook.cells.filter((c) => c.cell_type === 'code').length;
    const markdownCellCount = notebook.cells.length - codeCellCount;

    const meta: RecentNotebookMeta = {
      id: notebook.id,
      name: notebook.name,
      cellCount: notebook.cells.length,
      codeCellCount,
      markdownCellCount,
      updatedAt: notebook.updatedAt,
      isSample: notebook.isSample,
    };

    localStorage.setItem(`${DOC_PREFIX}${notebook.id}`, JSON.stringify(notebook));

    const existing = loadRecentNotebooks().filter((item) => item.id !== notebook.id);
    const updated = [meta, ...existing].slice(0, MAX_RECENT_ITEMS);
    localStorage.setItem(INDEX_KEY, JSON.stringify(updated));
    return true;
  } catch {
    // Handle quota exceeded gracefully (e.g., very large embedded base64 images)
    return false;
  }
}

export function deleteNotebookFromStorage(id: string): RecentNotebookMeta[] {
  try {
    localStorage.removeItem(`${DOC_PREFIX}${id}`);
    const remaining = loadRecentNotebooks().filter((item) => item.id !== id);
    localStorage.setItem(INDEX_KEY, JSON.stringify(remaining));
    return remaining;
  } catch {
    return loadRecentNotebooks();
  }
}

export function formatKoreanDateTime(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 45) return '방금 전';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}분 전`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}시간 전`;

  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}.${month}.${day} ${hours}:${minutes}`;
}
