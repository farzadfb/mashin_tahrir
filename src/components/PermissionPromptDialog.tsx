import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { PermissionRecord } from '../types/typewriter';

interface PermissionPromptDialogProps {
  permission: PermissionRecord | null;
  onConfirm: () => void;
  onDecline: () => void;
}

export const PermissionPromptDialog: React.FC<PermissionPromptDialogProps> = ({
  permission,
  onConfirm,
  onDecline,
}) => {
  if (!permission) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      dir="rtl"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-xl border border-[#3c352d] bg-[#191714] p-6 text-[#efe9dd] shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#d49b4b] shrink-0" />
            <h3 className="text-base font-semibold">{permission.title}</h3>
          </div>
          <button
            type="button"
            onClick={onDecline}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#9e9485] hover:text-white cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#c9c0b2] leading-relaxed mb-4">
          {permission.description}
        </p>

        <div className="rounded-lg border border-[#2f2a24] bg-[#13110f] px-3.5 py-2.5 text-xs text-[#a59b8c] mb-5 leading-relaxed">
          این برنامه هیچ ارتباطی با اینترنت ندارد و در صورت رد این مجوز، تمام قابلیت‌های اصلی تایپ و یادداشت‌برداری همچنان فعال باقی می‌مانند.
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 min-h-[44px] rounded-lg bg-[#d49b4b] px-4 py-2 text-sm font-semibold text-[#141312] hover:bg-[#e1ab5e] transition-colors cursor-pointer whitespace-nowrap"
          >
            تأیید و فعال‌سازی
          </button>
          <button
            type="button"
            onClick={onDecline}
            className="flex-1 min-h-[44px] rounded-lg border border-[#3a342c] bg-[#221f1c] px-4 py-2 text-sm font-medium text-[#d5cdc0] hover:bg-[#2c2824] transition-colors cursor-pointer whitespace-nowrap"
          >
            انصراف
          </button>
        </div>
      </div>
    </div>
  );
};
