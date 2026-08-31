/**
 * App.jsx
 * -------
 * Routing. Everything except /login sits behind ProtectedRoute, and the
 * Developer role is redirected to the simplified "My Work" screen.
 */
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import SprintRiskDetail from './pages/SprintRiskDetail';
import TaskPrioritization from './pages/TaskPrioritization';
import WorkloadDashboard from './pages/WorkloadDashboard';
import Projects from './pages/Projects';
import Sprints from './pages/Sprints';
import Tasks from './pages/Tasks';
import Reports from './pages/Reports';
import Team from './pages/Team';
import DeveloperView from './pages/DeveloperView';

/**
 * Blocks a route unless the user is logged in. `managerOnly` additionally
 * keeps Developers out and sends them to their own screen — the backend
 * enforces the same rules, this is just so the UI never shows a dead end.
 */
function ProtectedRoute({ children, managerOnly = false }) {
  const { isAuthenticated, isManager } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (managerOnly && !isManager) return <Navigate to="/my-work" replace />;
  return children;
}

export default function App() {
  const { isAuthenticated, isDeveloper } = useAuth();
  const home = isDeveloper ? '/my-work' : '/dashboard';

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to={home} replace /> : <Login />} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        {/* Project Manager / Admin screens */}
        <Route path="/dashboard" element={<ProtectedRoute managerOnly><Dashboard /></ProtectedRoute>} />
        <Route path="/projects" element={<ProtectedRoute managerOnly><Projects /></ProtectedRoute>} />
        <Route path="/sprints" element={<ProtectedRoute managerOnly><Sprints /></ProtectedRoute>} />
        <Route path="/sprints/:id" element={<ProtectedRoute managerOnly><SprintRiskDetail /></ProtectedRoute>} />
        <Route path="/sprints/:id/priorities" element={<ProtectedRoute managerOnly><TaskPrioritization /></ProtectedRoute>} />
        <Route path="/tasks" element={<ProtectedRoute managerOnly><Tasks /></ProtectedRoute>} />
        <Route path="/workload" element={<ProtectedRoute managerOnly><WorkloadDashboard /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute managerOnly><Reports /></ProtectedRoute>} />
        <Route path="/team" element={<ProtectedRoute managerOnly><Team /></ProtectedRoute>} />

        {/* Developer screen */}
        <Route path="/my-work" element={<DeveloperView />} />
      </Route>

      <Route path="/" element={<Navigate to={isAuthenticated ? home : '/login'} replace />} />
      <Route path="*" element={<Navigate to={isAuthenticated ? home : '/login'} replace />} />
    </Routes>
  );
}
