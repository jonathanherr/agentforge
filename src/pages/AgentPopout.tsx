import React, { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { doc, getDoc, collection, query, orderBy, getDocs, addDoc, serverTimestamp, Timestamp, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Agent, Message, Conversation } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { chatWithAgent } from '../services/gemini';
import ReactMarkdown from 'react-markdown';
import { Send, Bot, User as UserIcon, Sparkles, ShieldCheck, Pause, Play } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

export function AgentPopout() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading, signIn } = useAuth();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pulseTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Use a ref to track if we've already fetched to avoid double triggers
  const initialFetchDone = useRef(false);

  useEffect(() => {
    if (agent?.id && agent.scheduleInterval !== 'none' && conversation?.id && conversation.isAutonomyEnabled) {
      const startPulse = () => {
        pulseTimerRef.current = setTimeout(async () => {
          await triggerPulse();
          startPulse();
        }, 300000); // 5m pulse for demo
      };
      startPulse();
      return () => {
        if (pulseTimerRef.current) {
          clearTimeout(pulseTimerRef.current);
          pulseTimerRef.current = null;
        }
      };
    }
  }, [agent?.id, conversation?.id, conversation?.isAutonomyEnabled]);

  const triggerPulse = async () => {
    if (!agent || !conversation || !user) return;
    setIsTyping(true);
    try {
      const history = messages.slice(-5).map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));
      
      const lastUpdate = messages.filter(m => m.content.includes('[AUTONOMOUS PULSE]')).slice(-1)[0]?.content || 'None';
      const prompt = `Perform your scheduled autonomous task. Last update: "${lastUpdate}". If no significant change, respond ONLY "NO_CHANGE".`;
      
      const responseData = await chatWithAgent(agent.systemPrompt, history, prompt, agent.tools || [], agent.outputFormat || 'markdown');
      if (responseData.text.trim().toUpperCase() === "NO_CHANGE") return;

      const modelMsg: Omit<Message, 'id'> = {
        role: 'model',
        content: `[AUTONOMOUS PULSE]: ${responseData.text}`,
        timestamp: serverTimestamp() as any,
        groundingChunks: responseData.groundingChunks
      };
      await addDoc(collection(db, 'conversations', conversation.id, 'messages'), modelMsg);
    } catch (e) {
      console.error(e);
    } finally {
      setIsTyping(false);
    }
  };

  useEffect(() => {
    if (!user || !id || initialFetchDone.current) return;

    let unsubscribeMessages: (() => void) | null = null;
    let unsubscribeConv: (() => void) | null = null;
    initialFetchDone.current = true;

    const fetchInitialData = async () => {
      try {
        const agentDoc = await getDoc(doc(db, 'agents', id));
        if (agentDoc.exists()) {
          setAgent({ id: agentDoc.id, ...agentDoc.data() } as Agent);
        } else {
          setError("Agent not found.");
          return;
        }

        const convId = `${user.uid}_${id}`;
        const convRef = doc(db, 'conversations', convId);
        
        // Listen to conversation changes (for autonomy state)
        unsubscribeConv = onSnapshot(convRef, (snap) => {
          if (snap.exists()) {
            setConversation({ id: snap.id, ...snap.data() } as Conversation);
          } else {
            setError("Neural link not established. Open in main dashboard first.");
          }
        });

        const q = query(collection(db, 'conversations', convId, 'messages'), orderBy('timestamp', 'asc'));
        unsubscribeMessages = onSnapshot(q, (snap) => {
          setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() } as Message)));
          scrollToBottom();
        }, (err) => {
          console.error("Message sync error:", err);
          setError("Failed to sync neural link.");
        });
      } catch (e) {
        console.error("Popout sync failed", e);
        setError("Synchronization failed.");
      }
    };

    fetchInitialData();

    return () => {
      if (unsubscribeMessages) unsubscribeMessages();
      if (unsubscribeConv) unsubscribeConv();
    };
  }, [id, user]);

  const toggleAutonomy = async () => {
    if (!conversation) return;
    const newState = !conversation.isAutonomyEnabled;
    try {
      await setDoc(doc(db, 'conversations', conversation.id), {
        isAutonomyEnabled: newState,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (e) {
      console.error("Failed to toggle autonomy", e);
    }
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !agent || !conversation || !user) return;

    const userMsgContent = input;
    setInput('');
    setIsTyping(true);

    try {
      const userMsg: Omit<Message, 'id'> = {
        role: 'user',
        content: userMsgContent,
        timestamp: serverTimestamp() as any
      };
      await addDoc(collection(db, 'conversations', conversation.id, 'messages'), userMsg);
      
      const history = messages.slice(-10).map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));
      
      const response = await chatWithAgent(
        agent.systemPrompt, 
        history, 
        userMsgContent,
        agent.tools || [],
        agent.outputFormat || 'markdown'
      );

      const modelMsg: Omit<Message, 'id'> = {
        role: 'model',
        content: response.text,
        timestamp: serverTimestamp() as any,
        groundingChunks: response.groundingChunks
      };
      await addDoc(collection(db, 'conversations', conversation.id, 'messages'), modelMsg);
      
      await setDoc(doc(db, 'conversations', conversation.id), {
        lastMessage: response.text.substring(0, 100),
        updatedAt: serverTimestamp()
      }, { merge: true });

    } catch (e) {
      console.error(e);
    } finally {
      setIsTyping(false);
    }
  };

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 p-8 text-center text-slate-400">
        <div className="space-y-4">
          <ShieldCheck className="w-12 h-12 text-red-500 mx-auto" />
          <p className="text-[10px] font-bold uppercase tracking-widest">{error}</p>
          <button 
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 p-8 text-center">
        <div className="space-y-4">
          <Bot className="w-12 h-12 text-indigo-500 mx-auto animate-pulse" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Verifying Identity...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 p-8 text-center">
        <div className="space-y-4">
          <ShieldCheck className="w-12 h-12 text-red-500 mx-auto" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Unauthorized Access</p>
          <p className="text-xs text-slate-500 mb-4">Please sign in to access this node.</p>
          <button 
            onClick={() => signIn()}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold w-full"
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 p-8 text-center text-slate-400 font-bold uppercase tracking-widest text-[10px] animate-pulse">
        Initializing Neural Link...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-100 overflow-hidden">
      <header className="p-3 border-b border-white/5 flex items-center gap-3 bg-slate-900/50 backdrop-blur-xl">
        <div className="relative">
          <div className="h-8 w-8 rounded-lg overflow-hidden border border-white/10">
            <img src={agent.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${agent.name}`} className="h-full w-full object-cover" />
          </div>
          <div className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 bg-green-500 rounded-full border-2 border-slate-900"></div>
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-xs font-bold truncate leading-none mb-0.5">{agent.name}</h1>
          <p className="text-[10px] text-slate-500 truncate uppercase tracking-widest font-black">
            {conversation?.isAutonomyEnabled ? 'Node Active' : 'Node Paused'}
          </p>
        </div>
        {agent.scheduleInterval && agent.scheduleInterval !== 'none' && (
          <button 
            onClick={toggleAutonomy}
            className={cn(
              "p-2 rounded-lg transition-all active:scale-90",
              conversation?.isAutonomyEnabled 
                ? "bg-amber-500/10 text-amber-500 hover:bg-amber-500/20" 
                : "bg-green-500/10 text-green-500 hover:bg-green-500/20"
            )}
            title={conversation?.isAutonomyEnabled ? "Pause Autonomous Pulse" : "Resume Autonomous Pulse"}
          >
            {conversation?.isAutonomyEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {messages.map((msg, idx) => (
          <div key={msg.id || idx} className={cn(
            "flex gap-2 max-w-[90%]",
            msg.role === 'user' ? "ml-auto flex-row-reverse" : "mr-auto"
          )}>
            <div className={cn(
              "p-3 rounded-xl text-xs leading-relaxed border shadow-sm",
              msg.role === 'user' 
                ? "bg-indigo-600 border-indigo-500 text-white rounded-tr-none" 
                : "bg-slate-900 border-white/5 text-slate-200 rounded-tl-none"
            )}>
              <div className="markdown-body p-0 text-[11px] leading-relaxed">
                <ReactMarkdown>
                  {msg.content}
                </ReactMarkdown>
              </div>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex gap-2 mr-auto">
            <div className="bg-slate-900 border border-white/5 p-3 rounded-xl rounded-tl-none flex gap-1">
              <span className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce"></span>
              <span className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.2s]"></span>
              <span className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.4s]"></span>
            </div>
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      <form onSubmit={handleSendMessage} className="p-3 bg-slate-900/80 border-t border-white/5">
        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Relay message..."
            className="w-full bg-slate-800/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:ring-1 focus:ring-indigo-500 transition-all font-medium pr-10"
          />
          <button
            type="submit"
            disabled={!input.trim() || isTyping}
            className="absolute right-1 top-1 h-6 w-8 flex items-center justify-center bg-indigo-600 rounded text-white active:scale-90 transition-all disabled:opacity-50"
          >
            <Send className="h-3 w-3" />
          </button>
        </div>
      </form>
    </div>
  );
}
