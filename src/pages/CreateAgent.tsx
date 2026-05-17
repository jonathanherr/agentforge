import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Sparkles, Terminal, Shield, Rocket, Info, Image as ImageIcon, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { generateAgentAvatar } from '../services/gemini';
import { cn } from '../lib/utils';

export function CreateAgent() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    systemPrompt: '',
    price: 100,
    tags: '',
    isPublic: true,
    tools: [] as string[],
    outputFormat: 'markdown' as 'markdown' | 'json' | 'table' | 'plain_text',
    scheduleInterval: 'none' as 'none' | 'hourly' | 'daily',
  });

  const BASE_PRICE = 50;
  const TOOL_PRICES: Record<string, number> = {
    google_search: 150,
  };
  const SCHEDULE_PRICES: Record<string, number> = {
    none: 0,
    hourly: 500,
    daily: 100,
  };

  const calculatedMinPrice = BASE_PRICE + 
    formData.tools.reduce((sum, tool) => sum + (TOOL_PRICES[tool] || 0), 0) +
    (SCHEDULE_PRICES[formData.scheduleInterval] || 0);


  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Shield className="h-16 w-16 text-indigo-600 opacity-20" />
        <h2 className="mt-6 text-3xl font-black text-slate-900">Sign in to Forge</h2>
        <p className="mt-2 text-slate-500 max-w-sm">
          You need to be authenticated to create and sell agents in the forge.
        </p>
        <button
          onClick={signIn}
          className="mt-8 rounded-full bg-indigo-600 px-8 py-4 text-lg font-bold text-white shadow-xl shadow-indigo-100 transition-all hover:bg-indigo-700 active:scale-95"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.price < calculatedMinPrice) {
      alert(`Minimum price for these capabilities is ${calculatedMinPrice} CR. Please adjust your price.`);
      return;
    }

    setLoading(true);

    try {
      const avatarUrl = avatarPreview || `https://api.dicebear.com/7.x/bottts/svg?seed=${formData.name}`;
      
      const docRef = await addDoc(collection(db, 'agents'), {
        creatorId: user.uid,
        name: formData.name,
        description: formData.description,
        systemPrompt: formData.systemPrompt,
        price: Number(formData.price),
        avatarUrl,
        tags: formData.tags.split(',').map(t => t.trim()).filter(t => t),
        isPublic: formData.isPublic,
        tools: formData.tools,
        outputFormat: formData.outputFormat,
        scheduleInterval: formData.scheduleInterval,
        createdAt: serverTimestamp(),
        salesCount: 0,
        rating: 5.0,
      });

      navigate(`/agent/${docRef.id}`);
    } catch (error) {
      console.error("Error creating agent:", error);
      alert("Failed to create agent. Check permissions.");
    } finally {
      setLoading(false);
    }
  };

  const generatePreviewAvatar = () => {
    if (formData.name) {
      setAvatarPreview(`https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(formData.name + formData.description)}`);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <header className="mb-10">
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Forge New Intelligence</h1>
        <p className="mt-1 text-slate-500 font-medium leading-relaxed">
          Initialize a specialized agent entity for the global marketplace.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 flex flex-col gap-8">
          <div className="card-professional p-8 space-y-6">
            <div>
              <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
                <Info className="h-3 w-3" />
                Agent Identity
              </label>
              <input
                required
                type="text"
                placeholder="Name (e.g. CodeArchitect, MarketingSage)"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                onBlur={generatePreviewAvatar}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-5 py-3.5 text-lg font-bold text-slate-900 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600 transition-all placeholder:text-slate-300"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2 block">Value Proposition</label>
              <textarea
                required
                rows={3}
                placeholder="Briefly describe the unique problems this agent solves..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-5 py-3.5 text-sm font-medium text-slate-700 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600 transition-all placeholder:text-slate-300"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
                <Terminal className="h-3 w-3" />
                System Core (Prompts)
              </label>
              <textarea
                required
                rows={10}
                placeholder="Define the weights, role, and constraints of this intelligence..."
                value={formData.systemPrompt}
                onChange={(e) => setFormData({ ...formData, systemPrompt: e.target.value })}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-5 py-3.5 font-mono text-xs leading-relaxed text-slate-800 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600 transition-all placeholder:text-slate-300"
              />
              <div className="mt-3 flex items-start gap-2 text-amber-600">
                <Shield className="h-4 w-4 shrink-0 mt-0.5" />
                <p className="text-[10px] font-bold uppercase tracking-tight leading-4">
                  Security Warning: Avoid including real-world secrets in system prompts. Agents are optimized for performance, not secrecy.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-4 block">Advanced Capabilities</label>
                <div className="space-y-3">
                  <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-white transition-colors">
                    <input
                      type="checkbox"
                      checked={formData.tools.includes('google_search')}
                      onChange={(e) => {
                        const newTools = e.target.checked 
                          ? [...formData.tools, 'google_search']
                          : formData.tools.filter(t => t !== 'google_search');
                        setFormData({ ...formData, tools: newTools });
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900 leading-none">Google Search Integration</div>
                      <div className="text-[10px] text-slate-500 mt-1">Real-time web access +150 CR</div>
                    </div>
                  </label>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-4 block">Autonomy Level</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['none', 'hourly', 'daily'] as const).map(interval => (
                    <button
                      key={interval}
                      type="button"
                      onClick={() => setFormData({ ...formData, scheduleInterval: interval })}
                      className={cn(
                        "px-3 py-2 text-[10px] font-bold uppercase tracking-tight rounded-lg border transition-all",
                        formData.scheduleInterval === interval 
                          ? "bg-indigo-600 border-indigo-600 text-white shadow-sm" 
                          : "bg-white border-slate-200 text-slate-600 hover:border-indigo-400"
                      )}
                    >
                      {interval}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[9px] text-slate-500 italic">
                  Autonomous agents "wake up" at set intervals to check data and notify you of changes.
                </p>
                {formData.scheduleInterval !== 'none' && (
                  <p className="mt-2 text-[9px] font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
                    +{SCHEDULE_PRICES[formData.scheduleInterval]} CR Persistent Cost
                  </p>
                )}
              </div>
            </div>

          </div>
        </div>

        <aside className="lg:col-span-4 flex flex-col gap-6">
          <div className="card-professional p-6 flex flex-col items-center gap-6">
             <div className="w-32 h-32 rounded-2xl overflow-hidden border border-slate-100 bg-slate-50 shadow-inner">
               <img 
                 src={avatarPreview || `https://api.dicebear.com/7.x/initials/svg?seed=${formData.name || 'default'}`} 
                 alt="Preview" 
                 className="w-full h-full object-cover"
               />
             </div>
             <button 
               type="button"
               onClick={generatePreviewAvatar}
               className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 hover:text-indigo-700 flex items-center gap-1.5"
             >
               <Sparkles className="h-3 w-3" />
               Re-roll Avatar
             </button>
          </div>

          <div className="card-professional p-6 space-y-6">
             <div>
               <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2 block">Liquidity (Credits)</label>
               <div className="relative">
                 <input
                   type="number"
                   min={calculatedMinPrice}
                   value={formData.price}
                   onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                   className="w-full rounded-xl bg-slate-50 border border-slate-200 px-5 py-3 font-bold text-slate-900 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600 transition-all"
                 />
                 <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400 uppercase tracking-widest pointer-events-none">CR</span>
               </div>
               <p className="mt-2 text-[10px] font-bold text-slate-400 uppercase tracking-tight">
                 Min Recommended: <span className="text-indigo-600">{calculatedMinPrice} CR</span>
               </p>
             </div>


             <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
               <div className="flex items-center gap-3">
                 <input
                   type="checkbox"
                   id="isPublic"
                   checked={formData.isPublic}
                   onChange={(e) => setFormData({ ...formData, isPublic: e.target.checked })}
                   className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                 />
                 <label htmlFor="isPublic" className="text-xs font-bold text-slate-700 uppercase tracking-tight cursor-pointer">Live Listing</label>
               </div>
               <div className="text-[10px] font-bold text-slate-400">MARKETPLACE</div>
             </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-14 btn-primary flex items-center justify-center gap-3 text-sm font-bold shadow-lg shadow-indigo-100"
          >
            {loading ? (
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              <>
                <Rocket className="h-5 w-5" />
                Initialize Soul
              </>
            )}
          </button>
        </aside>
      </form>
    </div>
  );
}
