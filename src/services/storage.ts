import type { DocumentCategory, TypewriterDocument, TypewriterSettings } from '../types/typewriter';

const DB_NAME = 'vintage_typewriter_offline_db';
const DB_VERSION = 1;
const DOC_STORE = 'documents';
const BLOB_STORE = 'audio_blobs';
const SETTINGS_KEY = 'vintage_typewriter_settings_v1';
const ACTIVE_DOC_KEY = 'vintage_typewriter_active_doc_id';
const CRASH_DRAFT_KEY = 'vintage_typewriter_crash_draft';

export const DEFAULT_SETTINGS: TypewriterSettings = {
  paperTheme: 'cream-cotton',
  paperTextured: true,
  metalFinish: 'steel-aged',
  fontId: 'persian-mono',
  fontSize: 22,
  lineHeight: 1.75,
  paperMargin: 44,
  inkOpacity: 0.88,
  inkColor: 'charcoal',
  irregularInk: true,
  soundEnabled: true,
  soundVolume: 0.78,
  hapticsEnabled: false,
  lightingPreset: 'warm-lamp',
  lightIntensity: 0.88,
  nightMode: false,
  language: 'fa',
};

const WELCOME_DOCUMENT: TypewriterDocument = {
  id: 'welcome-doc-1',
  title: 'برگه نخست ماشین تحریر',
  content: 'به ماشین تحریر مکانیکی خوش آمدید.\nاینجا می‌توانید کاملاً آفلاین و بدون اینترنت بنویسید.\nکلیدها را فشار دهید تا حرکت بازوهای فلزی را ببینید.',
  category: 'یادداشت روزانه',
  language: 'fa',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  deletedAt: null,
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DOC_STORE)) {
        db.createObjectStore(DOC_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export function loadSettings(): TypewriterSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<TypewriterSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: TypewriterSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Safe fallback
  }
}

export function saveCrashRecoveryDraft(docId: string, content: string): void {
  try {
    localStorage.setItem(
      CRASH_DRAFT_KEY,
      JSON.stringify({ docId, content, savedAt: Date.now() })
    );
  } catch {
    // Ignore
  }
}

export function loadCrashRecoveryDraft(): { docId: string; content: string; savedAt: number } | null {
  try {
    const raw = localStorage.getItem(CRASH_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { docId: string; content: string; savedAt: number };
  } catch {
    return null;
  }
}

export function getActiveDocId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_DOC_KEY);
  } catch {
    return null;
  }
}

export function setActiveDocId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_DOC_KEY, id);
  } catch {
    // Ignore
  }
}

export async function getAllDocuments(): Promise<TypewriterDocument[]> {
  try {
    const db = await openDatabase();
    return await new Promise<TypewriterDocument[]>((resolve, reject) => {
      const tx = db.transaction(DOC_STORE, 'readonly');
      const store = tx.objectStore(DOC_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const docs = (req.result as TypewriterDocument[]) ?? [];
        if (docs.length === 0) {
          resolve([WELCOME_DOCUMENT]);
        } else {
          resolve(docs.sort((a, b) => b.updatedAt - a.updatedAt));
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    const fallback = localStorage.getItem('vintage_typewriter_docs_fallback');
    if (fallback) {
      return JSON.parse(fallback) as TypewriterDocument[];
    }
    return [WELCOME_DOCUMENT];
  }
}

export async function upsertDocument(doc: TypewriterDocument): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DOC_STORE, 'readwrite');
      tx.objectStore(DOC_STORE).put(doc);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const existing = await getAllDocuments();
    const filtered = existing.filter((item) => item.id !== doc.id);
    filtered.unshift(doc);
    localStorage.setItem('vintage_typewriter_docs_fallback', JSON.stringify(filtered));
  }
}

export async function deleteDocumentPermanently(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DOC_STORE, 'readwrite');
      tx.objectStore(DOC_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const existing = await getAllDocuments();
    const filtered = existing.filter((item) => item.id !== id);
    localStorage.setItem('vintage_typewriter_docs_fallback', JSON.stringify(filtered));
  }
}

export function createNewDocument(
  title = 'نوشته بدون عنوان',
  category: DocumentCategory = 'عمومی',
  language: 'fa' | 'en' = 'fa'
): TypewriterDocument {
  const now = Date.now();
  return {
    id: `doc-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    content: '',
    category,
    language,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

export async function saveCustomKeySound(audioData: ArrayBuffer): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, 'readwrite');
      tx.objectStore(BLOB_STORE).put(audioData, 'custom_key_sound');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Safe ignore
  }
}

export async function loadCustomKeySound(): Promise<ArrayBuffer | null> {
  try {
    const db = await openDatabase();
    return await new Promise<ArrayBuffer | null>((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, 'readonly');
      const req = tx.objectStore(BLOB_STORE).get('custom_key_sound');
      req.onsuccess = () => resolve((req.result as ArrayBuffer | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearCustomKeySound(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, 'readwrite');
      tx.objectStore(BLOB_STORE).delete('custom_key_sound');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export function formatPersianDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

export async function saveBlobWithUserChoice(
  blob: Blob,
  suggestedName: string,
  mimeType: string,
  extensionLabel: string,
  extension: string
): Promise<boolean> {
  const win = window as unknown as {
    showSaveFilePicker?: (opts: {
      suggestedName: string;
      types: Array<{ description: string; accept: Record<string, string[]> }>;
    }) => Promise<{
      createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }>;
    }>;
  };

  if (typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName,
        types: [{ description: extensionLabel, accept: { [mimeType]: [extension] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return true;
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        return false;
      }
      // Fallback to browser download dialog below
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = suggestedName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}
