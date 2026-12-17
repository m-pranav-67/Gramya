import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import AppShell, { hasRoleAccess } from "./components/AppShell";
import { v1Api } from "./api/v1Client";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const OrdersPage = lazy(() => import("./pages/Orders"));
const FeasibilityPage = lazy(() => import("./pages/Feasibility"));
const HamperBuilderPage = lazy(() => import("./pages/HamperBuilder"));
const ModulePage = lazy(() => import("./pages/ModulePage"));
const CopilotPage = lazy(() => import("./pages/Copilot"));
const ProfilePage = lazy(() => import("./pages/Profile"));
const ArtisanRegistrationPage = lazy(() => import("./pages/ArtisanRegistration"));
const WhatsappUpdatesPage = lazy(() => import("./pages/WhatsappUpdates"));
const LoginPage = lazy(() => import("./pages/Login"));
const PublicReviewPage = lazy(() => import("./pages/PublicReview"));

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

const ROLE_LABELS = {
  SUPER_ADMIN: "Super Admin",
  CLUSTER_MANAGER: "Cluster Manager",
  QUALITY_INSPECTOR: "Quality Inspector",
  PROCUREMENT_MANAGER: "Procurement Manager",
  ARTISAN: "Artisan",
  CORPORATE_BUYER: "Corporate Buyer",
};

function ProtectedRoute({ role, checkingAuth, children }) {
  if (checkingAuth) return <PageLoading />;
  if (!role) {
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
  const [role, setRole] = useState(() => localStorage.getItem("gramya.role") || "");
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    let cancelled = false;
    v1Api.getCurrentUser()
      .then((data) => {
        if (cancelled) return;
        const user = data?.user;
        if (user?.role) {
          const displayRole = ROLE_LABELS[user.role] || user.role;
          setRole(displayRole);
          localStorage.setItem("gramya.role", displayRole);
          localStorage.setItem("gramya.user", JSON.stringify(user));
        } else {
          setRole("");
        }
      })
      .catch(() => {
        if (cancelled) return;
        setRole("");
        localStorage.removeItem("gramya.role");
        localStorage.removeItem("gramya.user");
      })
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Suspense fallback={<PageLoading />}><LoginPage onLogin={setRole} /></Suspense>} />
      <Route path="/review/:token" element={<Suspense fallback={<PageLoading />}><PublicReviewPage /></Suspense>} />
      <Route element={<ProtectedRoute role={role} checkingAuth={checkingAuth}><AppShell role={role} onRoleChange={setRole} /></ProtectedRoute>}>
        <Route path="/dashboard" element={<RoleGate role={role} path="/dashboard"><Suspense fallback={<PageLoading />}><Dashboard role={role} /></Suspense></RoleGate>} />
        <Route path="/orders" element={<RoleGate role={role} path="/orders"><Suspense fallback={<PageLoading />}><OrdersPage buyerOnly={role === "Corporate Buyer"} /></Suspense></RoleGate>} />
        <Route path="/feasibility" element={<RoleGate role={role} path="/feasibility"><Suspense fallback={<PageLoading />}><FeasibilityPage /></Suspense></RoleGate>} />
        <Route path="/hamper-builder" element={<RoleGate role={role} path="/hamper-builder"><Suspense fallback={<PageLoading />}><HamperBuilderPage /></Suspense></RoleGate>} />
        <Route path="/copilot" element={<RoleGate role={role} path="/copilot"><Suspense fallback={<PageLoading />}><CopilotPage /></Suspense></RoleGate>} />
        <Route path="/profile" element={<Suspense fallback={<PageLoading />}><ProfilePage /></Suspense>} />
        <Route path="/artisan-registration" element={<RoleGate role={role} path="/artisan-registration"><Suspense fallback={<PageLoading />}><ArtisanRegistrationPage /></Suspense></RoleGate>} />
        <Route path="/whatsapp-updates" element={<RoleGate role={role} path="/whatsapp-updates"><Suspense fallback={<PageLoading />}><WhatsappUpdatesPage /></Suspense></RoleGate>} />
        <Route path="/:moduleId" element={<RoleGate role={role}><Suspense fallback={<PageLoading />}><ModulePage /></Suspense></RoleGate>} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
