import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import OverviewPage from './pages/OverviewPage';
import EvidenceListPage from './pages/EvidenceListPage';
import ReviewQueuePage from './pages/ReviewQueuePage';
import MissingDocsPage from './pages/MissingDocsPage';
import DepartmentStatusPage from './pages/DepartmentStatusPage';
import FacultyPage from './pages/FacultyPage';
import ChecklistsPage from './pages/ChecklistsPage';
import ReportsPage from './pages/ReportsPage';
import HowToUsePage from './pages/HowToUsePage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="h-8 w-40 rounded-lg skeleton-shimmer" />
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" toastOptions={{ duration: 3500 }} />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<OverviewPage />} />
            <Route path="evidence" element={<EvidenceListPage />} />
            <Route path="review" element={<ReviewQueuePage />} />
            <Route path="missing" element={<MissingDocsPage />} />
            <Route path="departments" element={<DepartmentStatusPage />} />
            <Route path="faculty" element={<FacultyPage />} />
            <Route path="checklists" element={<ChecklistsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="how-to-use" element={<HowToUsePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
