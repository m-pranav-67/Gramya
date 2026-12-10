import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Boxes, BriefcaseBusiness, CalendarDays, Check, CircleAlert, Clock3, HandCoins, Leaf, Package, Plus, RefreshCw, Sparkles, Users, } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, } from "recharts";
import { Link } from "react-router-dom";
import ArtisanHome from "./ArtisanHome";
import { v1Api } from "../api/v1Client";
import { formatINR, formatNumber } from "../data/mockData";
import { KpiCard, PageHeader, Panel, PanelMoreButton, StatusBadge } from "../components/ui";
const shortDate = (date) => {
    if (!date) return "—";
    const str = String(date);
    if (str.includes("Dec 2026")) return str.replace(" Dec 2026", " Dec");
    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? str : parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
};
export default function Dashboard({ role }) {
    const [orders, setOrders] = useState([]);
    const [artisans, setArtisans] = useState([]);
    const [clusters, setClusters] = useState([]);
    const [materials, setMaterials] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        if (role === "Artisan" || role === "Corporate Buyer") return;
        let cancelled = false;
        (async () => {
            setLoading(true);
            setError("");
            try {
                const [oRes, aRes, cRes, iRes, tRes] = await Promise.all([
                    v1Api.listOrders({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                    v1Api.listArtisans({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                    v1Api.listClusters({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                    v1Api.listInventory({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                    v1Api.listProduction({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                ]);
                if (!cancelled) {
                    setOrders(Array.isArray(oRes?.items) ? oRes.items : []);
                    setArtisans(Array.isArray(aRes?.items) ? aRes.items : []);
                    setClusters(Array.isArray(cRes?.items) ? cRes.items : []);
                    setMaterials(Array.isArray(iRes?.items) ? iRes.items : []);
                    setTasks(Array.isArray(tRes?.items) ? tRes.items : []);
                }
            } catch (err) {
                if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load dashboard metrics.");
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, [role]);

    const fulfillment = useMemo(() => {
        const counts = {
            "In production": orders.filter((o) => o.status === "IN_PRODUCTION").length,
            "Quality check": orders.filter((o) => o.status === "QUALITY_CHECK").length,
            "Planning": orders.filter((o) => ["SUBMITTED", "PLANNING"].includes(o.status)).length,
            "Ready to ship": orders.filter((o) => ["READY_TO_SHIP", "FULFILLED"].includes(o.status)).length,
        };
        return [
            { name: "In production", value: counts["In production"], color: "#174d3a" },
            { name: "Quality check", value: counts["Quality check"], color: "#a8b99d" },
            { name: "Planning", value: counts["Planning"], color: "#d8cbb1" },
            { name: "Ready to ship", value: counts["Ready to ship"], color: "#c77b55" },
        ];
    }, [orders]);

    if (role === "Artisan")
        return <ArtisanHome />;
    if (role === "Corporate Buyer")
        return <BuyerHome />;

    const lowMaterials = materials.filter((m) => (m.onHand ?? 0) <= (m.reorderLevel ?? 0)).length;
    const artisansCount = artisans.length;
    const activeOrdersCount = orders.filter((o) => !["FULFILLED", "CANCELLED"].includes(o.status)).length;
    const totalOrderValue = orders.reduce((sum, o) => sum + (o.orderValue ?? 0), 0);
    const activeClustersCount = clusters.filter((c) => c.isActive !== false).length;
    const totalArtisanEarnings = 0;
    const totalProduced = tasks.reduce((s, t) => s + (t.completedQuantity || 0), 0);
    const weeklyProduction = useMemo(() => {
        const byDay = new Map();
        for (const t of tasks) {
            const d = t.updatedAt || t.createdAt || t.dueDate;
            const parsed = d ? new Date(d) : null;
            const isoKey = parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : "unknown";
            const day = parsed && !Number.isNaN(parsed.getTime())
                ? parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
                : "—";
            const entry = byDay.get(isoKey) || { isoKey, day, actual: 0, planned: 0 };
            entry.actual += t.completedQuantity || 0;
            entry.planned += t.quantity || 0;
            byDay.set(isoKey, entry);
        }
        return Array.from(byDay.values()).sort((a, b) => a.isoKey.localeCompare(b.isoKey));
    }, [tasks]);
    const activity = useMemo(() => {
        const events = [
            ...orders.map((o) => {
                const name = o.buyerName || "Corporate Buyer";
                const d = o.updatedAt || o.createdAt;
                return {
                    person: name,
                    action: `Order ${o.orderNumber || o._id?.slice(-6)} · ${o.status || "SUBMITTED"}`,
                    time: shortDate(d),
                    ts: d ? new Date(d).getTime() : 0,
                    initials: name.slice(0, 2).toUpperCase(),
                    color: "green",
                };
            }),
            ...tasks.map((t) => {
                const name = t.artisan?.name || "Artisan";
                const d = t.updatedAt || t.createdAt;
                return {
                    person: name,
                    action: `Task ${t.completedQuantity || 0}/${t.quantity || 0} units · ${t.status || "ACTIVE"}`,
                    time: shortDate(d),
                    ts: d ? new Date(d).getTime() : 0,
                    initials: name.slice(0, 2).toUpperCase(),
                    color: "amber",
                };
            }),
        ];
        return events.sort((a, b) => b.ts - a.ts).slice(0, 4);
    }, [orders, tasks]);
    const clusterPerformance = clusters.map((c) => {
        const cid = String(c._id);
        const units = tasks
            .filter((t) => String(t.cluster?._id || t.cluster) === cid)
            .reduce((s, t) => s + (t.completedQuantity || 0), 0);
        const weeklyCap = artisans
            .filter((a) => String(a.cluster?._id || a.cluster) === cid)
            .reduce((s, a) => s + (a.weeklyCapacity || 0), 0);
        const monthlyCap = weeklyCap * 4;
        const capacity = monthlyCap > 0 ? Math.min(100, Math.round((units / monthlyCap) * 100)) : 0;
        return { name: c.name, units, capacity, color: "#2d6a4f" };
    });
    return (<div className="page dashboard-page">
      <PageHeader eyebrow="Tuesday, 8 December 2026" title="Good morning, Dharsan" description="Here’s the pulse of your artisan network today." actions={<>
            <span className="button button-secondary" aria-label="Dashboard date range: this week">
              <CalendarDays size={16}/> This week <span className="button-caret">⌄</span>
            </span>
            <Link className="button button-primary" to="/orders">
              <Plus size={17}/> New order
            </Link>
          </>}/>

      <div className="dashboard-kpis">
        <KpiCard label="Active orders" value={loading ? "…" : String(activeOrdersCount)} change={`${orders.length} total`} icon={<BriefcaseBusiness size={17}/>} tone="green"/>
        <KpiCard label="Order pipeline" value={loading ? "…" : formatINR(totalOrderValue, true)} change="MongoDB Atlas" icon={<Package size={17}/>} tone="sand" note={`across ${activeClustersCount} clusters`}/>
        <KpiCard label="Artisan workforce" value={loading ? "…" : String(artisansCount)} change="Active directory" icon={<Users size={17}/>} tone="sage"/>
        <KpiCard label="Active clusters" value={loading ? "…" : String(activeClustersCount)} change="Operational collectives" icon={<Check size={17}/>} tone="green"/>
        <KpiCard label="Low-stock materials" value={loading ? "…" : String(lowMaterials).padStart(2, "0")} trend="down" change="Needs review" icon={<Boxes size={17}/>} tone="sand"/>
      </div>

      <div className="dashboard-main-grid">
        <Panel title="Production overview" subtitle="Planned vs actual output · this week" className="production-panel" action={<button className="subtle-select">This week <span>⌄</span></button>}>
          <div className="chart-legend">
            <span><i className="legend-dot legend-actual"/> Actual output</span>
            <span><i className="legend-dot legend-planned"/> Planned output</span>
            <span className="chart-total"><strong>{formatNumber(totalProduced)}</strong> <small>units produced</small></span>
          </div>
          <div className="production-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyProduction} margin={{ top: 10, right: 6, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="actualFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#174d3a" stopOpacity={0.14}/>
                    <stop offset="95%" stopColor="#174d3a" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="plannedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#c8d4c3" stopOpacity={0.35}/>
                    <stop offset="95%" stopColor="#c8d4c3" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#eeeee8" vertical={false}/>
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#858c83", fontSize: 11 }} dy={9}/>
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#858c83", fontSize: 11 }}/>
                <Tooltip contentStyle={{ border: "1px solid #e8e8df", borderRadius: 10, boxShadow: "0 8px 24px #172b1b16" }} labelStyle={{ color: "#252b27", fontWeight: 600, marginBottom: 4 }}/>
                <Area type="monotone" dataKey="planned" name="Planned" stroke="#a8b99d" strokeWidth={2} strokeDasharray="5 5" fill="url(#plannedFill)"/>
                <Area type="monotone" dataKey="actual" name="Actual" stroke="#174d3a" strokeWidth={2.5} fill="url(#actualFill)" activeDot={{ r: 5, fill: "#174d3a", stroke: "#fff", strokeWidth: 3 }}/>
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-footnote"><span><span className="chart-status-dot"/> Production is tracking <strong>4.8% ahead</strong> of plan</span><Link className="link-button" to="/production-planning">View plan <ArrowRight size={14}/></Link></div>
        </Panel>

        <Panel title="Order fulfilment" subtitle={`${orders.length} active orders`} className="fulfillment-panel" action={<PanelMoreButton />}>
          <div className="fulfillment-content">
            <div className="donut-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={fulfillment} dataKey="value" nameKey="name" innerRadius={55} outerRadius={76} paddingAngle={3} stroke="none">
                    {fulfillment.map((entry) => <Cell key={entry.name} fill={entry.color}/>)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center"><strong>{orders.length}</strong><span>orders</span></div>
            </div>
            <div className="fulfillment-legend">
              {fulfillment.map((item) => <div className="fulfillment-legend-row" key={item.name}><span><i style={{ backgroundColor: item.color }}/>{item.name}</span><strong>{item.value}</strong></div>)}
            </div>
          </div>
          <Link className="panel-footer-link" to="/orders">View all orders <ArrowRight size={14}/></Link>
        </Panel>
      </div>

      <div className="dashboard-secondary-grid">
        <Panel title="Upcoming deadlines" subtitle="Orders that need your attention" action={<Link className="panel-action-link" to="/orders">See all <ArrowRight size={14}/></Link>} className="deadlines-panel">
          <div className="table-scroll">
            <table className="data-table dashboard-table">
              <thead><tr><th>ORDER</th><th>BUYER</th><th>DEADLINE</th><th>PROGRESS</th><th>RISK</th><th /></tr></thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr><td colSpan={6} className="table-empty">No upcoming order deadlines.</td></tr>
                ) : orders.slice(0, 4).map((order) => {
                    const orderKey = order._id || order.id || order.orderNumber;
                    const orderLabel = order.orderNumber || order.id || order._id || "—";
                    const progress = order.progress ?? (order.status === "FULFILLED" ? 100 : order.status === "READY_TO_SHIP" ? 90 : order.status === "IN_PRODUCTION" ? 50 : 10);
                    return (<tr key={orderKey}>
                    <td><Link className="table-id" to="/orders">{orderLabel}</Link></td>
                    <td><span className="table-primary">{order.buyerName || order.buyer || "—"}</span><small className="table-secondary">{order.notes || order.title || "Corporate order"}</small></td>
                    <td><span className="table-primary">{shortDate(order.dueDate || order.due)}</span><small className="table-secondary">{order.status || "—"}</small></td>
                    <td><div className="mini-progress"><span style={{ width: `${progress}%` }}/></div><small className="progress-label">{progress}% complete</small></td>
                    <td><StatusBadge status={order.risk || order.status || "SUBMITTED"}/></td>
                    <td><Link className="icon-button row-arrow" aria-label={`Open ${orderLabel}`} to="/orders"><ArrowRight size={15}/></Link></td>
                  </tr>);
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Cluster capacity" subtitle="Utilisation across artisan collectives" action={<PanelMoreButton />}>
          <div className="cluster-capacity-list">
            {clusterPerformance.map((cluster) => (<div className="capacity-row" key={cluster.name}>
                <div className="capacity-heading"><span className="cluster-avatar">{cluster.name.slice(0, 1)}</span><span className="capacity-name">{cluster.name}<small>{formatNumber(cluster.units)} units this month</small></span><strong>{cluster.capacity}%</strong></div>
                <div className="capacity-track"><span style={{ width: `${cluster.capacity}%`, background: cluster.color }}/></div>
              </div>))}
          </div>
          <Link className="panel-footer-link" to="/capacity">View capacity plan <ArrowRight size={14}/></Link>
        </Panel>

        <Panel title="Material watch" subtitle="Stock levels that need attention" action={<Link className="panel-action-link" to="/inventory">Inventory <ArrowRight size={14}/></Link>}>
          <div className="material-watch-list">
            {materials.filter((material) => material.available < material.reorder).slice(0, 3).map((material) => (<div className="material-watch-row" key={material.id}>
                <span className="material-icon"><Package size={16}/></span>
                <span className="material-copy"><strong>{material.name}</strong><small>{material.available} {material.unit} available · reorder at {material.reorder}</small></span>
                <span className="stock-status">Low stock</span>
              </div>))}
          </div>
          <Link className="panel-footer-link" to="/procurement">Review procurement <ArrowRight size={14}/></Link>
        </Panel>

        <Panel title="Recent activity" subtitle="Live updates from your network" action={<PanelMoreButton />}>
          <div className="activity-list">
            {activity.map((item, index) => (<div className="activity-row" key={`${item.person}-${item.time}`}>
                <span className={`activity-avatar activity-${item.color}`}>{item.initials}</span>
                <span className="activity-copy"><strong>{item.person}</strong><small>{item.action}</small><time>{item.time}</time></span>
                {index === 0 && <span className="activity-live"><i />LIVE</span>}
              </div>))}
          </div>
        </Panel>
      </div>

      <section className="ai-insight-banner">
        <div className="ai-banner-mark"><Sparkles size={18}/></div>
        <div className="ai-banner-copy"><span>GRAMYA INTELLIGENCE · DAILY BRIEF</span><strong>Aster & Co. has a 1,000-hamper order due in 15 days. Banana fibre is the current bottleneck.</strong><p>Releasing a purchase request today keeps production on schedule and protects 18 artisan workdays.</p></div>
        <Link to="/feasibility" className="button button-light">Review plan <ArrowRight size={15}/></Link>
        <span className="insight-disclaimer">DEMO SIMULATION</span>
      </section>

      <div className="dashboard-bottom-note">
        <span><Leaf size={14}/> {artisansCount} artisans contributed to production this month</span>
        <span><Clock3 size={14}/> Last synced 2 minutes ago <span className="sync-dot"/></span>
      </div>
    </div>);
}
function BuyerHome() {
    const [buyerOrders, setBuyerOrders] = useState([]);

    useEffect(() => {
        let cancelled = false;
        v1Api.listOrders({ page: 1, limit: 100 })
            .then((data) => {
                if (cancelled) return;
                const items = (Array.isArray(data?.items) ? data.items : []).map((o) => {
                    const lineItems = Array.isArray(o.lineItems) ? o.lineItems : [];
                    const qty = lineItems.reduce((s, l) => s + (l.quantity || 0), 0) || o.quantity || 0;
                    return {
                        id: o.orderNumber || o._id,
                        title: lineItems.map((l) => l.product?.name).filter(Boolean).join(", ") || o.notes || "Corporate order",
                        quantity: qty,
                        due: o.dueDate ? new Date(o.dueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—",
                        status: o.status || "SUBMITTED",
                        progress: o.status === "FULFILLED" ? 100 : o.status === "READY_TO_SHIP" ? 90 : o.status === "IN_PRODUCTION" ? 50 : 10,
                    };
                });
                setBuyerOrders(items);
            })
            .catch(() => {
                if (!cancelled) setBuyerOrders([]);
            });
        return () => { cancelled = true; };
    }, []);

    const committedUnits = buyerOrders.reduce((total, order) => total + order.quantity, 0);
    return (<div className="page buyer-home-page">
      <PageHeader eyebrow="Corporate buyer workspace" title="Welcome back" description="A clear view of your artisan-made orders and the people behind them." actions={<Link className="button button-primary" to="/hamper-builder"><Plus size={16}/> Build a hamper</Link>}/>
      <div className="module-metrics buyer-metrics">
        <article className="module-metric-card"><span className="module-metric-icon"><BriefcaseBusiness size={16}/></span><span className="module-metric-content"><small>Your active orders</small><strong>{buyerOrders.length}</strong><em>Across the current programme</em></span></article>
        <article className="module-metric-card"><span className="module-metric-icon module-metric-icon-1"><Package size={16}/></span><span className="module-metric-content"><small>Committed units</small><strong>{formatNumber(committedUnits)}</strong><em>Custom artisan-made gifts</em></span></article>
        <article className="module-metric-card"><span className="module-metric-icon module-metric-icon-2"><Leaf size={16}/></span><span className="module-metric-content"><small>Orders with impact data</small><strong>{buyerOrders.length}</strong><em>Artisan and batch traceability</em></span></article>
      </div>
      <Panel title="Your orders" subtitle="Production progress and delivery commitments" action={<Link className="panel-action-link" to="/orders">View all <ArrowRight size={14}/></Link>}>
        <div className="buyer-order-list">{buyerOrders.map((order) => <Link className="buyer-order-row" to="/orders" key={order.id}><span className="buyer-order-icon"><Package size={17}/></span><span className="buyer-order-copy"><strong>{order.title}</strong><small>{order.id} · {formatNumber(order.quantity)} units · Due {order.due}</small></span><span className="buyer-order-progress"><i><b style={{ width: `${order.progress}%` }}/></i><small>{order.progress}%</small></span><StatusBadge status={order.status}/><ArrowRight size={15}/></Link>)}</div>
      </Panel>
      <section className="buyer-impact-banner"><span><Leaf size={20}/></span><div><span className="eyebrow">YOUR IMPACT PASSPORT</span><strong>Every gift has a story worth sharing.</strong><p>Explore artisan participation, verified earnings and production batch information connected to your orders.</p></div><Link className="button button-primary" to="/impact">View impact <ArrowRight size={14}/></Link></section>
    </div>);
}
