import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import type {
  TypewriterSettings,
  TypingEvent,
  VideoAspectRatio,
  VideoExportConfig,
  VideoResolution,
} from '../types/typewriter';
import { soundEngine } from './soundEngine';
import {
  ActiveStrike,
  charToArmIndex,
  loadSceneAssets,
  renderTypewriterFrame,
} from './typewriterScene';

export interface ProcessedTimelineStep {
  t: number; // ms from start
  type: 'insert' | 'backspace' | 'enter';
  char?: string;
}

export interface RenderedMediaResult {
  blob: Blob;
  mimeType: string;
  extension: string;
  durationMs: number;
}

export function getExportDimensions(
  resolution: VideoResolution,
  aspectRatio: VideoAspectRatio,
  isGif: boolean
): { width: number; height: number } {
  const baseShort =
    isGif
      ? 480
      : resolution === '4k'
      ? 2160
      : resolution === '1080p'
      ? 1080
      : 720;

  switch (aspectRatio) {
    case '9:16':
      return {
        width: baseShort,
        height: Math.round((baseShort * 16) / 9 / 2) * 2,
      };
    case '1:1':
      return { width: baseShort, height: baseShort };
    case 'a4':
      return {
        width: baseShort,
        height: Math.round((baseShort * 1.414) / 2) * 2,
      };
    case '16:9':
    default:
      return {
        width: Math.round((baseShort * 16) / 9 / 2) * 2,
        height: baseShort,
      };
  }
}

export function buildReplayTimeline(
  rawEvents: TypingEvent[],
  config: VideoExportConfig
): ProcessedTimelineStep[] {
  let workingEvents: TypingEvent[] = [];

  if (config.mode === 'clean') {
    // Reconstruct clean forward-only history by removing backspaced typos
    const stack: TypingEvent[] = [];
    for (const ev of rawEvents) {
      if (ev.type === 'backspace') {
        if (stack.length > 0) {
          stack.pop();
        }
      } else {
        stack.push({ ...ev });
      }
    }
    workingEvents = stack;
  } else {
    workingEvents = rawEvents.map((ev) => ({ ...ev }));
  }

  if (workingEvents.length === 0) return [];

  // Re-time events based on speed preset
  const steps: ProcessedTimelineStep[] = [];
  let currentTime = 260; // brief 260ms mechanical settle before first strike

  for (let i = 0; i < workingEvents.length; i++) {
    const ev = workingEvents[i];
    if (i === 0) {
      steps.push({ t: currentTime, type: ev.type, char: ev.char });
      continue;
    }

    const rawDelta = Math.max(25, ev.t - workingEvents[i - 1].t);
    let delta: number;

    switch (config.speedPreset) {
      case 'slow':
        delta = Math.min(2200, rawDelta * 1.75);
        break;
      case 'fast':
        delta = Math.min(450, Math.max(40, rawDelta * 0.45));
        break;
      case 'normal':
        delta = ev.type === 'enter' ? 320 : ev.char === ' ' ? 115 : 92 + ((i * 17) % 35);
        break;
      case 'manual':
        delta = ev.type === 'enter'
          ? Math.max(180, config.manualIntervalMs * 2.2)
          : config.manualIntervalMs;
        break;
      case 'realtime':
      default:
        delta = Math.min(2500, rawDelta);
        break;
    }

    currentTime += delta;
    steps.push({ t: currentTime, type: ev.type, char: ev.char });
  }

  // Optional max duration scaling
  if (config.maxDurationSec > 0) {
    const targetMaxMs = Math.max(1500, config.maxDurationSec * 1000 - 900);
    const actualLast = steps[steps.length - 1].t;
    if (actualLast > targetMaxMs) {
      const ratio = targetMaxMs / actualLast;
      for (const s of steps) {
        s.t = Math.round(220 + (s.t - 220) * ratio);
      }
    }
  }

  return steps;
}

