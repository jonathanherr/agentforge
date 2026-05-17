import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { MessageSquare, Plus, ShoppingBag, User, Sparkles, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export function Layout() {
  const { user, profile, signIn, logout } = useAuth();
  const location = useLocation();

  const navItems = [
    { name: 'Dashboard', path: '/', icon: ShoppingBag },
    { name: 'My Agents', path: '/my-agents', icon: LayoutDashboard },
    { name: 'Forge Agent', path: '/create', icon: Plus },
    { name: 'Profile', path: '/profile', icon: User },
  ];

  return (
    <div className="flex h-screen w-full bg-slate-50 font-sans text-slate-900 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 flex flex-col shrink-0">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-8 h-8 bg-indigo-500 rounded flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-xl text-white tracking-tight">AgentForge</span>
          </div>
          
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-lg transition-colors font-medium text-sm",
                    isActive 
                      ? "bg-indigo-600 text-white" 
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>
        
        {user && (
          <div className="mt-auto p-6 border-t border-slate-800">
            <div className="bg-slate-800 rounded-lg p-4">
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Available Credits</p>
              <p className="text-xl font-bold text-white">{profile?.balance}</p>
              <div className="w-full bg-slate-700 h-1 rounded-full mt-3 overflow-hidden">
                <div className="bg-indigo-400 h-full w-[100%] shadow-[0_0_8px_rgba(129,140,248,0.5)]"></div>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-slate-700">
              {navItems.find(i => i.path === location.pathname)?.name || 'Agent Details'}
            </h2>
            <span className="px-2 py-1 bg-green-100 text-green-700 text-[10px] font-bold rounded uppercase tracking-wider">
              Forge Live
            </span>
          </div>
          
          <div className="flex items-center gap-4">
            <Link to="/create" className="btn-primary flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Build New Agent
            </Link>
            
            {user ? (
              <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-bold text-slate-900 leading-none">{profile?.displayName}</p>
                  <p className="text-[10px] text-slate-500 mt-1 uppercase font-bold tracking-tight">Active Plan</p>
                </div>
                <Link to="/profile">
                  <img
                    src={profile?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${profile?.displayName}`}
                    alt="Profile"
                    className="w-10 h-10 rounded-full border border-slate-200 bg-slate-100 hover:opacity-80 transition-opacity"
                  />
                </Link>
              </div>
            ) : (
              <button onClick={signIn} className="text-sm font-bold text-indigo-600 hover:text-indigo-700">
                Sign In
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Container */}
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
