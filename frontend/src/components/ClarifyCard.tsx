/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { HelpCircle, ArrowRight, CornerDownLeft, Loader2 } from 'lucide-react';

interface ClarifyCardProps {
  question: string;
  onSubmitAnswer: (answer: string) => void;
  loading?: boolean;
}

export const ClarifyCard: React.FC<ClarifyCardProps> = ({
  question,
  onSubmitAnswer,
  loading = false,
}) => {
  const [answer, setAnswer] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!answer.trim() || loading) return;
    onSubmitAnswer(answer.trim());
  };

  return (
    <div className="w-full max-w-3xl mx-auto mb-8 animate-in fade-in slide-in-from-bottom-3 duration-200">
      <div className="rounded-3xl bg-white p-6 sm:p-8 border border-[#E2E8F0] shadow-xl shadow-slate-200/70">
        <div className="flex items-start gap-4 mb-5">
          <div className="h-11 w-11 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#0284C7] shrink-0">
            <HelpCircle className="w-6 h-6" />
          </div>
          <div>
            <span className="font-display text-xs tracking-widest text-[#0284C7] uppercase">
              Trip Clarification Needed
            </span>
            <h3 className="text-lg sm:text-xl text-[#0F172A] mt-1 leading-snug">
              {question}
            </h3>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 mt-4">
          <input
            type="text"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Type your preference (e.g. We love coastal beaches & seafood)..."
            disabled={loading}
            className="flex-1 px-5 py-3.5 rounded-2xl bg-[#F8FAFC] text-[#0F172A] placeholder-[#94A3B8] border border-[#CBD5E1] focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 text-sm"
            autoFocus
          />
          <button
            type="submit"
            disabled={!answer.trim() || loading}
            className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#0F172A] hover:bg-[#0284C7] text-white text-xs sm:text-sm transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed shrink-0 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Updating...</span>
              </>
            ) : (
              <>
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <p className="text-[11px] text-[#64748B] mt-3 flex items-center gap-1.5">
          <CornerDownLeft className="w-3 h-3 text-[#0284C7]" /> Press Enter or click Continue to resume planning.
        </p>
      </div>
    </div>
  );
};
