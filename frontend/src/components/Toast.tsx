/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertCircle, CheckCircle, Info, X } from 'lucide-react';

export interface ToastProps {
  message: string;
  type?: 'error' | 'success' | 'info';
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, type = 'error', onClose }) => {
  return (
    <div
      role="alert"
      className="fixed bottom-6 right-6 z-50 flex max-w-md items-center gap-3 rounded-2xl bg-[#0F2747] text-[#EAF6FF] p-4 shadow-2xl border border-[#0284C7]/40 backdrop-blur-xl animate-in fade-in slide-in-from-bottom-4 duration-200"
    >
      {type === 'error' && <AlertCircle className="h-5 w-5 text-[#C2412D] shrink-0" />}
      {type === 'success' && <CheckCircle className="h-5 w-5 text-[#2F6B4F] shrink-0" />}
      {type === 'info' && <Info className="h-5 w-5 text-[#38BDF8] shrink-0" />}

      <div className="flex-1 text-sm font-medium leading-tight">
        {message}
      </div>

      <button
        onClick={onClose}
        className="rounded-lg p-1 text-[#64748B] hover:text-[#EAF6FF] hover:bg-white/10 transition-colors"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
