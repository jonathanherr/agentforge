import { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  bio?: string;
  photoURL?: string;
  balance: number;
  role: 'user' | 'admin';
}

export interface Agent {
  id: string;
  creatorId: string;
  name: string;
  description: string;
  systemPrompt: string;
  price: number;
  avatarUrl?: string;
  tags: string[];
  createdAt: Timestamp;
  salesCount: number;
  rating: number;
  isPublic: boolean;
  tools?: string[];
  outputFormat?: 'markdown' | 'json' | 'table' | 'plain_text';
  scheduleInterval?: 'none' | 'hourly' | 'daily';
  lastAutomatedRun?: Timestamp;
}

export interface Conversation {
  id: string;
  userId: string;
  agentId: string;
  lastMessage?: string;
  updatedAt: Timestamp;
  isAutonomyEnabled?: boolean;
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: Timestamp;
  groundingChunks?: any[];
}

export interface Purchase {
  id: string;
  buyerId: string;
  sellerId: string;
  agentId: string;
  price: number;
  timestamp: Timestamp;
}
