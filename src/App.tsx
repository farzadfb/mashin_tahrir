import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  FolderOpen,
  LampDesk,
  Save,
  Settings,
  Square,
  Video,
} from 'lucide-react';
import { DocumentsDrawer } from './components/DocumentsDrawer';
import { PaperFontQuickDrawer } from './components/PaperFontQuickDrawer';
import { PermissionPromptDialog } from './components/PermissionPromptDialog';
import { SettingsModal } from './components/SettingsModal';
import { TypewriterViewport } from './components/TypewriterViewport';
import { VideoStudioModal } from './components/VideoStudioModal';
import { soundEngine } from './engine/soundEngine';
import type { RenderedMediaResult } from './engine/videoRecorder';
import {
  confirmStoragePermission,
  loadPermissions,
  requestMicrophonePermission,
  requestVibrationPermission,
  updatePermissionState,
} from './services/permissions';
import {
  createNewDocument,
  deleteDocumentPermanently,
  getActiveDocId,
  getAllDocuments,
  loadCrashRecoveryDraft,
  loadCustomKeySound,
  loadSettings,
  saveBlobWithUserChoice,
  saveCrashRecoveryDraft,
  saveSettings,
  setActiveDocId,
  upsertDocument,
} from './services/storage';
import type {
  DocumentCategory,
  PermissionKey,
  PermissionRecord,
  TypewriterDocument,
  TypewriterSettings,
  TypingEvent,
} from './types/typewriter';

