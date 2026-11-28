import React, { useMemo, useRef, useState } from 'react';
import {
  ArchiveRestore,
  Download,
  FilePlus2,
  FolderOpen,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatPersianDate } from '../services/storage';
import type { DocumentCategory, TypewriterDocument } from '../types/typewriter';

interface DocumentsDrawerProps {
  open: boolean;
  documents: TypewriterDocument[];
  activeDocId: string;
  onSelectDoc: (id: string) => void;
  onCreateDoc: () => void;
  onRenameDoc: (id: string, title: string, category: DocumentCategory) => void;
  onSoftDeleteDoc: (id: string) => void;
  onRestoreDoc: (id: string) => void;
  onPermanentDeleteDoc: (id: string) => void;
  onExportBackup: () => void;
  onExportTxt: (doc: TypewriterDocument) => void;
  onImportBackup: (file: File) => void;
  onClose: () => void;
}

const CATEGORIES: Array<DocumentCategory | 'همه'> = [
  'همه',
  'عمومی',
  'یادداشت روزانه',
  'نامه',
  'شعر و ادبیات',
  'داستان',
];

export const DocumentsDrawer: React.FC<DocumentsDrawerProps> = ({
  open,
  documents,
  activeDocId,
  onSelectDoc,
  onCreateDoc,
  onRenameDoc,
  onSoftDeleteDoc,
  onRestoreDoc,
  onPermanentDeleteDoc,
  onExportBackup,
  onExportTxt,
  onImportBackup,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<DocumentCategory | 'همه'>('همه');
  const [viewTrash, setViewTrash] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<DocumentCategory>('عمومی');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      const inTrash = d.deletedAt !== null;
      if (viewTrash !== inTrash) return false;
      if (!viewTrash && selectedCategory !== 'همه' && d.category !== selectedCategory) return false;
      if (q && !d.title.toLowerCase().includes(q) && !d.content.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [documents, search, selectedCategory, viewTrash]);

  const trashCount = useMemo(
    () => documents.filter((d) => d.deletedAt !== null).length,
    [documents]
  );

  if (!open) return null;

  const startEdit = (doc: TypewriterDocument) => {
    setEditingId(doc.id);
    setEditTitle(doc.title);
    setEditCategory(doc.category);
  };

  const commitEdit = () => {
    if (editingId) {
      onRenameDoc(editingId, editTitle.trim() || 'نوشته بدون عنوان', editCategory);
      setEditingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm p-0 md:p-4"
      dir="rtl"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-t-2xl md:rounded-xl border border-[#3a332b] bg-[#181614] text-[#efe9dd] shadow-2xl max-h-[88vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2e2822]">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-[#d49b4b]" />
            <h2 className="text-base font-semibold">بایگانی نوشته‌ها</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onCreateDoc();
                onClose();
              }}
              className="min-h-[40px] flex items-center gap-1.5 rounded-lg bg-[#d49b4b] px-3.5 py-2 text-xs font-semibold text-[#141312] hover:bg-[#e2aa5d] transition-colors cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>نوشته جدید</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#a39989] hover:text-white cursor-pointer"
              aria-label="بستن"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search & Trash / Category Filters */}
        <div className="px-5 py-3 space-y-3 border-b border-[#2a2520]">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8f8576] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جست‌وجو در عنوان یا متن..."
                className="w-full min-h-[42px] rounded-lg border border-[#322c25] bg-[#12100e] pr-9 pl-3 text-sm text-[#efe9dd] placeholder:text-[#787064]"
              />
            </div>
            <button
              type="button"
              onClick={() => setViewTrash(!viewTrash)}
              className={`min-h-[42px] flex items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewTrash
                  ? 'border-[#d49b4b] bg-[#2b241c] text-[#d49b4b]'
                  : 'border-[#322c25] bg-[#201d19] text-[#c7bfb2] hover:border-[#4b4338]'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              <span>سطل زباله ({trashCount})</span>
            </button>
          </div>

          {!viewTrash && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[34px] px-3 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#d49b4b] text-[#141312]'
                      : 'bg-[#23201c] text-[#bfb6a8] hover:bg-[#2d2924]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Document List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {filteredDocs.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#8f8576]">
              {viewTrash
                ? 'سطل زباله خالی است.'
                : 'نوشته‌ای با این مشخصات یافت نشد.'}
            </div>
          ) : (
            filteredDocs.map((doc) => {
              const isActive = doc.id === activeDocId && !viewTrash;
              const isEditing = editingId === doc.id;

              return (
                <div
                  key={doc.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isActive
                      ? 'border-[#d49b4b] bg-[#252019]'
                      : 'border-[#2f2922] bg-[#1e1b18] hover:border-[#443c32]'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full min-h-[40px] rounded-lg border border-[#3e372e] bg-[#13110f] px-3 text-sm text-[#efe9dd]"
                        autoFocus
                      />
                      <div className="flex items-center gap-2">
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as DocumentCategory)}
                          className="min-h-[38px] rounded-lg border border-[#3e372e] bg-[#13110f] px-3 text-xs text-[#efe9dd]"
                        >
                          {CATEGORIES.filter((c) => c !== 'همه').map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={commitEdit}
                          className="min-h-[38px] px-4 rounded-lg bg-[#d49b4b] text-[#141312] text-xs font-semibold cursor-pointer"
                        >
                          ذخیره
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#292520] text-[#c7bfb2] text-xs cursor-pointer"
                        >
                          انصراف
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (!viewTrash) {
                            onSelectDoc(doc.id);
                            onClose();
                          }
                        }}
                        className="flex-1 text-right min-w-0 cursor-pointer"
                      >
                        <div className="text-sm font-semibold text-[#f1ebe0] truncate">
                          {doc.title}
                        </div>
                        <p className="text-xs text-[#a59b8c] line-clamp-1 mt-1">
                          {doc.content.trim() || 'برگه خالی'}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8a8072] mt-2">
                          <span>{doc.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">ایجاد: {formatPersianDate(doc.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">ویرایش: {formatPersianDate(doc.updatedAt)}</span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {!viewTrash ? (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(doc)}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#a59b8c] hover:text-white hover:bg-[#2c2721] cursor-pointer"
                              title="تغییر نام و دسته‌بندی"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onExportTxt(doc)}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#a59b8c] hover:text-white hover:bg-[#2c2721] cursor-pointer"
                              title="خروجی فایل متنی (TXT)"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onSoftDeleteDoc(doc.id)}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#a59b8c] hover:text-red-400 hover:bg-[#2c2721] cursor-pointer"
                              title="انتقال به سطل زباله"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onRestoreDoc(doc.id)}
                              className="min-h-[38px] px-2.5 flex items-center gap-1 rounded-lg bg-[#26221c] text-xs text-[#d49b4b] hover:bg-[#312b23] cursor-pointer"
                              title="بازیابی نوشته"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>بازیابی</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onPermanentDeleteDoc(doc.id)}
                              className="min-h-[38px] px-2.5 rounded-lg bg-[#2a1d1d] text-xs text-red-300 hover:bg-[#382424] cursor-pointer"
                              title="حذف همیشگی"
                            >
                              حذف کامل
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Local Backup Footer */}
        <div className="px-5 py-3.5 border-t border-[#2e2822] bg-[#151310] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#8f8576]">
            ذخیره‌سازی کاملاً محلی روی دستگاه شما
          </span>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] flex items-center gap-1.5 rounded-lg border border-[#363029] bg-[#211e1a] px-3 text-xs font-medium text-[#ded6c8] hover:bg-[#2a2621] cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>بازیابی پشتیبان</span>
            </button>
            <button
              type="button"
              onClick={onExportBackup}
              className="min-h-[40px] flex items-center gap-1.5 rounded-lg border border-[#363029] bg-[#211e1a] px-3 text-xs font-medium text-[#d49b4b] hover:bg-[#2a2621] cursor-pointer whitespace-nowrap"
            >
              <ArchiveRestore className="w-3.5 h-3.5" />
              <span>پشتیبان‌گیری محلی</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
