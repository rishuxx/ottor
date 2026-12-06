import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getAuthMe } from '../api';
import { CheckCircle2, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';

export const AccountPage: React.FC = () => {
  const { user, signOut } = useAuth();
  const [backendVerified, setBackendVerified] = useState<{
    id?: string;
    email?: string;
    role?: string;
  } | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  useEffect(() => {
    getAuthMe()
      .then((res) => setBackendVerified(res.user))
      .catch((err) => setVerifyError(err?.message || 'Backend verification skipped'));
  }, []);

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Traveler';

  return (
    <div className="min-h-screen bg-white text-[#0F172A] px-4 pt-24 pb-12">
      <div className="max-w-2xl mx-auto rounded-3xl bg-white border border-[#E2E8F0] shadow-card p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#0284C7]">
              <UserIcon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl text-[#0F172A]">{displayName}</h1>
              <p className="text-sm text-[#64748B]">{user?.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E2E8F0] hover:border-red-300 hover:bg-red-50 text-xs text-[#0F172A] hover:text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs">
          <div className="flex items-center gap-2 text-[#0F172A] font-semibold">
            <ShieldCheck className="w-4 h-4 text-[#0284C7]" />
            <span>Supabase Session & Backend JWT Status</span>
          </div>
          {backendVerified ? (
            <p className="text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Verified on FastAPI backend (`/auth/me`) · Role: {backendVerified.role}
            </p>
          ) : (
            <p className="text-[#64748B]">
              {verifyError || 'Checking backend JWT verification...'}
            </p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="px-5 py-2.5 rounded-full bg-[#0F172A] hover:bg-[#0284C7] text-white text-xs transition-colors"
          >
            Plan a Trip
          </Link>
        </div>
      </div>
    </div>
  );
};
