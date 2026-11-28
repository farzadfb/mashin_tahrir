import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  LampDesk,
  Mic,
  Shield,
  Sliders,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  clearCustomKeySound,
  saveCustomKeySound,
} from '../services/storage';
import { soundEngine } from '../engine/soundEngine';
import type {
  LightingPreset,
  MetalFinish,
  PermissionKey,
  PermissionRecord,
  TypewriterSettings,
} from '../types/typewriter';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  settings: TypewriterSettings;
  permissions: Record<PermissionKey, PermissionRecord>;
  hasCustomKeySound: boolean;
  onUpdateSettings: (patch: Partial<TypewriterSettings>) => void;
  onRequestPermission: (key: PermissionKey) => void;
  onRevokePermission: (key: PermissionKey) => void;
  onCustomSoundChanged: (hasSound: boolean) => void;
  onClose: () => void;
}

type SettingsTab = 'mechanics' | 'privacy' | 'security';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  permissions,
  hasCustomKeySound,
  onUpdateSettings,
  onRequestPermission,
  onRevokePermission,
  onCustomSoundChanged,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>('mechanics');
  const [recordingMic, setRecordingMic] = useState(false);
  const [micMessage, setMicMessage] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  if (!open) return null;

  const startCustomKeyRecord = async () => {
    if (permissions.microphone.state !== 'granted') {
      onRequestPermission('microphone');
      return;
    }
    setMicMessage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const buf = await blob.arrayBuffer();
        await saveCustomKeySound(buf);
        await soundEngine.setCustomKeyAudio(buf);
        onCustomSoundChanged(true);
        setRecordingMic(false);
        setMicMessage('صدای اختصاصی کلید با موفقیت در حافظه محلی ذخیره شد.');
      };

      setRecordingMic(true);
      recorder.start();
      setTimeout(() => {
        if (recorder.state === 'recording') {
          recorder.stop();
        }
      }, 650);
    } catch {
      setRecordingMic(false);
      setMicMessage('امکان دسترسی به میکروفون وجود ندارد.');
    }
  };

  const removeCustomKeySound = async () => {
    await clearCustomKeySound();
    await soundEngine.setCustomKeyAudio(null);
    onCustomSoundChanged(false);
    setMicMessage('صدای مکانیکی پیش‌فرض دستگاه بازنشانی شد.');
  };

  const permStatusLabel = (state: PermissionRecord['state']) => {
    switch (state) {
      case 'granted':
        return 'تأیید شده توسط کاربر';
      case 'denied':
        return 'رد شده (غیرفعال)';
      case 'unsupported':
        return 'پشتیبانی نشده در این دستگاه';
      case 'not-requested':
      default:
        return 'درخواست نشده';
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
        className="w-full max-w-2xl rounded-t-2xl md:rounded-xl border border-[#3a332b] bg-[#181614] text-[#efe9dd] shadow-2xl max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2e2822]">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-[#d49b4b]" />
            <h2 className="text-base font-semibold">تنظیمات دستگاه و امنیت</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#a39989] hover:text-white cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[#2a2520] flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('mechanics')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tab === 'mechanics'
                ? 'bg-[#d49b4b] text-[#141312]'
                : 'bg-[#221f1b] text-[#c7bfb2] hover:bg-[#2b2722]'
            }`}
          >
            مکانیزم، نور و صدا
          </button>
          <button
            type="button"
            onClick={() => setTab('privacy')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tab === 'privacy'
                ? 'bg-[#d49b4b] text-[#141312]'
                : 'bg-[#221f1b] text-[#c7bfb2] hover:bg-[#2b2722]'
            }`}
          >
            مجوزها و حریم خصوصی
          </button>
          <button
            type="button"
            onClick={() => setTab('security')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tab === 'security'
                ? 'bg-[#d49b4b] text-[#141312]'
                : 'bg-[#221f1b] text-[#c7bfb2] hover:bg-[#2b2722]'
            }`}
          >
            بازبینی امنیتی و آفلاین
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {tab === 'mechanics' && (
            <>
              {/* Metal Finish */}
              <section className="space-y-2.5">
                <span className="block text-sm font-medium text-[#d8cfc0]">ظاهر فلزات و بازوهای مکانیکی</span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'steel-aged', label: 'فولاد کهنه و کارکرده' },
                      { id: 'gunmetal-iron', label: 'آهن دودی صنعتی' },
                      { id: 'brass-steel', label: 'فولاد و برنج کلاسیک' },
                    ] as Array<{ id: MetalFinish; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onUpdateSettings({ metalFinish: m.id })}
                      className={`min-h-[44px] rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        settings.metalFinish === m.id
                          ? 'border-[#d49b4b] bg-[#2a231b] text-[#d49b4b]'
                          : 'border-[#312b24] bg-[#201d19] text-[#cec5b7]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* Lighting & Night Study Lamp */}
              <section className="space-y-3 pt-2 border-t border-[#2c2620]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#d8cfc0]">
                    <LampDesk className="w-4 h-4 text-[#d49b4b]" />
                    <span>نورپردازی و چراغ مطالعه شبانه</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        nightMode: !settings.nightMode,
                        lightingPreset: !settings.nightMode ? 'night-study' : 'warm-lamp',
                      })
                    }
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      settings.nightMode
                        ? 'bg-[#d49b4b] text-[#141312]'
                        : 'bg-[#26221d] text-[#c7bfb2]'
                    }`}
                  >
                    {settings.nightMode ? 'حالت شبانه: روشن' : 'حالت روز / استودیو'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'studio', label: 'نور ملایم روز' },
                      { id: 'warm-lamp', label: 'لامپ گرم قدیمی' },
                      { id: 'night-study', label: 'چراغ مطالعه شب' },
                    ] as Array<{ id: LightingPreset; label: string }>
                  ).map((lp) => (
                    <button
                      key={lp.id}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          lightingPreset: lp.id,
                          nightMode: lp.id === 'night-study',
                        })
                      }
                      className={`min-h-[40px] rounded-lg border px-2 text-xs font-medium cursor-pointer ${
                        settings.lightingPreset === lp.id
                          ? 'border-[#d49b4b] bg-[#2a231b] text-[#d49b4b]'
                          : 'border-[#312b24] bg-[#201d19] text-[#cec5b7]'
                      }`}
                    >
                      {lp.label}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[#c9c0b2]">شدت نور روی کاغذ و فلز</span>
                    <span className="tabular-nums text-[#d49b4b]">
                      {Math.round(settings.lightIntensity * 100)}٪
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.35}
                    max={1.25}
                    step={0.05}
                    value={settings.lightIntensity}
                    onChange={(e) =>
                      onUpdateSettings({ lightIntensity: Number(e.target.value) })
                    }
                    className="w-full accent-[#d49b4b] cursor-pointer"
                  />
                </div>
              </section>

              {/* Sound & Irregular Ink & Haptics */}
              <section className="space-y-4 pt-2 border-t border-[#2c2620]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#d8cfc0]">
                    <Volume2 className="w-4 h-4 text-[#d49b4b]" />
                    <span>صدای مکانیکی تایپ و زنگ خط</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                      settings.soundEnabled
                        ? 'bg-[#d49b4b] text-[#141312]'
                        : 'bg-[#26221d] text-[#c7bfb2]'
                    }`}
                  >
                    {settings.soundEnabled ? 'فعال' : 'بی‌صدا'}
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[#c9c0b2]">بلندی صدای مکانیکی</span>
                    <span className="tabular-nums text-[#d49b4b]">
                      {Math.round(settings.soundVolume * 100)}٪
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.soundVolume}
                    onChange={(e) =>
                      onUpdateSettings({ soundVolume: Number(e.target.value) })
                    }
                    className="w-full accent-[#d49b4b] cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ irregularInk: !settings.irregularInk })}
                    className={`min-h-[44px] rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                      settings.irregularInk
                        ? 'border-[#d49b4b] bg-[#2a231b] text-[#efe9dd]'
                        : 'border-[#312b24] bg-[#201d19] text-[#9e9485]'
                    }`}
                  >
                    {settings.irregularInk
                      ? 'شبیه‌سازی چاپ کمی نامنظم: فعال'
                      : 'چاپ یکنواخت بدون لرزش جوهر'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!settings.hapticsEnabled && permissions.vibration.state !== 'granted') {
                        onRequestPermission('vibration');
                      } else {
                        onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled });
                      }
                    }}
                    className={`min-h-[44px] rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                      settings.hapticsEnabled
                        ? 'border-[#d49b4b] bg-[#2a231b] text-[#efe9dd]'
                        : 'border-[#312b24] bg-[#201d19] text-[#9e9485]'
                    }`}
                  >
                    {settings.hapticsEnabled ? 'لرزش لمسی کلید: فعال' : 'لرزش لمسی: غیرفعال'}
                  </button>
                </div>

                {/* Custom Sound Recorder */}
                <div className="rounded-lg border border-[#2f2922] bg-[#13110f] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-medium text-[#dfd7c9]">
                      صدای اختصاصی کلید (اختیاری)
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={recordingMic}
                        onClick={startCustomKeyRecord}
                        className="min-h-[36px] flex items-center gap-1.5 rounded-lg bg-[#28231d] border border-[#3d352b] px-3 text-xs text-[#d49b4b] hover:bg-[#322b23] cursor-pointer"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        <span>{recordingMic ? 'در حال ضبط...' : 'ضبط صدای کلید'}</span>
                      </button>
                      {hasCustomKeySound && (
                        <button
                          type="button"
                          onClick={removeCustomKeySound}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-[#2a1f1f] text-red-300 hover:bg-[#372626] cursor-pointer"
                          title="حذف صدای اختصاصی"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {micMessage && <p className="text-[11px] text-[#b8ae9e]">{micMessage}</p>}
                </div>
              </section>
            </>
          )}

          {tab === 'privacy' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#2f2922] bg-[#13110f] p-4 text-xs text-[#c7bfb2] leading-relaxed">
                این اپلیکیشن هیچ مجوزی را بدون اطلاع و اقدام آگاهانه شما فعال نمی‌کند و در صورت رد هر مجوز، تایپ، صدا و بایگانی بدون اختلال به کار خود ادامه می‌دهند.
              </div>

              {(Object.keys(permissions) as PermissionKey[]).map((key) => {
                const rec = permissions[key];
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-[#2f2922] bg-[#1d1a17] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#efe9dd]">{rec.title}</span>
                      <span className="text-xs text-[#d49b4b]">{permStatusLabel(rec.state)}</span>
                    </div>
                    <p className="text-xs text-[#a59b8c] leading-relaxed">{rec.description}</p>
                    <div className="flex items-center gap-2 pt-1">
                      {rec.state !== 'unsupported' && rec.state !== 'granted' && (
                        <button
                          type="button"
                          onClick={() => onRequestPermission(key)}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#d49b4b] text-[#141312] text-xs font-semibold cursor-pointer"
                        >
                          بررسی و فعال‌سازی
                        </button>
                      )}
                      {rec.state === 'granted' && (
                        <button
                          type="button"
                          onClick={() => onRevokePermission(key)}
                          className="min-h-[38px] px-3.5 rounded-lg border border-[#3a332b] bg-[#25211c] text-xs text-[#ded5c7] cursor-pointer"
                        >
                          لغو مجوز در برنامه
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              <div className="pt-2 border-t border-[#2c2620]">
                <h3 className="text-sm font-semibold mb-2.5">نصب آفلاین روی دستگاه</h3>
                <PWAInstallButton />
              </div>
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-4 text-xs text-[#c9c0b2] leading-relaxed">
              <div className="rounded-xl border border-[#383128] bg-[#141210] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#efe9dd]">
                  <Shield className="w-4 h-4 text-[#d49b4b]" />
                  <span>وضعیت اجرای مستقل و بدون اینترنت</span>
                </div>
                <p>
                  تمامی فونت‌ها، بافت‌های کاغذ، موتور رندر بازوهای مکانیکی، سنتز صدای Web Audio، پایگاه داده IndexedDB و رمزگذار GIF/ویدیو به‌صورت ۱۰۰٪ محلی داخل بسته برنامه قرار دارند و هیچ درخواست شبکه‌ای ارسال نمی‌شود.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-lg border border-[#2c2721] bg-[#1b1815] p-3.5">
                  <div className="flex items-center gap-2 font-semibold text-[#efe9dd] mb-1">
                    <CheckCircle2 className="w-4 h-4 text-[#d49b4b]" />
                    <span>مرحله اول: بازبینی معماری و ارتباطات</span>
                  </div>
                  <p>
                    سیاست امنیتی CSP با محدودیت <span className="font-mono text-[#d49b4b]">connect-src 'self' blob: data:</span> اعمال شده و تمامی وابستگی‌های CDN خارجی (فونت‌ها، تصاویر و سرویس‌های ابری) حذف شده‌اند.
                  </p>
                </div>

                <div className="rounded-lg border border-[#2c2721] bg-[#1b1815] p-3.5">
                  <div className="flex items-center gap-2 font-semibold text-[#efe9dd] mb-1">
                    <CheckCircle2 className="w-4 h-4 text-[#d49b4b]" />
                    <span>مرحله دوم: بازبینی کد، فایل‌ها و پردازش ویدیو</span>
                  </div>
                  <p>
                    ورودی‌های کاربر بدون تزریق HTML خام روی بوم Canvas رندر می‌شوند، فایل‌ها فقط با انتخاب آگاهانه کاربر ذخیره می‌گردند و رندر ویدیو و GIF کاملاً درون حافظه دستگاه انجام می‌شود.
                  </p>
                </div>

                <div className="rounded-lg border border-[#2c2721] bg-[#1b1815] p-3.5">
                  <div className="flex items-center gap-2 font-semibold text-[#efe9dd] mb-1">
                    <CheckCircle2 className="w-4 h-4 text-[#d49b4b]" />
                    <span>مرحله سوم: آزمون آفلاین و مجوزهای نهایی</span>
                  </div>
                  <p>
                    Service Worker آفلاین (PWA) تمام منابع استاتیک را پیش‌بارگذاری می‌کند تا برنامه حتی در حالت قطع کامل اینترنت و بدون هیچ ابزار ردیابی یا Telemetry به‌طور کامل اجرا شود.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
