import { lazy, Suspense, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import AppShell, { hasRoleAccess } from "./components/AppShell";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const OrdersPage = lazy(() => import("./pages/Orders"));
const FeasibilityPage = lazy(() => import("./pages/Feasibility"));
const HamperBuilderPage = lazy(() => import("./pages/HamperBuilder"));
const ModulePage = lazy(() => import("./pages/ModulePage"));
const CopilotPage = lazy(() => import("./pages/Copilot"));
const LoginPage = lazy(() => import("./pages/Login"));

function isTokenValid(token) {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.exp && payload.exp * 1000 <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function PageLoading() {
  return <div className="page-loading" role="status"><span className="loading-dot" />Loading workspace...</div>;
}

function ProtectedRoute({ children }) {
  const token = localStorage.getItem("gramya.token");
  if (!isTokenValid(token)) {
    localStorage.removeItem("gramya.token");
    localStorage.removeItem("gramya.role");
    return <Navigate to="/login" replace />;
  }
  return children;
}

function RoleGate({ role, path, children }) {
  const location = useLocation();
  return hasRoleAccess(role, path ?? location.pathname)
    ? children
    : <Navigate to="/dashboard" replace state={{ deniedPath: location.pathname }} />;
}

export default function App() {
  const [role, setRole] = useState(() => {
    const token = localStorage.getItem("gramya.token");
    if (!isTokenValid(token)) return "";
    return localStorage.getItem("gramya.role") ?? "";
  });

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Suspense fallback={<PageLoading />}><LoginPage onLogin={setRole} /></Suspense>} />
      <Route element={<ProtectedRoute><AppShell role={role} onRoleChange={setRole} /></ProtectedRoute>}>
        <Route path="/dashboard" element={<RoleGate role={role} path="/dashboard"><Suspense fallback={<PageLoading />}><Dashboard role={role} /></Suspense></RoleGate>} />
        <Route path="/orders" element={<RoleGate role={role} path="/orders"><Suspense fallback={<PageLoading />}><OrdersPage buyerOnly={role === "Corporate Buyer"} /></Suspense></RoleGate>} />
        <Route path="/feasibility" element={<RoleGate role={role} path="/feasibility"><Suspense fallback={<PageLoading />}><FeasibilityPage /></Suspense></RoleGate>} />
        <Route path="/hamper-builder" element={<RoleGate role={role} path="/hamper-builder"><Suspense fallback={<PageLoading />}><HamperBuilderPage /></Suspense></RoleGate>} />
        <Route path="/copilot" element={<RoleGate role={role} path="/copilot"><Suspense fallback={<PageLoading />}><CopilotPage /></Suspense></RoleGate>} />
        <Route path="/:moduleId" element={<RoleGate role={role}><Suspense fallback={<PageLoading />}><ModulePage /></Suspense></RoleGate>} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
