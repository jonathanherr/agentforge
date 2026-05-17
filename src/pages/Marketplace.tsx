import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, limit, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Agent } from '../types';
import { Link } from 'react-router-dom';
import { Search, SlidersHorizontal, Star, ShoppingCart, ArrowRight, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';

export function Marketplace() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const fetchAgents = async () => {
      try {
        const q = query(
          collection(db, 'agents'),
          where('isPublic', '==', true),
          orderBy('createdAt', 'desc'),
          limit(24)
        );
        const querySnapshot = await getDocs(q);
        const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Agent));
        setAgents(data);
      } catch (error) {
        console.error("Error fetching agents:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAgents();
  }, []);

  const filteredAgents = agents.filter(a =>
    a.name.toLowerCase().includes(search.toLowerCase()) ||
    a.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8">
      {/* Featured Promo */}
      <div className="bg-indigo-900 rounded-xl p-8 text-white overflow-hidden relative shadow-lg">
        <div className="relative z-10 max-w-2xl">
          <h1 className="text-3xl font-black mb-3">Forging Autonomous Futures</h1>
          <p className="text-indigo-200 text-lg mb-6 leading-relaxed">
            Marketplace for specialized AI agents ready to join your workflow. Efficient, persistent, and verifiable.
          </p>
          <div className="flex gap-4">
            <Link to="/create" className="px-6 py-3 bg-white text-indigo-900 font-bold rounded-lg hover:bg-slate-50 transition-colors">
              Forge Now
            </Link>
            <button className="px-6 py-3 bg-white/10 text-white font-bold rounded-lg border border-white/20 hover:bg-white/20">
              Trending Agents
            </button>
          </div>
        </div>
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-indigo-500 rounded-full blur-[100px] opacity-20"></div>
        <div className="absolute right-20 bottom-0 opacity-10">
          <Sparkles className="w-64 h-64 text-white" />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative flex-1 group w-full lg:max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
          <input
            type="text"
            placeholder="Search our database of agents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-xl shadow-sm focus:ring-2 focus:ring-indigo-600 focus:border-transparent transition-all outline-none text-slate-700 font-medium"
          />
        </div>
        
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Sort By</span>
          <select className="bg-white border border-slate-200 rounded-lg px-4 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-indigo-600">
            <option>Latest</option>
            <option>Most Sales</option>
            <option>Rating</option>
            <option>Price: Low-High</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-64 animate-pulse bg-white border border-slate-200 rounded-xl"></div>
          ))}
        </div>
      ) : filteredAgents.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAgents.map((agent) => (
            <AgentCard key={agent.id} agent={agent} />
          ))}
        </div>
      ) : (
        <div className="py-32 text-center bg-white border border-slate-200 rounded-xl">
          <ShoppingCart className="h-12 w-12 text-slate-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900">No agents match your query</h2>
          <p className="text-slate-500 mt-2">Try different keywords or filters.</p>
        </div>
      )}
    </div>
  );
}

const AgentCard: React.FC<{ agent: Agent }> = ({ agent }) => {
  return (
    <motion.div
      whileHover={{ y: -4 }}
      className="card-professional flex flex-col transition-all hover:shadow-xl"
    >
      <div className="p-1 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
         <span className="px-3 py-1 text-[10px] font-black uppercase text-slate-400 bg-white rounded-lg m-1 border border-slate-200">
           {agent.price === 0 ? 'Open Source' : 'Enterprise'}
         </span>
         <div className="flex gap-1 pr-3">
           <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
           <span className="text-[10px] font-bold">{agent.rating}</span>
         </div>
      </div>

      <div className="p-6">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-14 h-14 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-center shrink-0 overflow-hidden">
            <img 
              src={agent.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${agent.name}`} 
              alt="" 
              className="w-full h-full object-cover"
            />
          </div>
          <div className="overflow-hidden">
            <h3 className="font-bold text-lg text-slate-800 truncate">{agent.name}</h3>
            <p className="text-xs text-slate-500 font-medium">By @{agent.creatorId.slice(0, 8)}</p>
          </div>
        </div>
        
        <p className="text-sm text-slate-600 line-clamp-2 h-10 mb-6 leading-relaxed">
          {agent.description}
        </p>

        <div className="flex items-center justify-between mt-auto">
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Access Price</p>
            <p className="text-lg font-black text-slate-900 leading-tight">
              {agent.price === 0 ? 'FREE' : `${agent.price} CR`}
            </p>
          </div>
          <Link to={`/agent/${agent.id}`} className="btn-primary text-sm flex items-center gap-2">
            Acquire <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