export default function App() {
  const [settings, setSettings] = useState<TypewriterSettings>(() => loadSettings());
  const [permissions, setPermissions] = useState<Record<PermissionKey, PermissionRecord>>(() =>
    loadPermissions()
  );
  const [documents, setDocuments] = useState<TypewriterDocument[]>([]);
  const [activeDocId, setActiveDocIdState] = useState<string>('');
  const [hasCustomSound, setHasCustomSound] = useState(false);

  // Modals & Drawers
  const [paperDrawerOpen, setPaperDrawerOpen] = useState(false);
  const [docsDrawerOpen, setDocsDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [videoStudioOpen, setVideoStudioOpen] = useState(false);
  const [pendingPermission, setPendingPermission] = useState<PermissionKey | null>(null);
  const [pendingSaveAction, setPendingSaveAction] = useState<(() => Promise<void>) | null>(null);

  // Video Recording Timeline State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStartMs, setRecordingStartMs] = useState(0);
  const [recordingInitialText, setRecordingInitialText] = useState('');
  const [recordedEvents, setRecordedEvents] = useState<TypingEvent[]>([]);

  // Toast feedback
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  // Mobile visualViewport height for smart keyboard adaptation
  const [appHeight, setAppHeight] = useState<string>('100dvh');

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2800);
  }, []);

  useEffect(() => {
    const syncVp = () => {
      if (window.visualViewport) {
        setAppHeight(`${Math.round(window.visualViewport.height)}px`);
      } else {
        setAppHeight('100dvh');
      }
    };
    syncVp();
    window.visualViewport?.addEventListener('resize', syncVp);
    return () => window.visualViewport?.removeEventListener('resize', syncVp);
  }, []);

  // Initialize Sound Engine & Load IndexedDB Documents + Crash Recovery
  useEffect(() => {
    soundEngine.setConfig(settings.soundEnabled, settings.soundVolume);
  }, [settings.soundEnabled, settings.soundVolume]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [docs, customSound] = await Promise.all([
        getAllDocuments(),
        loadCustomKeySound(),
      ]);
      if (!mounted) return;

      const savedId = getActiveDocId();
      const validDocs = docs.filter((d) => d.deletedAt === null);
      let initialActive =
        docs.find((d) => d.id === savedId && d.deletedAt === null) ?? validDocs[0];

      if (!initialActive) {
        initialActive = createNewDocument('برگه جدید', 'عمومی', settings.language);
        await upsertDocument(initialActive);
        docs.unshift(initialActive);
      }

      // Check crash recovery draft
      const draft = loadCrashRecoveryDraft();
      if (draft && draft.docId === initialActive.id && draft.content !== initialActive.content) {
        initialActive = {
          ...initialActive,
          content: draft.content,
          updatedAt: draft.savedAt,
        };
        await upsertDocument(initialActive);
      }

      setDocuments(docs);
      setActiveDocIdState(initialActive.id);
      setActiveDocId(initialActive.id);

      if (customSound) {
        await soundEngine.setCustomKeyAudio(customSound);
        setHasCustomSound(true);
      }
    })();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeDoc = useMemo(() => {
    return (
      documents.find((d) => d.id === activeDocId) ??
      documents.find((d) => d.deletedAt === null) ??
      null
    );
  }, [documents, activeDocId]);

  const updateSettings = useCallback((patch: Partial<TypewriterSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  // Auto-save debounce timer
  const saveTimeoutRef = useRef<number | null>(null);

  const handleTextChange = useCallback(
    (nextText: string, newEvents: TypingEvent[]) => {
      if (!activeDoc) return;
      const now = Date.now();
      saveCrashRecoveryDraft(activeDoc.id, nextText);

      const updatedDoc: TypewriterDocument = {
        ...activeDoc,
        content: nextText,
        updatedAt: now,
      };

      setDocuments((prev) => prev.map((d) => (d.id === updatedDoc.id ? updatedDoc : d)));

      if (isRecording && newEvents.length > 0) {
        setRecordedEvents((prev) => [...prev, ...newEvents]);
      }

      if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = window.setTimeout(() => {
        upsertDocument(updatedDoc).catch(() => {});
      }, 350);
    },
    [activeDoc, isRecording]
  );

  const handleToggleRecording = () => {
    if (!isRecording) {
      setRecordingInitialText(activeDoc?.content ?? '');
      setRecordedEvents([]);
      setRecordingStartMs(performance.now());
      setIsRecording(true);
      showNotice('ضبط تایپ آغاز شد — شروع به نوشتن کنید');
    } else {
      setIsRecording(false);
      setVideoStudioOpen(true);
    }
  };

  // Document management handlers
  const handleSelectDoc = (id: string) => {
    setActiveDocIdState(id);
    setActiveDocId(id);
  };

  const handleCreateDoc = async () => {
    const newDoc = createNewDocument('برگه جدید', 'عمومی', settings.language);
    await upsertDocument(newDoc);
    setDocuments((prev) => [newDoc, ...prev]);
    setActiveDocIdState(newDoc.id);
    setActiveDocId(newDoc.id);
    showNotice('برگه جدید آماده تایپ است');
  };

  const handleRenameDoc = async (id: string, title: string, category: DocumentCategory) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    const updated = { ...target, title, category, updatedAt: Date.now() };
    await upsertDocument(updated);
    setDocuments((prev) => prev.map((d) => (d.id === id ? updated : d)));
  };

  const handleSoftDeleteDoc = async (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    const updated = { ...target, deletedAt: Date.now() };
    await upsertDocument(updated);
    const nextDocs = documents.map((d) => (d.id === id ? updated : d));
    setDocuments(nextDocs);
    if (activeDocId === id) {
      const nextActive = nextDocs.find((d) => d.deletedAt === null);
      if (nextActive) {
        setActiveDocIdState(nextActive.id);
        setActiveDocId(nextActive.id);
      } else {
        const fresh = createNewDocument('برگه جدید', 'عمومی', settings.language);
        await upsertDocument(fresh);
        setDocuments([fresh, ...nextDocs]);
        setActiveDocIdState(fresh.id);
        setActiveDocId(fresh.id);
      }
    }
    showNotice('نوشته به سطل زباله منتقل شد');
  };

  const handleRestoreDoc = async (id: string) => {
    const target = documents.find((d) => d.id === id);
    if (!target) return;
    const updated = { ...target, deletedAt: null, updatedAt: Date.now() };
    await upsertDocument(updated);
    setDocuments((prev) => prev.map((d) => (d.id === id ? updated : d)));
    showNotice('نوشته بازیابی شد');
  };

  const handlePermanentDeleteDoc = async (id: string) => {
    await deleteDocumentPermanently(id);
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    showNotice('نوشته به‌طور کامل حذف شد');
  };

  // Explicit Permission-gated file saves
  const runWithStoragePermission = (action: () => Promise<void>) => {
    if (permissions.storage.state === 'granted') {
      action();
    } else {
      setPendingSaveAction(() => action);
      setPendingPermission('storage');
    }
  };

  const handleSaveCurrentNoteToFile = () => {
    if (!activeDoc) return;
    runWithStoragePermission(async () => {
      await upsertDocument(activeDoc);
      const blob = new Blob([activeDoc.content], { type: 'text/plain;charset=utf-8' });
      const safeName = `${activeDoc.title.replace(/[^\w\u0600-\u06FF-]+/g, '_') || 'typewriter_note'}.txt`;
      const saved = await saveBlobWithUserChoice(
        blob,
        safeName,
        'text/plain',
        'فایل متنی',
        '.txt'
      );
      if (saved) showNotice('نوشته در مسیر انتخابی ذخیره شد');
    });
  };

  const handleExportTxt = (doc: TypewriterDocument) => {
    runWithStoragePermission(async () => {
      const blob = new Blob([doc.content], { type: 'text/plain;charset=utf-8' });
      const safeName = `${doc.title.replace(/[^\w\u0600-\u06FF-]+/g, '_') || 'note'}.txt`;
      const saved = await saveBlobWithUserChoice(blob, safeName, 'text/plain', 'فایل متنی', '.txt');
      if (saved) showNotice('فایل متنی ذخیره شد');
    });
  };

  const handleExportBackup = () => {
    runWithStoragePermission(async () => {
      const payload = JSON.stringify({ version: 1, exportedAt: Date.now(), documents }, null, 2);
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
      const saved = await saveBlobWithUserChoice(
        blob,
        `typewriter-backup-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json',
        'فایل پشتیبان محلی',
        '.json'
      );
      if (saved) showNotice('پشتیبان‌گیری محلی با موفقیت انجام شد');
    });
  };

  const handleImportBackup = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as { documents?: TypewriterDocument[] };
      if (!Array.isArray(parsed.documents)) {
        showNotice('فرمت فایل پشتیبان معتبر نیست');
        return;
      }
      for (const d of parsed.documents) {
        if (d && typeof d.id === 'string' && typeof d.content === 'string') {
          await upsertDocument(d);
        }
      }
      const refreshed = await getAllDocuments();
      setDocuments(refreshed);
      showNotice(`${parsed.documents.length} نوشته از فایل محلی بازیابی شد`);
    } catch {
      showNotice('خطا در خواندن فایل پشتیبان');
    }
  };

  const handleSaveVideoResult = async (result: RenderedMediaResult) => {
    const saveFn = async () => {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      const saved = await saveBlobWithUserChoice(
        result.blob,
        `typewriter-${stamp}.${result.extension}`,
        result.mimeType,
        result.extension === 'gif' ? 'انیمیشن GIF' : 'فایل ویدیویی',
        `.${result.extension}`
      );
      if (saved) {
        showNotice('فایل خروجی در مسیر انتخاب‌شده ذخیره شد');
      }
    };
    if (permissions.storage.state === 'granted') {
      await saveFn();
    } else {
      setPendingSaveAction(() => saveFn);
      setPendingPermission('storage');
    }
  };

  // Permission dialog confirmation handlers
  const handleConfirmPermission = async () => {
    if (!pendingPermission) return;
    const key = pendingPermission;
    setPendingPermission(null);

    if (key === 'storage') {
      confirmStoragePermission(true);
      setPermissions(loadPermissions());
      if (pendingSaveAction) {
        const fn = pendingSaveAction;
        setPendingSaveAction(null);
        await fn();
      }
    } else if (key === 'vibration') {
      const state = requestVibrationPermission(true);
      setPermissions(loadPermissions());
      if (state === 'granted') {
        updateSettings({ hapticsEnabled: true });
        showNotice('لرزش لمسی کلیدها فعال شد');
      }
    } else if (key === 'microphone') {
      const state = await requestMicrophonePermission();
      setPermissions(loadPermissions());
      if (state === 'granted') {
        showNotice('دسترسی میکروفون برای ضبط صدای کلید تأیید شد');
      } else {
        showNotice('دسترسی میکروفون تأیید نشد؛ صدای پیش‌فرض فعال است');
      }
    }
  };

  const handleDeclinePermission = () => {
    if (!pendingPermission) return;
    const key = pendingPermission;
    setPendingPermission(null);
    setPendingSaveAction(null);

    if (key === 'storage') confirmStoragePermission(false);
    if (key === 'vibration') {
      requestVibrationPermission(false);
      updateSettings({ hapticsEnabled: false });
    }
    if (key === 'microphone') updatePermissionState('microphone', 'denied');
    setPermissions(loadPermissions());
  };

  const handleRevokePermission = (key: PermissionKey) => {
    updatePermissionState(key, 'denied');
    setPermissions(loadPermissions());
    if (key === 'vibration') updateSettings({ hapticsEnabled: false });
    showNotice('مجوز در تنظیمات برنامه غیرفعال شد');
  };

  const anyModalOpen = paperDrawerOpen || docsDrawerOpen || settingsOpen || videoStudioOpen || !!pendingPermission;

  return (
    <div
      style={{ height: appHeight }}
      className="w-full flex flex-col bg-[#11100f] text-[#efe9dd] overflow-hidden"
      dir="rtl"
    >
      {/* Minimal Industrial Top Control Strip (leaves max canvas for paper & typebars) */}
      <header className="shrink-0 z-20 flex items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-[#27221d] bg-[#141210]/92 backdrop-blur-md">
        {/* Right: Active Document & Archive Access */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setDocsDrawerOpen(true)}
            className="min-h-[40px] flex items-center gap-2 rounded-lg border border-[#2f2922] bg-[#1c1916] px-2.5 sm:px-3 text-xs font-medium text-[#e7dfd1] hover:border-[#4b4237] transition-colors cursor-pointer min-w-0"
            title="نوشته‌های ذخیره‌شده"
          >
            <FolderOpen className="w-4 h-4 text-[#d49b4b] shrink-0" />
            <span className="truncate max-w-[110px] sm:max-w-[180px]">
              {activeDoc?.title ?? 'برگه جدید'}
            </span>
          </button>
        </div>

        {/* Center/Left: Essential Minimal Mechanical Tools */}
        <nav className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setPaperDrawerOpen(true)}
            className="min-h-[40px] flex items-center gap-1.5 rounded-lg border border-[#2f2922] bg-[#1c1916] px-2.5 sm:px-3 text-xs font-medium text-[#dcd3c5] hover:border-[#4b4237] transition-colors cursor-pointer whitespace-nowrap"
            title="انتخاب کاغذ و فونت"
          >
            <FileText className="w-4 h-4 text-[#b8ae9e]" />
            <span className="hidden sm:inline">کاغذ و فونت</span>
          </button>

          <button
            type="button"
            onClick={handleToggleRecording}
            className={`min-h-[40px] flex items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              isRecording
                ? 'border-red-500/70 bg-red-950/60 text-red-200 hover:bg-red-900/60'
                : 'border-[#4a3c29] bg-[#241e16] text-[#d49b4b] hover:bg-[#2d251b]'
            }`}
            title={isRecording ? 'پایان ضبط و ساخت ویدیو' : 'ضبط ویدیو از تایپ'}
          >
            {isRecording ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span className="tabular-nums">توقف ({recordedEvents.length})</span>
              </>
            ) : (
              <>
                <Video className="w-4 h-4" />
                <span>ضبط ویدیو</span>
              </>
            )}
          </button>

          {!isRecording && (
            <button
              type="button"
              onClick={() => setVideoStudioOpen(true)}
              className="hidden md:flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2f2922] bg-[#1c1916] px-3 text-xs font-medium text-[#dcd3c5] hover:border-[#4b4237] transition-colors cursor-pointer whitespace-nowrap"
              title="تولید ویدیو یا GIF از متن فعلی"
            >
              <span>استودیو GIF</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSaveCurrentNoteToFile}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center gap-1.5 rounded-lg border border-[#2f2922] bg-[#1c1916] px-2.5 text-xs font-medium text-[#dcd3c5] hover:border-[#4b4237] transition-colors cursor-pointer whitespace-nowrap"
            title="ذخیره نوشته در فایل"
          >
            <Save className="w-4 h-4 text-[#b8ae9e]" />
            <span className="hidden lg:inline">ذخیره</span>
          </button>

          <button
            type="button"
            onClick={() =>
              updateSettings({
                nightMode: !settings.nightMode,
                lightingPreset: !settings.nightMode ? 'night-study' : 'warm-lamp',
              })
            }
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              settings.nightMode
                ? 'border-[#d49b4b] bg-[#2a2217] text-[#d49b4b]'
                : 'border-[#2f2922] bg-[#1c1916] text-[#b8ae9e] hover:border-[#4b4237]'
            }`}
            title="چراغ مطالعه شبانه"
            aria-label="حالت شبانه"
          >
            <LampDesk className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#2f2922] bg-[#1c1916] text-[#b8ae9e] hover:text-white hover:border-[#4b4237] transition-colors cursor-pointer"
            title="تنظیمات"
            aria-label="تنظیمات"
          >
            <Settings className="w-4 h-4" />
          </button>
        </nav>
      </header>

      {/* Main Photorealistic Mechanical Typewriter Viewport */}
      <main className="relative flex-1 min-h-0">
        <TypewriterViewport
          text={activeDoc?.content ?? ''}
          settings={settings}
          isRecording={isRecording}
          recordingStartMs={recordingStartMs}
          isModalOpen={anyModalOpen}
          onTextChange={handleTextChange}
          onToggleLanguage={() =>
            updateSettings({ language: settings.language === 'fa' ? 'en' : 'fa' })
          }
        />

        {/* Quiet Transient Notice */}
        {notice && (
          <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-lg border border-[#4a3e2e] bg-[#1a1714]/95 px-4 py-2 text-xs font-medium text-[#efe9dd] shadow-xl">
            {notice}
          </div>
        )}
      </main>

      {/* Drawers & Modals */}
      <PaperFontQuickDrawer
        open={paperDrawerOpen}
        settings={settings}
        onUpdate={updateSettings}
        onClose={() => setPaperDrawerOpen(false)}
      />

      <DocumentsDrawer
        open={docsDrawerOpen}
        documents={documents}
        activeDocId={activeDocId}
        onSelectDoc={handleSelectDoc}
        onCreateDoc={handleCreateDoc}
        onRenameDoc={handleRenameDoc}
        onSoftDeleteDoc={handleSoftDeleteDoc}
        onRestoreDoc={handleRestoreDoc}
        onPermanentDeleteDoc={handlePermanentDeleteDoc}
        onExportBackup={handleExportBackup}
        onExportTxt={handleExportTxt}
        onImportBackup={handleImportBackup}
        onClose={() => setDocsDrawerOpen(false)}
      />

      <VideoStudioModal
        open={videoStudioOpen}
        initialText={recordingInitialText}
        currentText={activeDoc?.content ?? ''}
        recordedEvents={recordedEvents}
        settings={settings}
        onSaveResult={handleSaveVideoResult}
        onClose={() => setVideoStudioOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        permissions={permissions}
        hasCustomKeySound={hasCustomSound}
        onUpdateSettings={updateSettings}
        onRequestPermission={(key) => setPendingPermission(key)}
        onRevokePermission={handleRevokePermission}
        onCustomSoundChanged={setHasCustomSound}
        onClose={() => setSettingsOpen(false)}
      />

      <PermissionPromptDialog
        permission={pendingPermission ? permissions[pendingPermission] : null}
        onConfirm={handleConfirmPermission}
        onDecline={handleDeclinePermission}
      />
    </div>
  );
}
