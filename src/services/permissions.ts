import type { PermissionKey, PermissionRecord, PermissionStateValue } from '../types/typewriter';

const PERMISSIONS_STORAGE_KEY = 'vintage_typewriter_permissions_v1';

export const DEFAULT_PERMISSIONS: Record<PermissionKey, PermissionRecord> = {
  storage: {
    key: 'storage',
    title: 'دسترسی به فایل‌ها برای ذخیره خروجی',
    description:
      'این مجوز فقط زمانی استفاده می‌شود که شما به‌صورت دستی دکمه ذخیره نوشته، پشتیبان‌گیری محلی یا ذخیره ویدیو/GIF را در مسیر دلخواه انتخاب کنید. هیچ فایل دیگری خوانده یا پردازش نمی‌شود.',
    state: 'not-requested',
    updatedAt: 0,
  },
  vibration: {
    key: 'vibration',
    title: 'لرزش لمسی دستگاه (Haptic Feedback)',
    description:
      'برای شبیه‌سازی ضربه مکانیکی کلیدها روی دستگاه‌های موبایل هنگام تایپ استفاده می‌شود. در صورت عدم تأیید یا نبود پشتیبانی سخت‌افزاری، تایپ بدون هیچ اختلالی ادامه می‌یابد.',
    state: typeof navigator !== 'undefined' && 'vibrate' in navigator ? 'not-requested' : 'unsupported',
    updatedAt: 0,
  },
  microphone: {
    key: 'microphone',
    title: 'میکروفون (فقط برای ضبط صدای اختصاصی کلید)',
    description:
      'تنها در صورتی که خودتان بخواهید صدای واقعی یک ماشین تحریر یا صدای دلخواه را برای کلیدها ضبط کنید درخواست می‌شود. صدا فقط در حافظه محلی دستگاه ذخیره می‌شود و هرگز ارسال نمی‌شود.',
    state:
      typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function'
        ? 'not-requested'
        : 'unsupported',
    updatedAt: 0,
  },
};

export function loadPermissions(): Record<PermissionKey, PermissionRecord> {
  try {
    const raw = localStorage.getItem(PERMISSIONS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PERMISSIONS };
    const parsed = JSON.parse(raw) as Partial<Record<PermissionKey, PermissionRecord>>;
    return {
      storage: { ...DEFAULT_PERMISSIONS.storage, ...(parsed.storage ?? {}) },
      vibration: {
        ...DEFAULT_PERMISSIONS.vibration,
        ...(parsed.vibration ?? {}),
        state:
          typeof navigator !== 'undefined' && 'vibrate' in navigator
            ? (parsed.vibration?.state ?? 'not-requested')
            : 'unsupported',
      },
      microphone: {
        ...DEFAULT_PERMISSIONS.microphone,
        ...(parsed.microphone ?? {}),
        state:
          typeof navigator !== 'undefined' && navigator.mediaDevices
            ? (parsed.microphone?.state ?? 'not-requested')
            : 'unsupported',
      },
    };
  } catch {
    return { ...DEFAULT_PERMISSIONS };
  }
}

export function savePermissions(records: Record<PermissionKey, PermissionRecord>): void {
  try {
    localStorage.setItem(PERMISSIONS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function updatePermissionState(
  key: PermissionKey,
  state: PermissionStateValue
): Record<PermissionKey, PermissionRecord> {
  const current = loadPermissions();
  const next: Record<PermissionKey, PermissionRecord> = {
    ...current,
    [key]: {
      ...current[key],
      state,
      updatedAt: Date.now(),
    },
  };
  savePermissions(next);
  return next;
}

export async function requestMicrophonePermission(): Promise<PermissionStateValue> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    updatePermissionState('microphone', 'unsupported');
    return 'unsupported';
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    updatePermissionState('microphone', 'granted');
    return 'granted';
  } catch {
    updatePermissionState('microphone', 'denied');
    return 'denied';
  }
}

export function requestVibrationPermission(allow: boolean): PermissionStateValue {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) {
    updatePermissionState('vibration', 'unsupported');
    return 'unsupported';
  }
  const state: PermissionStateValue = allow ? 'granted' : 'denied';
  updatePermissionState('vibration', state);
  if (allow) {
    try {
      navigator.vibrate(14);
    } catch {
      // Safe fallback
    }
  }
  return state;
}

export function confirmStoragePermission(allow: boolean): PermissionStateValue {
  const state: PermissionStateValue = allow ? 'granted' : 'denied';
  updatePermissionState('storage', state);
  return state;
}
