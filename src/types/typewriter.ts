export type PaperTheme = 'cream-cotton' | 'aged-parchment' | 'smooth-ivory' | 'archive-gray';
export type MetalFinish = 'steel-aged' | 'gunmetal-iron' | 'brass-steel';
export type TypewriterFontId = 'persian-mono' | 'courier-prime' | 'special-elite' | 'cutive-mono';
export type InkColorId = 'charcoal' | 'navy' | 'crimson' | 'sepia';
export type LightingPreset = 'studio' | 'warm-lamp' | 'night-study';
export type TypingLanguage = 'fa' | 'en';

export interface TypewriterSettings {
  paperTheme: PaperTheme;
  paperTextured: boolean;
  metalFinish: MetalFinish;
  fontId: TypewriterFontId;
  fontSize: number;
  lineHeight: number;
  paperMargin: number;
  inkOpacity: number;
  inkColor: InkColorId;
  irregularInk: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  hapticsEnabled: boolean;
  lightingPreset: LightingPreset;
  lightIntensity: number;
  nightMode: boolean;
  language: TypingLanguage;
}

export type DocumentCategory = 'عمومی' | 'یادداشت روزانه' | 'نامه' | 'شعر و ادبیات' | 'داستان';

export interface TypewriterDocument {
  id: string;
  title: string;
  content: string;
  category: DocumentCategory;
  language: TypingLanguage;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface TypingEvent {
  t: number; // ms offset from recording start
  type: 'insert' | 'backspace' | 'enter';
  char?: string;
}

export type VideoReplayMode = 'clean' | 'realistic';
export type VideoSpeedPreset = 'realtime' | 'slow' | 'normal' | 'fast' | 'manual';
export type VideoFormat = 'mp4' | 'gif';
export type VideoResolution = '720p' | '1080p' | '4k';
export type VideoAspectRatio = '9:16' | '1:1' | '16:9' | 'a4';
export type AmbientSoundOption = 'none' | 'room' | 'rain';

export interface VideoExportConfig {
  mode: VideoReplayMode;
  speedPreset: VideoSpeedPreset;
  manualIntervalMs: number;
  format: VideoFormat;
  resolution: VideoResolution;
  aspectRatio: VideoAspectRatio;
  includeTypewriterAudio: boolean;
  ambientSound: AmbientSoundOption;
  paperTheme: PaperTheme;
  fontId: TypewriterFontId;
  maxDurationSec: number; // 0 = full length
}

export type PermissionKey = 'storage' | 'vibration' | 'microphone';
export type PermissionStateValue = 'not-requested' | 'granted' | 'denied' | 'unsupported';

export interface PermissionRecord {
  key: PermissionKey;
  title: string;
  description: string;
  state: PermissionStateValue;
  updatedAt: number;
}
