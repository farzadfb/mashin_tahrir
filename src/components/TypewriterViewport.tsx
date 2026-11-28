import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CornerDownLeft, Globe, Keyboard } from 'lucide-react';
import { soundEngine } from '../engine/soundEngine';
import {
  ActiveStrike,
  charToArmIndex,
  loadSceneAssets,
  renderTypewriterFrame,
} from '../engine/typewriterScene';
import type { TypewriterSettings, TypingEvent } from '../types/typewriter';

interface TypewriterViewportProps {
  text: string;
  settings: TypewriterSettings;
  isRecording: boolean;
  recordingStartMs: number;
  isModalOpen: boolean;
  onTextChange: (nextText: string, newEvents: TypingEvent[]) => void;
  onToggleLanguage: () => void;
}

export const TypewriterViewport: React.FC<TypewriterViewportProps> = ({
  text,
  settings,
  isRecording,
  recordingStartMs,
  isModalOpen,
  onTextChange,
  onToggleLanguage,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [isFocused, setIsFocused] = useState(false);
  const [viewportSize, setViewportSize] = useState({ width: 1024, height: 680 });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isModalOpen) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace') {
        const ta = textareaRef.current;
        if (ta) {
          ta.focus({ preventScroll: true });
          const len = ta.value.length;
          ta.setSelectionRange(len, len);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  // Mutable animation state for 60fps loop without React re-renders
  const animRef = useRef<{
    activeStrikes: ActiveStrike[];
    smoothCarriageX: number;
    smoothScrollLine: number;
    carriageReturnAnim: number;
    bellFlash: number;
    nearMarginPreviously: boolean;
    prevText: string;
  }>({
    activeStrikes: [],
    smoothCarriageX: 0,
    smoothScrollLine: 0,
    carriageReturnAnim: 0,
    bellFlash: 0,
    nearMarginPreviously: false,
    prevText: text,
  });

  // Sync prevText when switching documents externally
  useEffect(() => {
    animRef.current.prevText = text;
  }, [text]);

  // Preload bundled image textures once
  const assetsRef = useRef(loadSceneAssets());

  // Track container + visualViewport size (keeps paper & typebars visible when mobile keyboard opens)
  useEffect(() => {
    const updateSize = () => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      setViewportSize({
        width: Math.max(300, Math.floor(rect.width)),
        height: Math.max(240, Math.floor(rect.height)),
      });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (containerRef.current) ro.observe(containerRef.current);

    const vv = window.visualViewport;
    vv?.addEventListener('resize', updateSize);
    window.addEventListener('resize', updateSize);

    return () => {
      ro.disconnect();
      vv?.removeEventListener('resize', updateSize);
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  // 60fps Mechanical Render Loop
  useEffect(() => {
    let rafId = 0;

    const renderLoop = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.floor(viewportSize.width * dpr);
        const targetH = Math.floor(viewportSize.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const nowMs = performance.now();
          const st = animRef.current;
          st.activeStrikes = st.activeStrikes.filter(
            (s) => nowMs - s.startTime <= s.duration + 30
          );
          st.carriageReturnAnim *= 0.84;
          st.bellFlash *= 0.9;

          const info = renderTypewriterFrame(
            ctx,
            targetW,
            targetH,
            {
              text,
              settings,
              activeStrikes: st.activeStrikes,
              carriageReturnAnim: st.carriageReturnAnim,
              bellFlash: st.bellFlash,
              smoothCarriageX: st.smoothCarriageX,
              smoothScrollLine: st.smoothScrollLine,
              cursorVisible: Math.floor(nowMs / 500) % 2 === 0,
              isFocused,
              nowMs,
            },
            assetsRef.current
          );

          // Smooth spring interpolation for carriage slide & line feed
          st.smoothCarriageX += (info.targetCarriageX - st.smoothCarriageX) * 0.24;
          st.smoothScrollLine += (info.targetScrollLine - st.smoothScrollLine) * 0.22;

          if (info.nearMargin && !st.nearMarginPreviously) {
            st.bellFlash = 1;
            soundEngine.playMarginBell();
          }
          st.nearMarginPreviously = info.nearMargin;
        }
      }
      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(rafId);
  }, [text, settings, isFocused, viewportSize]);

  const triggerHaptic = useCallback(() => {
    if (settings.hapticsEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(10);
      } catch {
        // Safe ignore
      }
    }
  }, [settings.hapticsEnabled]);

  const handleDiffAndCommit = useCallback(
    (nextVal: string) => {
      const prevVal = animRef.current.prevText;
      if (nextVal === prevVal) return;

      const now = performance.now();
      const relTime = isRecording ? Math.max(0, Math.round(now - recordingStartMs)) : 0;
      const events: TypingEvent[] = [];

      // Find longest common prefix
      let prefixLen = 0;
      const minLen = Math.min(prevVal.length, nextVal.length);
      while (prefixLen < minLen && prevVal[prefixLen] === nextVal[prefixLen]) {
        prefixLen++;
      }

      const removedCount = prevVal.length - prefixLen;
      const addedStr = nextVal.slice(prefixLen);

      if (removedCount > 0) {
        soundEngine.playBackspace();
        triggerHaptic();
        for (let i = 0; i < removedCount; i++) {
          events.push({ t: relTime + i * 10, type: 'backspace' });
        }
      }

      if (addedStr.length > 0) {
        let idxOffset = 0;
        for (const ch of addedStr) {
          if (ch === '\n') {
            animRef.current.carriageReturnAnim = 1;
            soundEngine.playCarriageReturn();
            triggerHaptic();
            events.push({ t: relTime + idxOffset * 25, type: 'enter' });
          } else {
            animRef.current.activeStrikes.push({
              armIndex: charToArmIndex(ch),
              char: ch,
              startTime: now + idxOffset * 20,
              duration: 135,
            });
            soundEngine.playKeyStrike(ch, ch === ' ');
            triggerHaptic();
            events.push({ t: relTime + idxOffset * 25, type: 'insert', char: ch });
          }
          idxOffset++;
        }
      }

      animRef.current.prevText = nextVal;
      onTextChange(nextVal, events);
    },
    [isRecording, recordingStartMs, onTextChange, triggerHaptic]
  );

  const focusTypewriter = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.focus({ preventScroll: true });
    const len = ta.value.length;
    ta.setSelectionRange(len, len);
  }, []);

  const insertSpecialChar = useCallback(
    (ch: string) => {
      focusTypewriter();
      const next = text + ch;
      handleDiffAndCommit(next);
    },
    [focusTypewriter, text, handleDiffAndCommit]
  );

  return (
    <div
      ref={containerRef}
      onClick={focusTypewriter}
      className="relative w-full h-full overflow-hidden select-none cursor-text"
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
        aria-label="محیط تایپ ماشین تحریر مکانیکی"
      />

      {/* Hidden synced textarea supporting Persian/English IME & mobile keyboards */}
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => handleDiffAndCommit(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        aria-label="ورودی متن ماشین تحریر"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        className="fixed bottom-0 left-0 w-1 h-1 opacity-0 pointer-events-none text-[16px]"
        dir={settings.language === 'fa' ? 'rtl' : 'ltr'}
      />

      {/* Subtle focus prompt when idle */}
      {!isFocused && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            focusTypewriter();
          }}
          className="absolute bottom-5 left-1/2 -translate-x-1/2 min-h-[44px] flex items-center gap-2 rounded-lg border border-[#4a4135]/70 bg-[#181512]/88 backdrop-blur-md px-4 py-2 text-xs font-medium text-[#e8dfd0] shadow-lg hover:bg-[#231f1a] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Keyboard className="w-4 h-4 text-[#d49b4b] shrink-0" />
          <span>برای شروع تایپ، اینجا را لمس کنید یا کلیدی بزنید</span>
        </button>
      )}

      {/* Compact touch helper strip when focused (half-space, Enter, FA/EN switch) */}
      {isFocused && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-lg border border-[#3a332a]/80 bg-[#151310]/85 backdrop-blur-md px-2 py-1 shadow-xl"
          dir="rtl"
        >
          <button
            type="button"
            onClick={() => insertSpecialChar('\u200c')}
            className="min-h-[38px] px-3 rounded-md text-xs font-medium text-[#ded5c7] hover:bg-[#2a2520] active:scale-95 transition cursor-pointer whitespace-nowrap"
            title="درج نیم‌فاصله فارسی"
          >
            نیم‌فاصله
          </button>
          <span className="w-px h-4 bg-[#342e27]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => insertSpecialChar('\n')}
            className="min-h-[38px] px-3 flex items-center gap-1.5 rounded-md text-xs font-medium text-[#ded5c7] hover:bg-[#2a2520] active:scale-95 transition cursor-pointer whitespace-nowrap"
            title="بازگشت کالسکه و خط بعد"
          >
            <CornerDownLeft className="w-3.5 h-3.5 text-[#d49b4b]" />
            <span>خط بعد</span>
          </button>
          <span className="w-px h-4 bg-[#342e27]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              onToggleLanguage();
              focusTypewriter();
            }}
            className="min-h-[38px] px-3 flex items-center gap-1.5 rounded-md text-xs font-medium text-[#d49b4b] hover:bg-[#2a2520] active:scale-95 transition cursor-pointer whitespace-nowrap"
            title="تغییر زبان پیش‌فرض"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{settings.language === 'fa' ? 'فارسی' : 'EN'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