export function pickSupportedVideoMime(): { mimeType: string; extension: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

export async function renderTypingVideoOrGif(params: {
  initialText: string;
  rawEvents: TypingEvent[];
  baseSettings: TypewriterSettings;
  config: VideoExportConfig;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<RenderedMediaResult> {
  const { initialText, rawEvents, baseSettings, config, onProgress, signal } = params;
  const steps = buildReplayTimeline(rawEvents, config);
  const assets = loadSceneAssets();

  const renderSettings: TypewriterSettings = {
    ...baseSettings,
    paperTheme: config.paperTheme,
    fontId: config.fontId,
  };

  const isGif = config.format === 'gif';
  const { width, height } = getExportDimensions(config.resolution, config.aspectRatio, isGif);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('خطا در ایجاد بوم گرافیکی رندر ویدیو');
  }

  const totalTypingEnd = steps.length > 0 ? steps[steps.length - 1].t : 1000;
  const totalDurationMs = totalTypingEnd + 950; // trailing hold so final characters settle cleanly

  if (isGif) {
    return await renderOfflineGif({
      canvas,
      ctx,
      width,
      height,
      initialText,
      steps,
      totalDurationMs,
      renderSettings,
      assets,
      onProgress,
      signal,
    });
  }

  return await renderOfflineVideo({
    canvas,
    ctx,
    width,
    height,
    initialText,
    steps,
    totalDurationMs,
    renderSettings,
    config,
    assets,
    onProgress,
    signal,
  });
}

async function renderOfflineGif(params: {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  initialText: string;
  steps: ProcessedTimelineStep[];
  totalDurationMs: number;
  renderSettings: TypewriterSettings;
  assets: ReturnType<typeof loadSceneAssets>;
  onProgress: (p: number) => void;
  signal?: AbortSignal;
}): Promise<RenderedMediaResult> {
  const {
    canvas,
    ctx,
    width,
    height,
    initialText,
    steps,
    totalDurationMs,
    renderSettings,
    assets,
    onProgress,
    signal,
  } = params;

  const fps = 18;
  const frameIntervalMs = Math.round(1000 / fps);
  const totalFrames = Math.max(12, Math.ceil(totalDurationMs / frameIntervalMs));

  const encoder = GIFEncoder();
  let text = initialText;
  let stepIdx = 0;
  let activeStrikes: ActiveStrike[] = [];
  let smoothCarriageX = 0;
  let smoothScrollLine = 0;
  let carriageReturnAnim = 0;
  let bellFlash = 0;
  let sharedPalette: number[][] | null = null;

  for (let frame = 0; frame < totalFrames; frame++) {
    if (signal?.aborted) {
      throw new Error('تولید GIF توسط کاربر لغو شد');
    }

    const simTimeMs = frame * frameIntervalMs;

    while (stepIdx < steps.length && steps[stepIdx].t <= simTimeMs) {
      const ev = steps[stepIdx];
      if (ev.type === 'insert' && ev.char) {
        text += ev.char;
        activeStrikes.push({
          armIndex: charToArmIndex(ev.char),
          char: ev.char,
          startTime: ev.t,
          duration: 135,
        });
      } else if (ev.type === 'backspace') {
        text = text.slice(0, -1);
      } else if (ev.type === 'enter') {
        text += '\n';
        carriageReturnAnim = 1;
      }
      stepIdx++;
    }

    activeStrikes = activeStrikes.filter((s) => simTimeMs - s.startTime <= s.duration + 30);
    carriageReturnAnim *= 0.82;
    bellFlash *= 0.88;

    const info = renderTypewriterFrame(
      ctx,
      width,
      height,
      {
        text,
        settings: renderSettings,
        activeStrikes,
        carriageReturnAnim,
        bellFlash,
        smoothCarriageX,
        smoothScrollLine,
        cursorVisible: Math.floor(simTimeMs / 450) % 2 === 0,
        isFocused: true,
        nowMs: simTimeMs,
      },
      assets
    );

    smoothCarriageX += (info.targetCarriageX - smoothCarriageX) * 0.38;
    smoothScrollLine += (info.targetScrollLine - smoothScrollLine) * 0.35;

    const imgData = ctx.getImageData(0, 0, width, height).data;
    if (!sharedPalette || frame % 12 === 0) {
      sharedPalette = quantize(imgData, 128);
    }
    const index = applyPalette(imgData, sharedPalette);
    encoder.writeFrame(index, width, height, {
      palette: sharedPalette,
      delay: frameIntervalMs,
      repeat: 0,
    });

    onProgress(Math.min(99, Math.round(((frame + 1) / totalFrames) * 100)));
    // Yield periodically to keep UI responsive
    if (frame % 4 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  encoder.finish();
  const bytes = encoder.bytes();
  const safeBuffer = new Uint8Array(bytes).buffer;
  onProgress(100);
  return {
    blob: new Blob([safeBuffer], { type: 'image/gif' }),
    mimeType: 'image/gif',
    extension: 'gif',
    durationMs: totalDurationMs,
  };
}

async function renderOfflineVideo(params: {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  initialText: string;
  steps: ProcessedTimelineStep[];
  totalDurationMs: number;
  renderSettings: TypewriterSettings;
  config: VideoExportConfig;
  assets: ReturnType<typeof loadSceneAssets>;
  onProgress: (p: number) => void;
  signal?: AbortSignal;
}): Promise<RenderedMediaResult> {
  const {
    canvas,
    ctx,
    width,
    height,
    initialText,
    steps,
    totalDurationMs,
    renderSettings,
    config,
    assets,
    onProgress,
    signal,
  } = params;

  const { mimeType, extension } = pickSupportedVideoMime();
  const videoStream = canvas.captureStream(30);

  let audioCtx: AudioContext | null = null;
  let combinedStream: MediaStream = videoStream;

  if (config.includeTypewriterAudio || config.ambientSound !== 'none') {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();
      const masterGain = audioCtx.createGain();
      masterGain.gain.value = renderSettings.soundVolume;
      masterGain.connect(dest);

      const baseTime = audioCtx.currentTime + 0.08;
      if (config.ambientSound !== 'none') {
        soundEngine.scheduleAmbientTrack(audioCtx, masterGain, config.ambientSound, totalDurationMs / 1000);
      }

      if (config.includeTypewriterAudio) {
        let charCountOnLine = 0;
        for (const step of steps) {
          const tSec = baseTime + step.t / 1000;
          if (step.type === 'insert' && step.char) {
            soundEngine.scheduleKeyStrike(audioCtx, masterGain, tSec, step.char, step.char === ' ');
            charCountOnLine++;
            if (charCountOnLine === 36) {
              soundEngine.scheduleMarginBell(audioCtx, masterGain, tSec + 0.03);
            }
          } else if (step.type === 'backspace') {
            soundEngine.scheduleBackspace(audioCtx, masterGain, tSec);
            charCountOnLine = Math.max(0, charCountOnLine - 1);
          } else if (step.type === 'enter') {
            soundEngine.scheduleCarriageReturn(audioCtx, masterGain, tSec);
            charCountOnLine = 0;
          }
        }
      }

      const tracks = [...videoStream.getVideoTracks(), ...dest.stream.getAudioTracks()];
      combinedStream = new MediaStream(tracks);
    }
  }

  const bitrate =
    config.resolution === '4k'
      ? 14_000_000
      : config.resolution === '1080p'
      ? 6_500_000
      : 3_500_000;

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: bitrate,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return await new Promise<RenderedMediaResult>((resolve, reject) => {
    let rafId = 0;
    let settled = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      combinedStream.getTracks().forEach((tr) => tr.stop());
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      reject(new Error('ضبط ویدیو لغو شد'));
    };

    signal?.addEventListener('abort', handleAbort, { once: true });

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      onProgress(100);
      resolve({
        blob: new Blob(chunks, { type: mimeType }),
        mimeType,
        extension,
        durationMs: totalDurationMs,
      });
    };

    recorder.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('خطا در کدگذاری ویدیو'));
    };

    let text = initialText;
    let stepIdx = 0;
    let activeStrikes: ActiveStrike[] = [];
    let smoothCarriageX = 0;
    let smoothScrollLine = 0;
    let carriageReturnAnim = 0;
    let bellFlash = 0;
    let charCountLine = 0;
    const startPerf = performance.now();

    recorder.start(150);

    const tick = () => {
      if (settled) return;
      const elapsed = performance.now() - startPerf;

      while (stepIdx < steps.length && steps[stepIdx].t <= elapsed) {
        const ev = steps[stepIdx];
        if (ev.type === 'insert' && ev.char) {
          text += ev.char;
          activeStrikes.push({
            armIndex: charToArmIndex(ev.char),
            char: ev.char,
            startTime: ev.t,
            duration: 135,
          });
          charCountLine++;
          if (charCountLine === 36) bellFlash = 1;
        } else if (ev.type === 'backspace') {
          text = text.slice(0, -1);
          charCountLine = Math.max(0, charCountLine - 1);
        } else if (ev.type === 'enter') {
          text += '\n';
          carriageReturnAnim = 1;
          charCountLine = 0;
        }
        stepIdx++;
      }

      activeStrikes = activeStrikes.filter((s) => elapsed - s.startTime <= s.duration + 30);
      carriageReturnAnim *= 0.84;
      bellFlash *= 0.9;

      const info = renderTypewriterFrame(
        ctx,
        width,
        height,
        {
          text,
          settings: renderSettings,
          activeStrikes,
          carriageReturnAnim,
          bellFlash,
          smoothCarriageX,
          smoothScrollLine,
          cursorVisible: Math.floor(elapsed / 450) % 2 === 0,
          isFocused: true,
          nowMs: elapsed,
        },
        assets
      );

      smoothCarriageX += (info.targetCarriageX - smoothCarriageX) * 0.32;
      smoothScrollLine += (info.targetScrollLine - smoothScrollLine) * 0.3;

      onProgress(Math.min(99, Math.round((elapsed / totalDurationMs) * 100)));

      if (elapsed >= totalDurationMs) {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
