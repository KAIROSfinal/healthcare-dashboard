import React, { useState, lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "./providers/ThemeProvider";
import { AuthProvider, useAuth } from "./providers/AuthProvider";
import TopCommandBar, { type DashboardView } from "./components/TopCommandBar";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Analytics = lazy(() => import("./pages/Analytics"));
const SuperAdminDashboard = lazy(() => import("./pages/SuperAdminDashboard"));
const Login = lazy(() => import("./pages/Login"));

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
      <div className="flex items-center space-x-3 rounded-xl bg-slate-900/80 px-6 py-4 shadow-xl border border-slate-800">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
        <span className="font-medium text-sm">Loading KAIROS Workspace...</span>
      </div>
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, isAuthLoading } = useAuth();
  if (isAuthLoading) {
    return <div style={{ backgroundColor: "#020617", height: "100vh" }} />;
  }
  if (!session) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function MainWorkspace() {
  const [activeView, setActiveView] = useState<DashboardView>("COMMAND");

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 transition-colors">
      <Suspense fallback={<RouteLoadingFallback />}>
        {activeView === "COMMAND" && (
          <Dashboard activeView={activeView} onViewChange={setActiveView} />
        )}
        {activeView === "ANALYTICS" && (
          <div className="p-6 md:p-8 font-sans">
            <TopCommandBar activeView={activeView} onViewChange={setActiveView} />
            <Analytics />
          </div>
        )}
        {activeView === "RADAR" && (
          <div className="p-6 md:p-8 font-sans">
            <TopCommandBar activeView={activeView} onViewChange={setActiveView} />
            <SuperAdminDashboard />
          </div>
        )}
      </Suspense>
    </div>
  );
}

function AppRoutes() {
  const { session, isAuthLoading } = useAuth();
  if (isAuthLoading) {
    return <div style={{ backgroundColor: "#020617", height: "100vh" }} />;
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={session ? <Navigate to="/dashboard" replace /> : <Suspense fallback={<RouteLoadingFallback />}><Login /></Suspense>}
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <MainWorkspace />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
