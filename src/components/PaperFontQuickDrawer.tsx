import React from 'react';
import { X } from 'lucide-react';
import type {
  InkColorId,
  PaperTheme,
  TypewriterFontId,
  TypewriterSettings,
} from '../types/typewriter';

interface PaperFontQuickDrawerProps {
  open: boolean;
  settings: TypewriterSettings;
  onUpdate: (patch: Partial<TypewriterSettings>) => void;
  onClose: () => void;
}

const PAPER_OPTIONS: Array<{ id: PaperTheme; label: string; swatch: string }> = [
  { id: 'cream-cotton', label: 'نخی کرم کلاسیک', swatch: '#f1eadb' },
  { id: 'aged-parchment', label: 'کاغذ کهنه آرشیوی', swatch: '#e8dcc3' },
  { id: 'smooth-ivory', label: 'سفید استخوانی', swatch: '#f5f1e6' },
  { id: 'archive-gray', label: 'خاکستری تحریر', swatch: '#e6e4de' },
];

const FONT_OPTIONS: Array<{ id: TypewriterFontId; label: string; sample: string }> = [
  { id: 'persian-mono', label: 'تحریر فارسی', sample: 'سرزمین واژه‌ها' },
  { id: 'courier-prime', label: 'Courier Prime', sample: 'Typewriter 1954' },
  { id: 'special-elite', label: 'Special Elite', sample: 'Ink & Steel' },
  { id: 'cutive-mono', label: 'Cutive Mono', sample: 'Classic Mono' },
];

const INK_OPTIONS: Array<{ id: InkColorId; label: string; color: string }> = [
  { id: 'charcoal', label: 'مشکی ذغالی', color: '#1c1a18' },
  { id: 'navy', label: 'سرمه‌ای قدیمی', color: '#1a2742' },
  { id: 'crimson', label: 'قرمز نوار دورنگ', color: '#7c1f24' },
  { id: 'sepia', label: 'قهوه‌ای سپیا', color: '#3e2d20' },
];

export const PaperFontQuickDrawer: React.FC<PaperFontQuickDrawerProps> = ({
  open,
  settings,
  onUpdate,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm p-0 md:p-4"
      dir="rtl"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-2xl md:rounded-xl border border-[#3a332b] bg-[#191714] text-[#efe9dd] shadow-2xl max-h-[85vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2e2822]">
          <h2 className="text-base font-semibold">انتخاب کاغذ، فونت و جوهر</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#a39989] hover:text-white cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto">
          {/* Paper Theme */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#d8cfc0]">جنس و رنگ کاغذ</span>
              <button
                type="button"
                onClick={() => onUpdate({ paperTextured: !settings.paperTextured })}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  settings.paperTextured
                    ? 'bg-[#d49b4b] text-[#141312]'
                    : 'bg-[#26221e] text-[#c4bcae]'
                }`}
              >
                {settings.paperTextured ? 'بافت الیاف: فعال' : 'کاغذ ساده'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {PAPER_OPTIONS.map((p) => {
                const active = settings.paperTheme === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onUpdate({ paperTheme: p.id })}
                    className={`min-h-[48px] flex items-center gap-3 rounded-lg border px-3 py-2.5 text-right transition-colors cursor-pointer ${
                      active
                        ? 'border-[#d49b4b] bg-[#2a241d]'
                        : 'border-[#312b24] bg-[#201d19] hover:border-[#4b4338]'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded border border-black/25 shrink-0"
                      style={{ backgroundColor: p.swatch }}
                    />
                    <span className="text-xs font-medium truncate">{p.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Font Family */}
          <section className="space-y-3">
            <span className="block text-sm font-medium text-[#d8cfc0]">فونت ماشین تحریر</span>
            <div className="grid grid-cols-2 gap-2.5">
              {FONT_OPTIONS.map((f) => {
                const active = settings.fontId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onUpdate({ fontId: f.id })}
                    className={`min-h-[52px] flex flex-col items-start justify-center rounded-lg border px-3.5 py-2 text-right transition-colors cursor-pointer ${
                      active
                        ? 'border-[#d49b4b] bg-[#2a241d]'
                        : 'border-[#312b24] bg-[#201d19] hover:border-[#4b4338]'
                    }`}
                  >
                    <span className="text-xs font-semibold text-[#efe9dd]">{f.label}</span>
                    <span className="text-[11px] text-[#9e9485] mt-0.5">{f.sample}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Ink Color */}
          <section className="space-y-3">
            <span className="block text-sm font-medium text-[#d8cfc0]">رنگ جوهر نوار</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {INK_OPTIONS.map((ink) => {
                const active = settings.inkColor === ink.id;
                return (
                  <button
                    key={ink.id}
                    type="button"
                    onClick={() => onUpdate({ inkColor: ink.id })}
                    className={`min-h-[44px] flex items-center gap-2 rounded-lg border px-3 py-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#d49b4b] bg-[#2a241d]'
                        : 'border-[#312b24] bg-[#201d19] hover:border-[#4b4338]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0"
                      style={{ backgroundColor: ink.color }}
                    />
                    <span className="text-xs truncate">{ink.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Sliders: Font size, line height, margin, ink opacity */}
          <section className="space-y-4 pt-2 border-t border-[#2c2620]">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#c9c0b2]">اندازه حروف</span>
                <span className="tabular-nums text-[#d49b4b]">{settings.fontSize} px</span>
              </div>
              <input
                type="range"
                min={16}
                max={32}
                step={1}
                value={settings.fontSize}
                onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
                className="w-full accent-[#d49b4b] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#c9c0b2]">فاصله خطوط</span>
                <span className="tabular-nums text-[#d49b4b]">{settings.lineHeight.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={1.35}
                max={2.4}
                step={0.05}
                value={settings.lineHeight}
                onChange={(e) => onUpdate({ lineHeight: Number(e.target.value) })}
                className="w-full accent-[#d49b4b] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#c9c0b2]">حاشیه کاغذ</span>
                <span className="tabular-nums text-[#d49b4b]">{settings.paperMargin} px</span>
              </div>
              <input
                type="range"
                min={24}
                max={84}
                step={4}
                value={settings.paperMargin}
                onChange={(e) => onUpdate({ paperMargin: Number(e.target.value) })}
                className="w-full accent-[#d49b4b] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#c9c0b2]">تیرگی جوهر</span>
                <span className="tabular-nums text-[#d49b4b]">{Math.round(settings.inkOpacity * 100)}٪</span>
              </div>
              <input
                type="range"
                min={0.45}
                max={1}
                step={0.03}
                value={settings.inkOpacity}
                onChange={(e) => onUpdate({ inkOpacity: Number(e.target.value) })}
                className="w-full accent-[#d49b4b] cursor-pointer"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
