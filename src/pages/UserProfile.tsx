import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { LogOut, Shield, Wallet, CreditCard, Sparkles, User as UserIcon } from 'lucide-react';
import { motion } from 'motion/react';

export function UserProfilePage() {
  const { user, profile, logout, signIn } = useAuth();

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="h-24 w-24 rounded-full bg-slate-100 flex items-center justify-center mb-6">
          <UserIcon className="h-12 w-12 text-slate-400" />
        </div>
        <h2 className="text-3xl font-black text-slate-900">Welcome to AgentForge</h2>
        <p className="mt-4 text-slate-500 max-w-sm">Sign in to manage your balance, your creations, and your purchased agents.</p>
        <button
          onClick={signIn}
          className="mt-8 rounded-full bg-indigo-600 px-10 py-5 text-lg font-black text-white shadow-xl shadow-indigo-100 transition-all hover:bg-indigo-700 active:scale-95"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-12">
      <header className="flex flex-col items-center text-center">
        <div className="relative mb-6">
          <img
            src={profile?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${profile?.displayName}`}
            alt="Profile"
            className="h-32 w-32 rounded-2xl border-4 border-white shadow-xl ring-1 ring-slate-200"
          />
          <div className="absolute -bottom-2 -right-2 rounded-xl bg-indigo-600 p-2 text-white shadow-lg border-2 border-white">
            <Sparkles className="h-5 w-5" />
          </div>
        </div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">{profile?.displayName}</h1>
        <p className="mt-1 text-slate-500 font-medium">{profile?.email}</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="card-professional bg-indigo-600 p-8 text-white shadow-xl shadow-indigo-100 border-none relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center gap-3 text-indigo-200 text-[10px] font-bold uppercase tracking-widest mb-2">
              <Wallet className="h-4 w-4" />
              Store Credit Balance
            </div>
            <div className="text-5xl font-black mb-6">{profile?.balance}</div>
            <p className="text-indigo-100 text-xs font-medium leading-relaxed max-w-[200px]">
              Available for immediate acquisition of forged agent souls.
            </p>
          </div>
          <CreditCard className="absolute -right-6 -bottom-6 h-32 w-32 text-indigo-500/20 transform -rotate-12" />
        </div>

        <div className="card-professional p-8 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Account Tier</div>
              <div className="rounded-md bg-green-50 px-2 py-1 text-[10px] font-bold uppercase text-green-700 border border-green-100">
                Forge Creator
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Node Status</div>
              <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse"></span>
                ACTIVE
              </div>
            </div>
          </div>

          <button
            onClick={logout}
            className="mt-10 btn-secondary w-full justify-center text-xs flex items-center gap-2 group hover:bg-rose-50 hover:text-rose-600 hover:border-rose-100"
          >
            <LogOut className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            Terminate Session
          </button>
        </div>
      </div>
      
      <div className="card-professional p-10 bg-slate-900 border-none relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-3 text-indigo-400 text-[10px] font-bold uppercase tracking-widest mb-6">
            <Shield className="h-5 w-5" />
            Forge Security Protocols
          </div>
          <h3 className="text-xl font-bold text-white mb-4">Neural Data Integrity</h3>
          <p className="text-slate-400 leading-relaxed max-w-2xl text-sm font-medium">
            AgentForge employs end-to-end encryption for all system instructions. Your intellectual property is protected by multiple layers of LLM safety checks and sandboxed execution environments.
          </p>
        </div>
        <div className="absolute right-0 top-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-[80px]"></div>
      </div>
    </div>
  );
}
