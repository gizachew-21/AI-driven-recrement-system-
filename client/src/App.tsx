import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import About from './pages/About';
import Jobs from './pages/Jobs';
import JobDetail from './pages/JobDetail';
import ResumeUpload from './pages/ResumeUpload';
import CandidateDashboard from './pages/CandidateDashboard';
import MyApplicationsPage from './pages/MyApplicationsPage';
import AdminDashboard from './pages/AdminDashboard';
import HRApplicationsPage from './pages/HRApplicationsPage';
import HRJobsPage from './pages/HRJobsPage';
import SystemAdminDashboard from './pages/SystemAdminDashboard';
import JobForm from './pages/JobForm';
import SkillGap from './pages/SkillGap';
import Evaluation from './pages/Evaluation';
import RecommendedJobs from './pages/RecommendedJobs';
import HRProfilePage from './pages/HRProfilePage';
import SystemAdminProfilePage from './pages/SystemAdminProfilePage';
import AIHealthPage from './pages/AIHealthPage';
import CandidateProfilePage from './pages/CandidateProfilePage';
import AIAnalysisPage from './pages/AIAnalysisPage';
import CandidateAnalysisPage from './pages/CandidateAnalysisPage';

// Paths that use their own sidebar layout — hide the top Navbar on these
const SIDEBAR_PREFIXES = ['/hr', '/system-admin', '/dashboard', '/resume', '/recommendations', '/skill-gap', '/my-applications', '/candidate'];

function AppShell() {
  const { user } = useAuth();
  const location = useLocation();
  const hasSidebar = SIDEBAR_PREFIXES.some((p) => location.pathname.startsWith(p)) ||
                     (location.pathname.startsWith('/jobs') && user?.role === 'candidate');

  return (
    <div className={hasSidebar ? '' : 'min-h-screen transition-colors duration-300'} style={hasSidebar ? {} : { background: 'var(--bg-page)' }}>
      {!hasSidebar && <Navbar />}
      <div className={hasSidebar ? '' : 'pt-14'}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/jobs/:id" element={<JobDetail />} />

          {/* Candidate routes — each path gets its own component so React always mounts fresh */}
          <Route path="/dashboard" element={<ProtectedRoute role="candidate"><CandidateDashboard /></ProtectedRoute>} />
          <Route path="/my-applications" element={<ProtectedRoute role="candidate"><MyApplicationsPage /></ProtectedRoute>} />
          <Route path="/resume" element={<ProtectedRoute role="candidate"><ResumeUpload /></ProtectedRoute>} />
          <Route path="/recommendations" element={<ProtectedRoute role="candidate"><RecommendedJobs /></ProtectedRoute>} />
          <Route path="/skill-gap/:jobId" element={<ProtectedRoute role="candidate"><SkillGap /></ProtectedRoute>} />
          <Route path="/candidate/profile" element={<ProtectedRoute role="candidate"><CandidateProfilePage /></ProtectedRoute>} />

          {/* HR routes — each path gets its own component */}
          <Route path="/hr" element={<ProtectedRoute role="hr"><AdminDashboard /></ProtectedRoute>} />
          <Route path="/hr/applications" element={<ProtectedRoute role="hr"><HRApplicationsPage /></ProtectedRoute>} />
          <Route path="/hr/jobs" element={<ProtectedRoute role="hr"><HRJobsPage /></ProtectedRoute>} />
          <Route path="/hr/jobs/new" element={<ProtectedRoute role="hr"><JobForm /></ProtectedRoute>} />
          <Route path="/hr/jobs/:id/edit" element={<ProtectedRoute role="hr"><JobForm /></ProtectedRoute>} />
          <Route path="/hr/evaluation" element={<ProtectedRoute role="hr"><Evaluation /></ProtectedRoute>} />
          <Route path="/hr/profile" element={<ProtectedRoute role="hr"><HRProfilePage /></ProtectedRoute>} />
          <Route path="/hr/ai-analysis" element={<ProtectedRoute role="hr"><AIAnalysisPage /></ProtectedRoute>} />
          <Route path="/hr/analysis" element={<ProtectedRoute role="hr"><CandidateAnalysisPage /></ProtectedRoute>} />

          {/* System Admin routes */}
          <Route path="/system-admin" element={<ProtectedRoute role="system_admin"><SystemAdminDashboard /></ProtectedRoute>} />
          <Route path="/system-admin/users" element={<ProtectedRoute role="system_admin"><SystemAdminDashboard /></ProtectedRoute>} />
          <Route path="/system-admin/hr-approvals" element={<ProtectedRoute role="system_admin"><SystemAdminDashboard /></ProtectedRoute>} />
          <Route path="/system-admin/team" element={<ProtectedRoute role="system_admin"><SystemAdminDashboard /></ProtectedRoute>} />
          <Route path="/system-admin/testimonials" element={<ProtectedRoute role="system_admin"><SystemAdminDashboard /></ProtectedRoute>} />
          <Route path="/system-admin/text-testimonials" element={<ProtectedRoute role="system_admin"><SystemAdminDashboard /></ProtectedRoute>} />
          <Route path="/system-admin/profile" element={<ProtectedRoute role="system_admin"><SystemAdminProfilePage /></ProtectedRoute>} />
          <Route path="/system-admin/ai-health" element={<ProtectedRoute role="system_admin"><AIHealthPage /></ProtectedRoute>} />

          {/* Legacy /admin redirect → /hr */}
          <Route path="/admin" element={<Navigate to="/hr" replace />} />
          <Route path="/admin/jobs/new" element={<Navigate to="/hr/jobs/new" replace />} />
          <Route path="/admin/jobs/:id/edit" element={<Navigate to="/hr" replace />} />
          <Route path="/admin/evaluation" element={<Navigate to="/hr/evaluation" replace />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell />
        <Toaster position="top-right" />
      </BrowserRouter>
    </AuthProvider>
  );
}
