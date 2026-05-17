import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Sparkles, Terminal, Shield, Save, ArrowLeft, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

export function EditAgent() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    systemPrompt: '',
    price: 0,
    tags: '',
    isPublic: true,
    avatarUrl: '',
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
    (formData.tools?.reduce((sum, tool) => sum + (TOOL_PRICES[tool] || 0), 0) || 0) +
    (SCHEDULE_PRICES[formData.scheduleInterval] || 0);


  useEffect(() => {
    const fetchAgent = async () => {
      if (!id || !user) return;
      try {
        const docRef = doc(db, 'agents', id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.creatorId !== user.uid) {
            alert("Not authorized");
            navigate('/');
            return;
          }
          setFormData({
            name: data.name,
            description: data.description,
            systemPrompt: data.systemPrompt,
            price: data.price,
            tags: data.tags.join(', '),
            isPublic: data.isPublic,
            avatarUrl: data.avatarUrl || '',
            tools: data.tools || [],
            outputFormat: data.outputFormat || 'markdown',
            scheduleInterval: data.scheduleInterval || 'none',
          });
        }
      } catch (error) {
        console.error("Error fetching agent:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAgent();
  }, [id, user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    if (formData.price < calculatedMinPrice) {
      alert(`Minimum price for these capabilities is ${calculatedMinPrice} CR. Please adjust your price.`);
      return;
    }

    setSaving(true);

    try {
      const docRef = doc(db, 'agents', id);
      await updateDoc(docRef, {
        name: formData.name,
        description: formData.description,
        systemPrompt: formData.systemPrompt,
        price: Number(formData.price),
        tags: formData.tags.split(',').map(t => t.trim()).filter(t => t),
        isPublic: formData.isPublic,
        tools: formData.tools,
        outputFormat: formData.outputFormat,
        scheduleInterval: formData.scheduleInterval,
        updatedAt: serverTimestamp(),
      });

      navigate(`/agent/${id}`);
    } catch (error) {
      console.error("Error updating agent:", error);
      alert("Failed to update agent.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="py-20 text-center">Loading forge state...</div>;

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-10 flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="btn-secondary p-2 min-w-0">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Modify Intelligence</h1>
          <p className="mt-1 text-slate-500 font-medium">Refining: {formData.name}</p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 flex flex-col gap-8">
          <div className="card-professional p-8 space-y-6">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2 block">Name</label>
              <input
                required
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-5 py-3.5 text-lg font-bold text-slate-900 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600 transition-all"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2 block">Description</label>
              <textarea
                required
                rows={3}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-5 py-3.5 text-sm font-medium text-slate-900 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600 transition-all"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
                <Terminal className="h-3 w-3" />
                Prompt Configuration
              </label>
              <textarea
                required
                rows={10}
                value={formData.systemPrompt}
                onChange={(e) => setFormData({ ...formData, systemPrompt: e.target.value })}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-5 py-3.5 font-mono text-xs leading-relaxed text-slate-900 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600 transition-all"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-slate-100">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-4 block">Advanced Capabilities</label>
                <div className="space-y-3">
                  <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-white transition-colors">
                    <input
                      type="checkbox"
                      checked={formData.tools?.includes('google_search')}
                      onChange={(e) => {
                        const newTools = e.target.checked 
                          ? [...(formData.tools || []), 'google_search']
                          : (formData.tools || []).filter(t => t !== 'google_search');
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
                {formData.scheduleInterval !== 'none' && (
                  <p className="mt-2 text-[9px] font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
                    +{SCHEDULE_PRICES[formData.scheduleInterval]} CR Persistent Cost
                  </p>
                )}
              </div>
            </div>

          </div>
        </div>

        <aside className="lg:col-span-4 space-y-6">
          <div className="card-professional p-6 flex flex-col items-center gap-4">
             <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block w-full text-center">Identity Visual</label>
             <div className="aspect-square w-32 overflow-hidden rounded-2xl bg-slate-50 border border-slate-100 shadow-inner">
               <img src={formData.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${formData.name}`} alt="" className="h-full w-full object-cover" />
             </div>
          </div>

          <div className="card-professional p-6 space-y-6">
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2 block">Access Price (CR)</label>
                <input
                  type="number"
                  min={calculatedMinPrice}
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white"
                />
                <p className="mt-2 text-[10px] font-bold text-slate-400 uppercase tracking-tight">
                  Min Recommended: <span className="text-indigo-600">{calculatedMinPrice} CR</span>
                </p>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isPublicEdit"
                    checked={formData.isPublic}
                    onChange={(e) => setFormData({ ...formData, isPublic: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                  />
                  <label htmlFor="isPublicEdit" className="text-[10px] font-bold text-slate-700 uppercase tracking-tight cursor-pointer">Public Node</label>
                </div>
                <Shield className="h-3 w-3 text-slate-300" />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full h-14 btn-primary flex items-center justify-center gap-2 text-sm font-bold shadow-md shadow-indigo-100"
          >
            {saving ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              <>
                <Save className="h-4 w-4" />
                Commit Changes
              </>
            )}
          </button>
        </aside>
      </form>
    </div>
  );
}
