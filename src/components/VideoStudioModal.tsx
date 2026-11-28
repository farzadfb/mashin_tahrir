import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Film,
  Pause,
  Play,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  buildReplayTimeline,
  pickSupportedVideoMime,
  RenderedMediaResult,
  renderTypingVideoOrGif,
} from '../engine/videoRecorder';
import type {
  AmbientSoundOption,
  PaperTheme,
  TypewriterFontId,
  TypewriterSettings,
  TypingEvent,
  VideoAspectRatio,
  VideoExportConfig,
  VideoFormat,
  VideoReplayMode,
  VideoResolution,
  VideoSpeedPreset,
} from '../types/typewriter';

interface VideoStudioModalProps {
  open: boolean;
  initialText: string;
  currentText: string;
  recordedEvents: TypingEvent[];
  settings: TypewriterSettings;
  onSaveResult: (result: RenderedMediaResult) => Promise<void>;
  onClose: () => void;
}

export const VideoStudioModal: React.FC<VideoStudioModalProps> = ({
  open,
  initialText,
  currentText,
  recordedEvents,
  settings,
  onSaveResult,
  onClose,
}) => {
  const [config, setConfig] = useState<VideoExportConfig>({
    mode: 'clean',
    speedPreset: 'normal',
    manualIntervalMs: 95,
    format: 'mp4',
    resolution: '720p',
    aspectRatio: '9:16',
    includeTypewriterAudio: true,
    ambientSound: 'none',
    paperTheme: settings.paperTheme,
    fontId: settings.fontId,
    maxDurationSec: 0,
  });

  const [step, setStep] = useState<'configure' | 'rendering' | 'preview'>('configure');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<RenderedMediaResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [saving, setSaving] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);

  // Sync paper/font defaults when modal opens
  useEffect(() => {
    if (open) {
      setConfig((prev) => ({
        ...prev,
        paperTheme: settings.paperTheme,
        fontId: settings.fontId,
      }));
      setStep('configure');
      setErrorMsg(null);
    }
  }, [open, settings.paperTheme, settings.fontId]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // If no live events recorded, synthesize a clean replay timeline from currentText
  const effectiveSource = useMemo(() => {
    if (recordedEvents.length > 0) {
      return { baseText: initialText, events: recordedEvents, isFromCurrentText: false };
    }
    const synthEvents: TypingEvent[] = [];
    let t = 0;
    for (const ch of currentText) {
      t += ch === '\n' ? 280 : ch === ' ' ? 110 : 85;
      if (ch === '\n') {
        synthEvents.push({ t, type: 'enter' });
      } else {
        synthEvents.push({ t, type: 'insert', char: ch });
      }
    }
    return { baseText: '', events: synthEvents, isFromCurrentText: true };
  }, [recordedEvents, initialText, currentText]);

  const estimatedDurationSec = useMemo(() => {
    const timeline = buildReplayTimeline(effectiveSource.events, config);
    if (timeline.length === 0) return 1.5;
    return Number(((timeline[timeline.length - 1].t + 950) / 1000).toFixed(1));
  }, [effectiveSource.events, config]);

  const supportedVideo = useMemo(() => pickSupportedVideoMime(), []);

  if (!open) return null;

  const startRender = async () => {
    if (effectiveSource.events.length === 0) {
      setErrorMsg('ابتدا متنی تایپ کنید یا ضبط تایپ را انجام دهید.');
      return;
    }
    setErrorMsg(null);
    setProgress(0);
    setStep('rendering');
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const rendered = await renderTypingVideoOrGif({
        initialText: effectiveSource.baseText,
        rawEvents: effectiveSource.events,
        baseSettings: settings,
        config,
        onProgress: (p) => setProgress(p),
        signal: controller.signal,
      });
      const url = URL.createObjectURL(rendered.blob);
      setResult(rendered);
      setPreviewUrl(url);
      setIsPlaying(true);
      setStep('preview');
    } catch (err) {
      setErrorMsg((err as Error).message || 'خطا در تولید خروجی');
      setStep('configure');
    }
  };

  const cancelRender = () => {
    abortRef.current?.abort();
    setStep('configure');
  };

  const handleTogglePlay = () => {
    const v = videoElRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setIsPlaying(true);
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const handleConfirmSave = async () => {
    if (!result) return;
    setSaving(true);
    try {
      await onSaveResult(result);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end md:items-center justify-center bg-black/80 backdrop-blur-sm p-0 md:p-4"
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
            <Film className="w-5 h-5 text-[#d49b4b]" />
            <h2 className="text-base font-semibold">استودیو تولید ویدیو و GIF (آفلاین)</h2>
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

        <div className="flex-1 overflow-y-auto p-5">
          {errorMsg && (
            <div className="mb-4 rounded-lg border border-red-800/60 bg-red-950/40 px-4 py-2.5 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          {step === 'configure' && (
            <div className="space-y-5">
              <div className="rounded-lg border border-[#2f2922] bg-[#13110f] px-4 py-3 text-xs text-[#b5ab9c] flex flex-wrap items-center justify-between gap-2">
                <span>
                  {effectiveSource.isFromCurrentText
                    ? `منبع: متن فعلی برگه (${effectiveSource.events.length} ضربه کلید)`
                    : `منبع: رویدادهای ضبط‌شده (${effectiveSource.events.length} رویداد)`}
                </span>
                <span className="tabular-nums text-[#d49b4b]">
                  زمان تخمینی: {estimatedDurationSec} ثانیه
                </span>
              </div>

              {/* Clean vs Realistic Mode */}
              <section className="space-y-2">
                <span className="block text-xs font-medium text-[#cfc6b7]">حالت بازسازی تایپ</span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        id: 'clean',
                        title: 'تایپ تمیز (Clean Typing)',
                        desc: 'حذف خودکار اشتباهات و Backspace — فقط متن نهایی چاپ می‌شود',
                      },
                      {
                        id: 'realistic',
                        title: 'تایپ واقعی (Realistic)',
                        desc: 'نمایش دقیق مکث‌ها، اصلاحات و ریتم واقعی تایپ',
                      },
                    ] as Array<{ id: VideoReplayMode; title: string; desc: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setConfig({ ...config, mode: m.id })}
                      className={`rounded-lg border p-3 text-right transition-colors cursor-pointer ${
                        config.mode === m.id
                          ? 'border-[#d49b4b] bg-[#2a231b]'
                          : 'border-[#312b24] bg-[#201d19] hover:border-[#4b4338]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#efe9dd]">{m.title}</div>
                      <div className="text-[11px] text-[#9e9485] mt-1 leading-relaxed">{m.desc}</div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Format & Resolution */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <section className="space-y-2">
                  <span className="block text-xs font-medium text-[#cfc6b7]">فرمت خروجی</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'mp4', label: `ویدیو (${supportedVideo.extension.toUpperCase()})` },
                        { id: 'gif', label: 'انیمیشن GIF' },
                      ] as Array<{ id: VideoFormat; label: string }>
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setConfig({ ...config, format: f.id })}
                        className={`min-h-[42px] rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer ${
                          config.format === f.id
                            ? 'border-[#d49b4b] bg-[#2a231b] text-[#d49b4b]'
                            : 'border-[#312b24] bg-[#201d19] text-[#cec5b7]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2">
                  <span className="block text-xs font-medium text-[#cfc6b7]">کیفیت و وضوح</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['720p', '1080p', '4k'] as VideoResolution[]).map((res) => (
                      <button
                        key={res}
                        type="button"
                        onClick={() => setConfig({ ...config, resolution: res })}
                        className={`min-h-[42px] rounded-lg border px-2 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                          config.resolution === res
                            ? 'border-[#d49b4b] bg-[#2a231b] text-[#d49b4b]'
                            : 'border-[#312b24] bg-[#201d19] text-[#cec5b7]'
                        }`}
                      >
                        {res.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              {/* Aspect Ratio */}
              <section className="space-y-2">
                <span className="block text-xs font-medium text-[#cfc6b7]">نسبت تصویر</span>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: '9:16', label: '9:16 عمودی' },
                      { id: '1:1', label: '1:1 مربعی' },
                      { id: '16:9', label: '16:9 عریض' },
                      { id: 'a4', label: 'اندازه A4' },
                    ] as Array<{ id: VideoAspectRatio; label: string }>
                  ).map((ar) => (
                    <button
                      key={ar.id}
                      type="button"
                      onClick={() => setConfig({ ...config, aspectRatio: ar.id })}
                      className={`min-h-[42px] rounded-lg border px-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        config.aspectRatio === ar.id
                          ? 'border-[#d49b4b] bg-[#2a231b] text-[#d49b4b]'
                          : 'border-[#312b24] bg-[#201d19] text-[#cec5b7]'
                      }`}
                    >
                      {ar.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* Speed */}
              <section className="space-y-2">
                <span className="block text-xs font-medium text-[#cfc6b7]">سرعت تایپ در ویدیو</span>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      { id: 'realtime', label: 'واقعی' },
                      { id: 'slow', label: 'آهسته' },
                      { id: 'normal', label: 'معمولی' },
                      { id: 'fast', label: 'سریع' },
                      { id: 'manual', label: 'دستی' },
                    ] as Array<{ id: VideoSpeedPreset; label: string }>
                  ).map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setConfig({ ...config, speedPreset: sp.id })}
                      className={`min-h-[40px] rounded-lg border px-2 text-xs font-medium transition-colors cursor-pointer ${
                        config.speedPreset === sp.id
                          ? 'border-[#d49b4b] bg-[#2a231b] text-[#d49b4b]'
                          : 'border-[#312b24] bg-[#201d19] text-[#cec5b7]'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
                {config.speedPreset === 'manual' && (
                  <div className="pt-2">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#a89e8f]">فاصله زمانی هر حرف</span>
                      <span className="tabular-nums text-[#d49b4b]">{config.manualIntervalMs} ms</span>
                    </div>
                    <input
                      type="range"
                      min={35}
                      max={350}
                      step={5}
                      value={config.manualIntervalMs}
                      onChange={(e) =>
                        setConfig({ ...config, manualIntervalMs: Number(e.target.value) })
                      }
                      className="w-full accent-[#d49b4b] cursor-pointer"
                    />
                  </div>
                )}
              </section>

              {/* Paper, Font, Audio & Max Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs text-[#cfc6b7] mb-1.5">کاغذ ویدیو</label>
                  <select
                    value={config.paperTheme}
                    onChange={(e) =>
                      setConfig({ ...config, paperTheme: e.target.value as PaperTheme })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-[#312b24] bg-[#13110f] px-3 text-xs text-[#efe9dd]"
                  >
                    <option value="cream-cotton">نخی کرم کلاسیک</option>
                    <option value="aged-parchment">کاغذ کهنه آرشیوی</option>
                    <option value="smooth-ivory">سفید استخوانی</option>
                    <option value="archive-gray">خاکستری تحریر</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#cfc6b7] mb-1.5">فونت ویدیو</label>
                  <select
                    value={config.fontId}
                    onChange={(e) =>
                      setConfig({ ...config, fontId: e.target.value as TypewriterFontId })
                    }
                    className="w-full min-h-[42px] rounded-lg border border-[#312b24] bg-[#13110f] px-3 text-xs text-[#efe9dd]"
                  >
                    <option value="persian-mono">تحریر فارسی</option>
                    <option value="courier-prime">Courier Prime</option>
                    <option value="special-elite">Special Elite</option>
                    <option value="cutive-mono">Cutive Mono</option>
                  </select>
                </div>

                {config.format === 'mp4' && (
                  <>
                    <div>
                      <label className="block text-xs text-[#cfc6b7] mb-1.5">صدای پس‌زمینه</label>
                      <select
                        value={config.ambientSound}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            ambientSound: e.target.value as AmbientSoundOption,
                          })
                        }
                        className="w-full min-h-[42px] rounded-lg border border-[#312b24] bg-[#13110f] px-3 text-xs text-[#efe9dd]"
                      >
                        <option value="none">بدون صدای پس‌زمینه</option>
                        <option value="room">فضای آرام اتاق کار</option>
                        <option value="rain">صدای باران ملایم</option>
                      </select>
                    </div>

                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() =>
                          setConfig({
                            ...config,
                            includeTypewriterAudio: !config.includeTypewriterAudio,
                          })
                        }
                        className={`w-full min-h-[42px] rounded-lg border px-3 text-xs font-medium cursor-pointer transition-colors ${
                          config.includeTypewriterAudio
                            ? 'border-[#d49b4b] bg-[#2a231b] text-[#efe9dd]'
                            : 'border-[#312b24] bg-[#201d19] text-[#9e9485]'
                        }`}
                      >
                        {config.includeTypewriterAudio
                          ? 'صدای مکانیکی ماشین تحریر: فعال'
                          : 'صدای مکانیکی: غیرفعال'}
                      </button>
                    </div>
                  </>
                )}
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#cfc6b7]">محدودیت حداکثر زمان ویدیو</span>
                  <span className="tabular-nums text-[#d49b4b]">
                    {config.maxDurationSec === 0 ? 'مدت کامل' : `${config.maxDurationSec} ثانیه`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={config.maxDurationSec}
                  onChange={(e) =>
                    setConfig({ ...config, maxDurationSec: Number(e.target.value) })
                  }
                  className="w-full accent-[#d49b4b] cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={startRender}
                className="w-full min-h-[48px] rounded-lg bg-[#d49b4b] text-[#141312] text-sm font-semibold hover:bg-[#e1ab5d] transition-colors cursor-pointer"
              >
                ساخت و پیش‌نمایش {config.format === 'gif' ? 'GIF' : 'ویدیو'} (آفلاین)
              </button>
            </div>
          )}

          {step === 'rendering' && (
            <div className="py-12 px-4 text-center space-y-5">
              <div className="text-sm font-semibold text-[#efe9dd]">
                در حال بازسازی حرکت بازوهای مکانیکی و رندر فریم‌ها...
              </div>
              <div className="w-full h-3 rounded-full bg-[#26221d] overflow-hidden">
                <div
                  className="h-full bg-[#d49b4b] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="text-xs text-[#b5ab9c] tabular-nums">
                پیشرفت پردازش محلی: {progress}٪
              </div>
              <button
                type="button"
                onClick={cancelRender}
                className="min-h-[42px] px-5 rounded-lg border border-[#3a332b] bg-[#221e1a] text-xs font-medium text-[#ded5c7] hover:bg-[#2d2823] cursor-pointer"
              >
                توقف و بازگشت
              </button>
            </div>
          )}

          {step === 'preview' && previewUrl && result && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#2f2922] bg-[#0d0c0b] overflow-hidden flex items-center justify-center max-h-[50vh]">
                {result.extension === 'gif' ? (
                  <img
                    src={previewUrl}
                    alt="پیش‌نمایش GIF ماشین تحریر"
                    className="max-h-[48vh] w-auto object-contain"
                  />
                ) : (
                  <video
                    ref={videoElRef}
                    src={previewUrl}
                    autoPlay
                    loop
                    playsInline
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    className="max-h-[48vh] w-auto object-contain"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#a89e8f]">
                <span className="tabular-nums">
                  فرمت: {result.extension.toUpperCase()} · حجم:{' '}
                  {(result.blob.size / (1024 * 1024)).toFixed(2)} MB
                </span>
                <div className="flex items-center gap-2">
                  {result.extension !== 'gif' && (
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="min-h-[40px] flex items-center gap-1.5 rounded-lg border border-[#363029] bg-[#211e1a] px-3 text-xs text-[#efe9dd] hover:bg-[#2a2621] cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isPlaying ? 'توقف' : 'پخش'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setStep('configure')}
                    className="min-h-[40px] flex items-center gap-1.5 rounded-lg border border-[#363029] bg-[#211e1a] px-3 text-xs text-[#efe9dd] hover:bg-[#2a2621] cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>تنظیمات</span>
                  </button>
                  <button
                    type="button"
                    onClick={startRender}
                    className="min-h-[40px] flex items-center gap-1.5 rounded-lg border border-[#363029] bg-[#211e1a] px-3 text-xs text-[#efe9dd] hover:bg-[#2a2621] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>تولید مجدد</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmSave}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-lg bg-[#d49b4b] text-[#141312] text-sm font-semibold hover:bg-[#e1ab5d] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{saving ? 'در حال آماده‌سازی ذخیره...' : 'تأیید و ذخیره فایل در دستگاه'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
