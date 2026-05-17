/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route, Link, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Marketplace } from './pages/Marketplace';
import { MyAgents } from './pages/MyAgents';
import { CreateAgent } from './pages/CreateAgent';
import { EditAgent } from './pages/EditAgent';
import { AgentDetail } from './pages/AgentDetail';
import { AgentPopout } from './pages/AgentPopout';
import { UserProfilePage } from './pages/UserProfile';
import { Layout } from './components/Layout';
import { MessageSquare, Plus, ShoppingBag, User } from 'lucide-react';

function AppRoutes() {
  const { user, profile, loading, signIn } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent shadow-sm"></div>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Marketplace />} />
        <Route path="my-agents" element={<MyAgents />} />
        <Route path="create" element={<CreateAgent />} />
        <Route path="edit/:id" element={<EditAgent />} />
        <Route path="agent/:id" element={<AgentDetail />} />
        <Route path="profile" element={<UserProfilePage />} />
      </Route>
      <Route path="/popout/:id" element={<AgentPopout />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}
