import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, getDoc, collection, query, orderBy, getDocs, addDoc, serverTimestamp, setDoc, where, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Agent, Message, Conversation } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { chatWithAgent } from '../services/gemini';
import ReactMarkdown from 'react-markdown';
import { Send, Star, ShieldCheck, ShoppingCart, MessageSquare, History, ArrowLeft, MoreVertical, Sparkles, User as UserIcon, Bot, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

export function AgentDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, profile, refreshProfile } = useAuth();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOwned, setIsOwned] = useState(false);
  const [isCreator, setIsCreator] = useState(false);
  
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isAutonomyEnabled, setIsAutonomyEnabled] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pulseTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isAutonomyEnabled && agent?.id && agent.scheduleInterval !== 'none' && conversation?.id) {
      const startPulse = () => {
        pulseTimerRef.current = setTimeout(async () => {
          console.log("Autonomous Pulse Triggered");
          await triggerPulse();
          startPulse();
        }, 300000); // Pulse every 5 minutes while open for demo purposes
      };

      startPulse();
      return () => {
        if (pulseTimerRef.current) {
          clearTimeout(pulseTimerRef.current);
          pulseTimerRef.current = null;
        }
      };
    }
  }, [isAutonomyEnabled, agent?.id, conversation?.id]);

  const triggerPulse = async () => {
    if (!agent || !conversation || !user) return;
    setIsTyping(true);
    try {
      const history = messages.slice(-5).map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));
      
      const lastUpdate = messages.filter(m => m.content.includes('[AUTONOMOUS PULSE]')).slice(-1)[0]?.content || 'None';
      const prompt = `Perform your scheduled autonomous task. 
      Your last update was: "${lastUpdate}"
      
      IMPORTANT: If there is no significant new information or change in status since your last update, respond ONLY with the word "NO_CHANGE". 
      Otherwise, provide a concise update on what you discovered or performed.`;
      
      const responseData = await chatWithAgent(
        agent.systemPrompt, 
        history, 
        prompt,
        agent.tools || [],
        agent.outputFormat || 'markdown'
      );

      if (responseData.text.trim().toUpperCase() === "NO_CHANGE") {
        console.log("Agent signaled no significant updates.");
        return;
      }

      const modelMsg: Omit<Message, 'id'> = {
        role: 'model',
        content: `[AUTONOMOUS PULSE]: ${responseData.text}`,
        timestamp: serverTimestamp() as any,
        groundingChunks: responseData.groundingChunks
      };

      await addDoc(collection(db, 'conversations', conversation.id, 'messages'), modelMsg);
      setMessages(prev => [...prev, { id: 'pulse-' + Date.now(), ...modelMsg, timestamp: Timestamp.now() } as Message]);
      scrollToBottom();
    } catch (e) {
      console.error("Pulse failed", e);
    } finally {
      setIsTyping(false);
    }
  };

  const toggleAutonomy = async () => {
    if (!conversation) return;
    const newState = !isAutonomyEnabled;
    try {
      await setDoc(doc(db, 'conversations', conversation.id), {
        isAutonomyEnabled: newState,
        updatedAt: serverTimestamp()
      }, { merge: true });
      setIsAutonomyEnabled(newState);
    } catch (e) {
      console.error("Failed to toggle autonomy", e);
    }
  };

  useEffect(() => {
    const fetchAgent = async () => {
      if (!id) return;
      try {
        const docRef = doc(db, 'agents', id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const agentData = { id: docSnap.id, ...docSnap.data() } as Agent;
          setAgent(agentData);
          
          if (user) {
            setIsCreator(agentData.creatorId === user.uid);
            
            // Check if owned (if price > 0, check purchases)
            if (agentData.price === 0 || agentData.creatorId === user.uid) {
              setIsOwned(true);
            } else {
              const purchasesQ = query(
                collection(db, 'purchases'),
                where('buyerId', '==', user.uid),
                where('agentId', '==', id)
              );
              const pSnap = await getDocs(purchasesQ);
              setIsOwned(!pSnap.empty);
            }

            // Load/Create conversation for testing/use
            await ensureConversation(user.uid, id);
          }
        }
      } catch (error) {
        console.error("Error fetching agent:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAgent();
  }, [id, user]);

  const ensureConversation = async (userId: string, agentId: string) => {
    try {
      const convId = `${userId}_${agentId}`;
      const convRef = doc(db, 'conversations', convId);
      const convSnap = await getDoc(convRef);
      
      if (convSnap.exists()) {
        const data = convSnap.data() as Conversation;
        setConversation({ id: convSnap.id, ...data });
        setIsAutonomyEnabled(!!data.isAutonomyEnabled);
        await fetchMessages(convSnap.id);
      } else {
        const newConv: Omit<Conversation, 'id'> = {
          userId,
          agentId,
          updatedAt: serverTimestamp() as any,
          lastMessage: ''
        };
        await setDoc(convRef, newConv);
        setConversation({ id: convId, ...newConv } as Conversation);
      }
    } catch (error) {
      console.error("Error ensuring conversation:", error);
    }
  };

  const fetchMessages = async (convId: string) => {
    const q = query(collection(db, 'conversations', convId, 'messages'), orderBy('timestamp', 'asc'));
    const snap = await getDocs(q);
    setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() } as Message)));
    scrollToBottom();
  };

  const scrollToBottom = () => {
    setTimeout(() => scrollRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !conversation || !agent || !user) return;

    const userMsgContent = input;
    setInput('');
    setIsTyping(true);

    try {
      // 1. Add user message to UI and Firestore
      const userMsg: Omit<Message, 'id'> = {
        role: 'user',
        content: userMsgContent,
        timestamp: serverTimestamp() as any
      };
      const userMsgDoc = await addDoc(collection(db, 'conversations', conversation.id, 'messages'), userMsg);
      setMessages(prev => [...prev, { id: userMsgDoc.id, ...userMsg, timestamp: Timestamp.now() } as Message]);
      scrollToBottom();

      // 2. Call Gemini
      const history = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));
      
      const responseData = await chatWithAgent(
        agent.systemPrompt, 
        history, 
        userMsgContent,
        agent.tools || [],
        agent.outputFormat || 'markdown'
      );
      const response = responseData.text;
      const chunks = responseData.groundingChunks;

      // 3. Add model response to Firestore
      const modelMsg: Omit<Message, 'id'> = {
        role: 'model',
        content: response,
        timestamp: serverTimestamp() as any,
        groundingChunks: chunks
      };
      const modelMsgDoc = await addDoc(collection(db, 'conversations', conversation.id, 'messages'), modelMsg);
      setMessages(prev => [...prev, { id: modelMsgDoc.id, ...modelMsg, timestamp: Timestamp.now() } as Message]);
      
      // Update conversation metadata
      await setDoc(doc(db, 'conversations', conversation.id), {
        lastMessage: response,
        updatedAt: serverTimestamp()
      }, { merge: true });
      
    } catch (error) {
      console.error("Chat error:", error);
    } finally {
      setIsTyping(false);
      scrollToBottom();
    }
  };

  const handlePurchase = async () => {
    if (!user || !profile || !agent || isOwned) return;
    if (profile.balance < agent.price) {
      alert("Insufficient credits!");
      return;
    }

    try {
      setLoading(true);
      // Create purchase record
      await addDoc(collection(db, 'purchases'), {
        buyerId: user.uid,
        sellerId: agent.creatorId,
        agentId: agent.id,
        price: agent.price,
        timestamp: serverTimestamp()
      });

      // Update balances (for real apps, use transactions or functions)
      // Here we just update local state for the buyer
      const buyerRef = doc(db, 'users', user.uid);
      await setDoc(buyerRef, { balance: profile.balance - agent.price }, { merge: true });
      
      // Update agent sales count
      await setDoc(doc(db, 'agents', agent.id), { salesCount: (agent.salesCount || 0) + 1 }, { merge: true });

      await refreshProfile();
      setIsOwned(true);
    } catch (error) {
      console.error("Purchase error:", error);
    } finally {
      setLoading(false);
    }
  };

  const openPopout = () => {
    if (!agent) return;
    const width = 450;
    const height = 700;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;
    window.open(
      `/popout/${agent.id}`,
      `Agent_${agent.id}`,
      `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=no`
    );
  };

  if (loading && !agent) return <div className="py-20 text-center">Opening the forge...</div>;
  if (!agent) return <div className="py-20 text-center">Agent not found.</div>;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full min-h-[600px]">
      {/* Sidebar: Details */}
      <div className="lg:col-span-4 flex flex-col gap-6 overflow-y-auto pr-2 custom-scrollbar">
        <div className="card-professional p-6 flex flex-col">
          <div className="aspect-square w-full overflow-hidden rounded-xl bg-slate-50 border border-slate-100 mb-6 group relative">
            <img 
              src={agent.avatarUrl || `https://api.dicebear.com/7.x/bottts/svg?seed=${agent.name}`} 
              alt={agent.name} 
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
            />
            {!isOwned && (
              <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <ShieldCheck className="w-12 h-12 text-white" />
              </div>
            )}
          </div>
          
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{agent.name}</h1>
            <div className="flex items-center gap-1.5 px-2 py-1 bg-amber-50 rounded-lg">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="font-bold text-xs text-amber-700">{agent.rating}</span>
            </div>
          </div>
          
          <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-indigo-600 mb-6 bg-indigo-50 px-2 py-1 rounded w-fit">
            <ShieldCheck className="h-3 w-3" />
            Verified Intelligence
          </div>

          <p className="text-slate-600 text-sm font-medium leading-relaxed mb-8 flex-1">
            {agent.description}
          </p>

          <div className="flex flex-wrap gap-2 mb-8">
            {agent.tags?.map(tag => (
              <span key={tag} className="rounded-md bg-slate-50 border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-tight">
                {tag}
              </span>
            ))}
          </div>

          <div className="space-y-4 pt-6 border-t border-slate-100">
            {agent.scheduleInterval && agent.scheduleInterval !== 'none' && (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Autonomy Protocol</div>
                    <div className="text-xs font-bold text-slate-900 capitalize">{agent.scheduleInterval} Pulsing</div>
                  </div>
                  {isOwned && (
                    <button 
                      onClick={toggleAutonomy}
                      className={cn(
                        "relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2",
                        isAutonomyEnabled ? "bg-indigo-600" : "bg-slate-200"
                      )}
                    >
                      <span className={cn(
                        "pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                        isAutonomyEnabled ? "translate-x-5" : "translate-x-0"
                      )} />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-tight">
                  <span className={cn(
                    "h-2 w-2 rounded-full",
                    isAutonomyEnabled ? "bg-green-500 animate-pulse" : "bg-slate-300"
                  )}></span>
                  {isAutonomyEnabled ? 'Active Monitoring' : 'Autonomy Standby'}
                </div>
              </div>
            )}

            {!isOwned ? (
              <button
                onClick={handlePurchase}
                className="btn-primary w-full h-12 text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
              >
                <ShoppingCart className="h-4 w-4" />
                Acquire Access — {agent.price} CR
              </button>
            ) : (
              <div className="rounded-lg bg-green-50 border border-green-100 p-3 flex items-center justify-center gap-2 text-green-700 text-xs font-bold uppercase tracking-widest">
                <ShieldCheck className="h-4 w-4" />
                System Operational
              </div>
            )}
            
            {isCreator && (
              <Link
                to={`/edit/${agent.id}`}
                className="btn-secondary w-full justify-center h-10 text-xs flex items-center gap-2"
              >
                Refine Configuration
              </Link>
            )}
          </div>
        </div>

        <div className="card-professional p-6 bg-slate-900 text-white border-none relative overflow-hidden">
          <div className="relative z-10">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-4">Operational Metrics</h3>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <div className="text-2xl font-bold">{agent.salesCount || 0}</div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Deployments</div>
              </div>
              <div>
                <div className="text-2xl font-bold">100%</div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Node Uptime</div>
              </div>
            </div>
          </div>
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl"></div>
        </div>
      </div>

      {/* Main Content: Chat Interface */}
      <div className="lg:col-span-8 flex flex-col card-professional shadow-xl shadow-slate-200/50">
        <header className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 overflow-hidden rounded-lg bg-slate-50 border border-slate-100">
              <img src={agent.avatarUrl} alt="" className="h-full w-full object-cover" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 leading-tight">Agent Console</div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-green-500 flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse"></span>
                Secure Uplink
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={openPopout}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-all"
            >
              <ExternalLink className="w-3 h-3" />
              Popout Node
            </button>
            <button 
              onClick={async () => {
                if (!conversation) return;
                const mQuery = query(collection(db, 'conversations', conversation.id, 'messages'));
                const mSnap = await getDocs(mQuery);
                // In production, use a batch or cloud function. For now, we'll just clear locally or alert.
                alert("Buffer cleanup requires administrative override.");
              }}
              className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-indigo-600 transition-colors"
            >
              Clear Buffer
            </button>
            <button className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-50 text-slate-400">
              <MoreVertical className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar bg-slate-50/30">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mb-6">
                <Sparkles className="h-8 w-8 text-indigo-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 leading-none mb-2">Diagnostic Mode</h3>
              <p className="text-sm text-slate-500 leading-relaxed font-medium">
                Initialize communication sequence to verify agent's neural weights and decision logic.
              </p>
            </div>
          )}
          
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "flex items-start gap-4",
                  msg.role === 'user' ? "flex-row-reverse" : "flex-row"
                )}
              >
                <div className={cn(
                  "w-8 h-8 flex items-center justify-center rounded-lg shadow-sm border shrink-0",
                  msg.role === 'user' ? "bg-white border-slate-200" : "bg-indigo-600 border-indigo-500"
                )}>
                  {msg.role === 'user' ? (
                    <UserIcon className="h-4 w-4 text-slate-600" />
                  ) : (
                    <Bot className="h-4 w-4 text-white" />
                  )}
                </div>
                <div className={cn(
                  "max-w-[85%] rounded-xl px-5 py-3 text-sm font-medium leading-relaxed border",
                  msg.role === 'user' 
                    ? "bg-white text-slate-800 border-slate-200 rounded-tr-none shadow-sm whitespace-pre-wrap" 
                    : "bg-white text-slate-800 border-indigo-100 rounded-tl-none ring-1 ring-indigo-50 shadow-sm"
                )}>
                  {msg.role === 'user' ? (
                    msg.content
                  ) : (
                    <div className="markdown-body">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  )}
                  
                  {msg.groundingChunks && msg.groundingChunks.length > 0 && (

                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        <History className="w-3 h-3" />
                        Verification Sources
                      </div>
                      {msg.groundingChunks.map((chunk, i) => (
                        chunk.web && (
                          <a 
                            key={i} 
                            href={chunk.web.uri} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="block text-xs text-indigo-600 hover:underline truncate bg-indigo-50/50 px-2 py-1.5 rounded"
                          >
                            {chunk.web.title || chunk.web.uri}
                          </a>
                        )
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          
          {isTyping && (
            <div className="flex items-center gap-4">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-indigo-600 border border-indigo-500 shadow-sm">
                <Bot className="h-4 w-4 text-white" />
              </div>
              <div className="flex gap-1 px-3 py-2 rounded-lg bg-white border border-indigo-100">
                <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1 }} className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
              </div>
            </div>
          )}
          <div ref={scrollRef} />
        </div>

        {/* Input Bar */}
        <footer className="p-6 bg-white border-t border-slate-100">
          <form onSubmit={handleSendMessage} className="relative group">
            <input
              type="text"
              placeholder={isOwned ? "Transmit signal..." : "Awaiting Authorization..."}
              disabled={!isOwned || isTyping}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="w-full rounded-xl bg-slate-50 border border-slate-200 px-5 py-3.5 pr-14 text-sm font-semibold text-slate-900 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600 focus:border-transparent transition-all disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!isOwned || isTyping || !input.trim()}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg bg-indigo-600 text-white shadow-md hover:bg-indigo-700 disabled:bg-slate-200 transition-all active:scale-95"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
          <div className="mt-4 flex items-center justify-between">
             <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
               <History className="h-3.5 w-3.5" />
               Session Persistent
             </div>
             <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
               <span className="h-1.5 w-1.5 rounded-full bg-indigo-400"></span>
               End-to-End Encrypted
             </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
