import { useState, type FormEvent } from "react";
import {
  Activity,
  Archive,
  ArrowUpRight,
  Bell,
  Boxes,
  BriefcaseBusiness,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronLeft,
  CircleHelp,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  Factory,
  FileClock,
  Flower2,
  Gauge,
  Gift,
  HandCoins,
  Handshake,
  House,
  Leaf,
  Menu,
  Package,
  Search,
  Settings,
  Shield,
  ShoppingBasket,
  Sparkles,
  Sprout,
  Truck,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { clusters } from "../data/mockData";

export type UserRole =
  | "Super Admin"
  | "Cluster Manager"
  | "Artisan"
  | "Quality Inspector"
  | "Procurement Manager"
  | "Corporate Buyer";

type NavItem = { label: string; path: string; icon: LucideIcon };
type NavGroup = { label: string; items: NavItem[] };

const groups: NavGroup[] = [
  { label: "Overview", items: [
    { label: "Dashboard", path: "/dashboard", icon: House },
    { label: "AI Operations Copilot", path: "/copilot", icon: Sparkles },
  ] },
  { label: "Business", items: [
    { label: "Corporate Orders", path: "/orders", icon: BriefcaseBusiness },
    { label: "Custom Hamper Builder", path: "/hamper-builder", icon: Gift },
    { label: "Customers & Buyers", path: "/customers", icon: Handshake },
  ] },
  { label: "Intelligence", items: [
    { label: "Order Feasibility Engine", path: "/feasibility", icon: Gauge },
    { label: "Production Planning", path: "/production-planning", icon: CalendarDays },
    { label: "Capacity Optimisation", path: "/capacity", icon: ChartNoAxesCombined },
  ] },
  { label: "Operations", items: [
    { label: "Artisan Management", path: "/artisans", icon: Users },
    { label: "Artisan Clusters", path: "/clusters", icon: Sprout },
    { label: "Task Allocation", path: "/tasks", icon: ClipboardList },
    { label: "Production Tracking", path: "/tracking", icon: Activity },
    { label: "Quality Control", path: "/quality", icon: ClipboardCheck },
    { label: "Attendance & Work Logs", path: "/attendance", icon: CalendarDays },
  ] },
  { label: "Supply chain", items: [
    { label: "Products & BOM", path: "/products", icon: Package },
    { label: "Inventory", path: "/inventory", icon: Boxes },
    { label: "Procurement", path: "/procurement", icon: ShoppingBasket },
    { label: "Suppliers", path: "/suppliers", icon: Factory },
  ] },
  { label: "Finance", items: [
    { label: "Artisan Earnings", path: "/earnings", icon: HandCoins },
    { label: "Payments", path: "/payments", icon: Wallet },
  ] },
  { label: "Traceability", items: [
    { label: "Production Batches", path: "/batches", icon: Archive },
    { label: "Dispatch & Fulfilment", path: "/dispatch", icon: Truck },
    { label: "Artisan Impact Passport", path: "/impact", icon: Flower2 },
    { label: "Sustainability Reports", path: "/sustainability", icon: Leaf },
  ] },
  { label: "Administration", items: [
    { label: "User Management", path: "/users", icon: Users },
    { label: "Roles & Permissions", path: "/roles", icon: Shield },
    { label: "Audit Logs", path: "/audit", icon: FileClock },
    { label: "Settings", path: "/settings", icon: Settings },
  ] },
];

const roleItems: Record<UserRole, string[]> = {
  "Super Admin": groups.flatMap((group) => group.items.map((item) => item.path)),
  "Cluster Manager": ["/dashboard", "/copilot", "/orders", "/feasibility", "/production-planning", "/capacity", "/artisans", "/clusters", "/tasks", "/tracking", "/quality", "/attendance", "/products", "/inventory", "/procurement", "/earnings", "/payments", "/batches", "/dispatch", "/impact", "/sustainability"],
  Artisan: ["/dashboard", "/tasks", "/attendance", "/earnings", "/payments", "/impact"],
  "Quality Inspector": ["/dashboard", "/tracking", "/quality", "/batches"],
  "Procurement Manager": ["/dashboard", "/inventory", "/procurement", "/suppliers", "/products"],
  "Corporate Buyer": ["/dashboard", "/orders", "/hamper-builder", "/impact", "/dispatch"],
};

export function hasRoleAccess(role: UserRole, path: string) {
  return roleItems[role].includes(path);
}

const roles: UserRole[] = [
  "Super Admin",
  "Cluster Manager",
  "Artisan",
  "Quality Inspector",
  "Procurement Manager",
  "Corporate Buyer",
];

export default function AppShell({
  role,
  onRoleChange,
}: {
  role: UserRole;
  onRoleChange: (role: UserRole) => void;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const [cluster, setCluster] = useState("All clusters");
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  const visibleGroups = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => roleItems[role].includes(item.path)),
    }))
    .filter((group) => group.items.length > 0);
  const profileName = role === "Artisan" ? "Meenakshi P." : role === "Corporate Buyer" ? "Aster & Co." : role === "Cluster Manager" ? "Kalaivani R." : role === "Quality Inspector" ? "Saraswathi N." : role === "Procurement Manager" ? "Arun Kumar" : "Pranav M.";
  const profileInitials = role === "Artisan" ? "MP" : role === "Corporate Buyer" ? "AC" : role === "Cluster Manager" ? "KR" : role === "Quality Inspector" ? "SN" : role === "Procurement Manager" ? "AK" : "PM";

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!search.trim()) return;
    navigate(`/orders?search=${encodeURIComponent(search.trim())}`);
    setMobileOpen(false);
  };

  const selectRole = (nextRole: UserRole) => {
    onRoleChange(nextRole);
    localStorage.setItem("gramya.role", nextRole);
    setRoleOpen(false);
    if (!roleItems[nextRole].includes(location.pathname)) navigate(roleItems[nextRole][0]);
  };

  return (
    <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      {mobileOpen && (
        <button
          className="mobile-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside className={`sidebar ${mobileOpen ? "sidebar-mobile-open" : ""}`}>
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            <Sprout size={21} strokeWidth={2.1} />
          </div>
          <div className="brand-copy">
            <span className="brand-name">gramya</span>
            <span className="brand-caption">ARTISAN INTELLIGENCE</span>
          </div>
          <button
            className="icon-button sidebar-collapse"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((value) => !value)}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            className="icon-button sidebar-mobile-close"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="sidebar-cluster">
          <span className="cluster-symbol"><Sprout size={15} /></span>
          <span className="cluster-copy"><small>WORKSPACE</small><strong>South India</strong></span>
          <ArrowUpRight size={14} className="cluster-arrow" />
        </div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {visibleGroups.map((group) => (
            <section className="nav-group" key={group.label}>
              <h2 className="nav-group-label">{group.label}</h2>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}
                    to={item.path}
                    key={item.path}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={17} strokeWidth={1.8} />
                    <span>{item.label}</span>
                    {item.path === "/copilot" && <span className="nav-ai-dot" />}
                  </NavLink>
                );
              })}
            </section>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="impact-note">
            <div className="impact-note-icon"><Leaf size={16} /></div>
            <div><strong>Made with meaning</strong><span>Every order creates impact.</span></div>
          </div>
          <div className="sidebar-foot">
            <span>GRAMYA ERP</span><span>v0.9.4 · Demo</span>
          </div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <button
            className="icon-button mobile-menu-button"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={20} />
          </button>
          <form className="global-search" role="search" onSubmit={submitSearch}>
            <Search size={17} />
            <input
              aria-label="Search orders, products, artisans"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search orders, products, artisans..."
            />
            <kbd>⌘ K</kbd>
          </form>
          <div className="topbar-spacer" />
          <span className="topbar-date"><CalendarDays size={15} /> Tue, 8 Dec 2026</span>
          <label className="cluster-select-wrap">
            <Sprout size={15} />
            <select
              aria-label="Select artisan cluster"
              value={cluster}
              onChange={(event) => setCluster(event.target.value)}
            >
              {clusters.map((item) => <option key={item.name}>{item.name}</option>)}
            </select>
            <ChevronDown size={14} />
          </label>
          <div className="notification-wrap">
            <button
              className={`icon-button notification-button ${notificationOpen ? "control-active" : ""}`}
              aria-label="Notifications"
              aria-expanded={notificationOpen}
              onClick={() => setNotificationOpen((value) => !value)}
            >
              <Bell size={18} /><span className="notification-dot" />
            </button>
            {notificationOpen && (
              <div className="popover notification-popover">
                <div className="popover-heading"><strong>Notifications</strong><span>3 new</span></div>
                <div className="notification-item"><span className="notification-mark warning"><Package size={15} /></span><span><strong>Material shortage</strong><small>Banana fibre cord · 42 kg left</small></span><time>10m</time></div>
                <div className="notification-item"><span className="notification-mark green"><ClipboardCheck size={15} /></span><span><strong>Quality approved</strong><small>Batch BT-089 · 96 units</small></span><time>38m</time></div>
                <div className="notification-item"><span className="notification-mark green"><CreditCard size={15} /></span><span><strong>Payment ready</strong><small>12 artisan payouts need approval</small></span><time>1h</time></div>
                <button className="text-button" onClick={() => { setNotificationOpen(false); navigate("/inventory"); }}>View all activity <ArrowUpRight size={14} /></button>
              </div>
            )}
          </div>
          <button className="icon-button help-button" aria-label="Help and support" onClick={() => navigate("/settings")}><CircleHelp size={18} /></button>
          <div className="profile-wrap">
            <button
              className="profile-button"
              aria-expanded={roleOpen}
              onClick={() => setRoleOpen((value) => !value)}
            >
              <span className="avatar avatar-admin">{profileInitials}</span>
              <span className="profile-copy"><strong>{profileName}</strong><small>{role}</small></span>
              <ChevronDown size={14} />
            </button>
            {roleOpen && (
              <div className="popover role-popover">
                <span className="popover-label">DEMO PERSONA</span>
                {roles.map((item) => (
                  <button
                    className={`role-option ${item === role ? "role-option-active" : ""}`}
                    key={item}
                    onClick={() => selectRole(item)}
                  >
                    <span>{item}</span>{item === role && <span className="role-check">✓</span>}
                  </button>
                ))}
                <button className="role-logout" onClick={() => { setRoleOpen(false); navigate("/login"); }}>Sign out</button>
              </div>
            )}
          </div>
        </header>
        <main className="main-content" key={location.pathname}>
          <Outlet />
        </main>
        <footer className="app-footer">
          <span><span className="footer-status" /> All systems operational</span>
          <span>GRAMYA Artisan Intelligence Platform <span className="footer-divider">·</span> Demo environment</span>
        </footer>
      </div>
    </div>
  );
}
