import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy, getDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Agent, Purchase } from '../types';
import { Link } from 'react-router-dom';
import { Plus, SlidersHorizontal, Package, ArrowRight, Star, ShieldCheck, MessageSquare } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

export function MyAgents() {
  const { user } = useAuth();
  const [createdAgents, setCreatedAgents] = useState<Agent[]>([]);
  const [purchasedAgents, setPurchasedAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'creations' | 'deployments'>('deployments');

  useEffect(() => {
    const fetchAllData = async () => {
      if (!user) return;
      try {
        setLoading(true);
        // 1. Fetch created agents
        const creationsQ = query(
          collection(db, 'agents'),
          where('creatorId', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
        const creationsSnap = await getDocs(creationsQ);
        setCreatedAgents(creationsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Agent)));

        // 2. Fetch purchased agents
        const purchasesQ = query(
          collection(db, 'purchases'),
          where('buyerId', '==', user.uid),
          orderBy('timestamp', 'desc')
        );
        const purchasesSnap = await getDocs(purchasesQ);
        const purchaseData = purchasesSnap.docs.map(doc => doc.data() as Purchase);
        
        const purchasedAgentsList: Agent[] = [];
        for (const purchase of purchaseData) {
          if (creationsSnap.docs.some(d => d.id === purchase.agentId)) continue; // Skip if also creator
          const agentRef = doc(db, 'agents', purchase.agentId);
          const agentSnap = await getDoc(agentRef);
          if (agentSnap.exists()) {
            purchasedAgentsList.push({ id: agentSnap.id, ...agentSnap.data() } as Agent);
          }
        }
        setPurchasedAgents(purchasedAgentsList);
      } catch (error) {
        console.error("Error fetching my data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAllData();
  }, [user]);

  if (!user) return <div className="py-20 text-center font-bold text-slate-500 uppercase tracking-widest text-xs">Sign in to access your Forge.</div>;

  const currentAgents = activeTab === 'creations' ? createdAgents : purchasedAgents;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Your Forge</h1>
          <p className="mt-1 text-slate-500 font-medium">Manage and monitor your specialized intelligence nodes.</p>
        </div>
        <Link
          to="/create"
          className="btn-primary flex items-center gap-2 h-11"
        >
          <Plus className="h-4 w-4" />
          Forge New Agent
        </Link>
      </header>

      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('deployments')}
          className={cn(
            "px-6 py-3 text-xs font-bold uppercase tracking-widest transition-all relative",
            activeTab === 'deployments' ? "text-indigo-600" : "text-slate-400 hover:text-slate-600"
          )}
        >
          Active Deployments
          {activeTab === 'deployments' && <motion.div layoutId="tab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />}
        </button>
        <button
          onClick={() => setActiveTab('creations')}
          className={cn(
            "px-6 py-3 text-xs font-bold uppercase tracking-widest transition-all relative",
            activeTab === 'creations' ? "text-indigo-600" : "text-slate-400 hover:text-slate-600"
          )}
        >
          My Creations
          {activeTab === 'creations' && <motion.div layoutId="tab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />}
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-64 animate-pulse bg-white border border-slate-200 rounded-xl" />
          ))}
        </div>
      ) : currentAgents.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {currentAgents.map(agent => (
            <motion.div
              key={agent.id}
              whileHover={{ y: -4 }}
              className="card-professional flex flex-col group p-6"
            >
              <div className="flex items-start justify-between mb-6">
                <div className="h-14 w-14 overflow-hidden rounded-xl bg-slate-50 border border-slate-100">
                  <img src={agent.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${agent.name}`} alt="" className="h-full w-full object-cover" />
                </div>
                {activeTab === 'creations' ? (
                  <div className={cn(
                    "rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest border",
                    agent.isPublic 
                      ? "bg-green-50 text-green-700 border-green-100" 
                      : "bg-slate-50 text-slate-500 border-slate-200"
                  )}>
                    {agent.isPublic ? 'Live' : 'Draft'}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-amber-50 rounded-lg border border-amber-100">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    <span className="font-bold text-[10px] text-amber-700">{agent.rating}</span>
                  </div>
                )}
              </div>

              <h3 className="text-lg font-bold text-slate-900 mb-1">{agent.name}</h3>
              <p className="text-slate-500 text-sm font-medium line-clamp-2 mb-8 leading-relaxed italic">
                {agent.description}
              </p>

              <div className="mt-auto grid grid-cols-2 gap-4 pt-6 border-t border-slate-100">
                {activeTab === 'creations' ? (
                  <>
                    <div>
                      <div className="text-lg font-bold text-slate-900 leading-tight">{agent.salesCount}</div>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total Sales</div>
                    </div>
                    <div>
                      <div className="text-lg font-bold text-indigo-600 leading-tight">{agent.price} CR</div>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Listed Price</div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <div className="text-lg font-bold text-slate-900 leading-tight">Secure</div>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Connection</div>
                    </div>
                    <div>
                      <div className="text-lg font-bold text-green-600 leading-tight">Ready</div>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Status</div>
                    </div>
                  </>
                )}
              </div>
              
              <Link 
                to={`/agent/${agent.id}`} 
                className="mt-6 btn-primary text-xs w-full justify-center h-10 flex items-center gap-2 group-hover:shadow-lg transition-all"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Access Intelligence
              </Link>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="card-professional py-24 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-6 border border-slate-100">
            <Package className="h-8 w-8 text-slate-300" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">The forge is silent</h3>
          <p className="mt-2 text-slate-500 max-w-xs px-4 text-sm font-medium">
            You haven't forged any agents yet. Start by crafting your first specialized AI.
          </p>
          <Link
            to="/create"
            className="mt-8 btn-primary flex items-center gap-2"
          >
            Start Forging
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}


