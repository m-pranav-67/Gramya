import {
  ArrowRight,
  Boxes,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CircleAlert,
  Clock3,
  HandCoins,
  Leaf,
  Package,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Link } from "react-router-dom";
import type { UserRole } from "../components/AppShell";
import ArtisanHome from "./ArtisanHome";
import {
  activity,
  artisans,
  clusterPerformance,
  formatINR,
  formatNumber,
  materials,
  orders,
  totalArtisanEarnings,
  weeklyProduction,
} from "../data/mockData";
import { KpiCard, PageHeader, Panel, PanelMoreButton, StatusBadge } from "../components/ui";

const fulfillment = [
  { name: "In production", value: 3, color: "#174d3a" },
  { name: "Quality check", value: 2, color: "#a8b99d" },
  { name: "Planning", value: 1, color: "#d8cbb1" },
  { name: "Ready to ship", value: 2, color: "#c77b55" },
];

const shortDate = (date: string) => date.replace(" Dec 2026", " Dec");

export default function Dashboard({ role }: { role: UserRole }) {
  if (role === "Artisan") return <ArtisanHome />;
  if (role === "Corporate Buyer") return <BuyerHome />;
  const atRisk = orders.filter((order) => order.risk === "High").length;
  const lowMaterials = materials.filter((material) => material.available < material.reorder).length;
  const artisansCount = artisans.length;

  return (
    <div className="page dashboard-page">
      <PageHeader
        eyebrow="Tuesday, 8 December 2026"
        title="Good morning, Pranav"
        description="Here’s the pulse of your artisan network today."
        actions={
          <>
            <span className="button button-secondary" aria-label="Dashboard date range: this week">
              <CalendarDays size={16} /> This week <span className="button-caret">⌄</span>
            </span>
            <Link className="button button-primary" to="/orders">
              <Plus size={17} /> New order
            </Link>
          </>
        }
      />

      <div className="dashboard-kpis">
        <KpiCard label="Active orders" value={String(orders.length)} change="2 this week" icon={<BriefcaseBusiness size={17} />} tone="green" />
        <KpiCard label="Units in production" value="8,420" change="12.8% vs last week" icon={<Package size={17} />} tone="sand" note="across 3 clusters" />
        <KpiCard label="Artisan workforce" value={String(artisansCount)} change="2 joined this month" icon={<Users size={17} />} tone="sage" />
        <KpiCard label="On-time completion" value="94.2%" change="3.1% vs last month" icon={<Check size={17} />} tone="green" />
        <KpiCard label="Orders at risk" value={String(atRisk).padStart(2, "0")} trend="down" change="Needs attention" icon={<CircleAlert size={17} />} tone="terracotta" />
        <KpiCard label="Pending procurement" value={String(lowMaterials).padStart(2, "0")} trend="down" change="1 approval pending" icon={<Boxes size={17} />} tone="sand" />
        <KpiCard label="Artisan earnings" value={formatINR(totalArtisanEarnings, true)} change="8.4% this month" icon={<HandCoins size={17} />} tone="sage" />
      </div>

      <div className="dashboard-main-grid">
        <Panel
          title="Production overview"
          subtitle="Planned vs actual output · this week"
          className="production-panel"
          action={<button className="subtle-select">This week <span>⌄</span></button>}
        >
          <div className="chart-legend">
            <span><i className="legend-dot legend-actual" /> Actual output</span>
            <span><i className="legend-dot legend-planned" /> Planned output</span>
            <span className="chart-total"><strong>3,673</strong> <small>units produced</small></span>
          </div>
          <div className="production-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyProduction} margin={{ top: 10, right: 6, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="actualFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#174d3a" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#174d3a" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="plannedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#c8d4c3" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#c8d4c3" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#eeeee8" vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#858c83", fontSize: 11 }} dy={9} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#858c83", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ border: "1px solid #e8e8df", borderRadius: 10, boxShadow: "0 8px 24px #172b1b16" }}
                  labelStyle={{ color: "#252b27", fontWeight: 600, marginBottom: 4 }}
                />
                <Area type="monotone" dataKey="planned" name="Planned" stroke="#a8b99d" strokeWidth={2} strokeDasharray="5 5" fill="url(#plannedFill)" />
                <Area type="monotone" dataKey="actual" name="Actual" stroke="#174d3a" strokeWidth={2.5} fill="url(#actualFill)" activeDot={{ r: 5, fill: "#174d3a", stroke: "#fff", strokeWidth: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-footnote"><span><span className="chart-status-dot" /> Production is tracking <strong>4.8% ahead</strong> of plan</span><Link className="link-button" to="/production-planning">View plan <ArrowRight size={14} /></Link></div>
        </Panel>

        <Panel title="Order fulfilment" subtitle={`${orders.length} active orders`} className="fulfillment-panel" action={<PanelMoreButton />}>
          <div className="fulfillment-content">
            <div className="donut-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={fulfillment} dataKey="value" nameKey="name" innerRadius={55} outerRadius={76} paddingAngle={3} stroke="none">
                    {fulfillment.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center"><strong>{orders.length}</strong><span>orders</span></div>
            </div>
            <div className="fulfillment-legend">
              {fulfillment.map((item) => <div className="fulfillment-legend-row" key={item.name}><span><i style={{ backgroundColor: item.color }} />{item.name}</span><strong>{item.value}</strong></div>)}
            </div>
          </div>
          <Link className="panel-footer-link" to="/orders">View all orders <ArrowRight size={14} /></Link>
        </Panel>
      </div>

      <div className="dashboard-secondary-grid">
        <Panel title="Upcoming deadlines" subtitle="Orders that need your attention" action={<Link className="panel-action-link" to="/orders">See all <ArrowRight size={14} /></Link>} className="deadlines-panel">
          <div className="table-scroll">
            <table className="data-table dashboard-table">
              <thead><tr><th>ORDER</th><th>BUYER</th><th>DEADLINE</th><th>PROGRESS</th><th>RISK</th><th /></tr></thead>
              <tbody>
                {[orders[5], orders[3], orders[0], orders[2]].map((order) => (
                  <tr key={order.id}>
                    <td><Link className="table-id" to="/orders">{order.id}</Link></td>
                    <td><span className="table-primary">{order.buyer}</span><small className="table-secondary">{order.title}</small></td>
                    <td><span className="table-primary">{shortDate(order.due)}</span><small className="table-secondary">{order.id === "GR-2403" ? "Tomorrow" : order.id === "GR-2405" ? "6 days left" : "15 days left"}</small></td>
                    <td><div className="mini-progress"><span style={{ width: `${order.progress}%` }} /></div><small className="progress-label">{order.progress}% complete</small></td>
                    <td><StatusBadge status={order.risk} /></td>
                    <td><Link className="icon-button row-arrow" aria-label={`Open ${order.id}`} to="/orders"><ArrowRight size={15} /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Cluster capacity" subtitle="Utilisation across artisan collectives" action={<PanelMoreButton />}>
          <div className="cluster-capacity-list">
            {clusterPerformance.map((cluster) => (
              <div className="capacity-row" key={cluster.name}>
                <div className="capacity-heading"><span className="cluster-avatar">{cluster.name.slice(0, 1)}</span><span className="capacity-name">{cluster.name}<small>{formatNumber(cluster.units)} units this month</small></span><strong>{cluster.capacity}%</strong></div>
                <div className="capacity-track"><span style={{ width: `${cluster.capacity}%`, background: cluster.color }} /></div>
              </div>
            ))}
          </div>
          <Link className="panel-footer-link" to="/capacity">View capacity plan <ArrowRight size={14} /></Link>
        </Panel>

        <Panel title="Material watch" subtitle="Stock levels that need attention" action={<Link className="panel-action-link" to="/inventory">Inventory <ArrowRight size={14} /></Link>}>
          <div className="material-watch-list">
            {materials.filter((material) => material.available < material.reorder).slice(0, 3).map((material) => (
              <div className="material-watch-row" key={material.id}>
                <span className="material-icon"><Package size={16} /></span>
                <span className="material-copy"><strong>{material.name}</strong><small>{material.available} {material.unit} available · reorder at {material.reorder}</small></span>
                <span className="stock-status">Low stock</span>
              </div>
            ))}
          </div>
          <Link className="panel-footer-link" to="/procurement">Review procurement <ArrowRight size={14} /></Link>
        </Panel>

        <Panel title="Recent activity" subtitle="Live updates from your network" action={<PanelMoreButton />}>
          <div className="activity-list">
            {activity.map((item, index) => (
              <div className="activity-row" key={`${item.person}-${item.time}`}>
                <span className={`activity-avatar activity-${item.color}`}>{item.initials}</span>
                <span className="activity-copy"><strong>{item.person}</strong><small>{item.action}</small><time>{item.time}</time></span>
                {index === 0 && <span className="activity-live"><i />LIVE</span>}
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <section className="ai-insight-banner">
        <div className="ai-banner-mark"><Sparkles size={18} /></div>
        <div className="ai-banner-copy"><span>GRAMYA INTELLIGENCE · DAILY BRIEF</span><strong>Aster & Co. has a 1,000-hamper order due in 15 days. Banana fibre is the current bottleneck.</strong><p>Releasing a purchase request today keeps production on schedule and protects 18 artisan workdays.</p></div>
        <Link to="/feasibility" className="button button-light">Review plan <ArrowRight size={15} /></Link>
        <span className="insight-disclaimer">DEMO SIMULATION</span>
      </section>

      <div className="dashboard-bottom-note">
        <span><Leaf size={14} /> {artisansCount} artisans contributed to production this month</span>
        <span><Clock3 size={14} /> Last synced 2 minutes ago <span className="sync-dot" /></span>
      </div>
    </div>
  );
}

function BuyerHome() {
  const buyerOrders = orders.filter((order) => order.buyer === "Aster & Co.");
  const committedUnits = buyerOrders.reduce((total, order) => total + order.quantity, 0);
  return (
    <div className="page buyer-home-page">
      <PageHeader
        eyebrow="Corporate buyer workspace"
        title="Welcome, Aster & Co."
        description="A clear view of your artisan-made orders and the people behind them."
        actions={<Link className="button button-primary" to="/hamper-builder"><Plus size={16} /> Build a hamper</Link>}
      />
      <div className="module-metrics buyer-metrics">
        <article className="module-metric-card"><span className="module-metric-icon"><BriefcaseBusiness size={16} /></span><span className="module-metric-content"><small>Your active orders</small><strong>{buyerOrders.length}</strong><em>Across the current programme</em></span></article>
        <article className="module-metric-card"><span className="module-metric-icon module-metric-icon-1"><Package size={16} /></span><span className="module-metric-content"><small>Committed units</small><strong>{formatNumber(committedUnits)}</strong><em>Custom artisan-made gifts</em></span></article>
        <article className="module-metric-card"><span className="module-metric-icon module-metric-icon-2"><Leaf size={16} /></span><span className="module-metric-content"><small>Orders with impact data</small><strong>{buyerOrders.length}</strong><em>Artisan and batch traceability</em></span></article>
      </div>
      <Panel title="Your orders" subtitle="Production progress and delivery commitments" action={<Link className="panel-action-link" to="/orders">View all <ArrowRight size={14} /></Link>}>
        <div className="buyer-order-list">{buyerOrders.map((order) => <Link className="buyer-order-row" to="/orders" key={order.id}><span className="buyer-order-icon"><Package size={17} /></span><span className="buyer-order-copy"><strong>{order.title}</strong><small>{order.id} · {formatNumber(order.quantity)} units · Due {order.due}</small></span><span className="buyer-order-progress"><i><b style={{ width: `${order.progress}%` }} /></i><small>{order.progress}%</small></span><StatusBadge status={order.status} /><ArrowRight size={15} /></Link>)}</div>
      </Panel>
      <section className="buyer-impact-banner"><span><Leaf size={20} /></span><div><span className="eyebrow">YOUR IMPACT PASSPORT</span><strong>Every gift has a story worth sharing.</strong><p>Explore artisan participation, verified earnings and production batch information connected to your orders.</p></div><Link className="button button-primary" to="/impact">View impact <ArrowRight size={14} /></Link></section>
    </div>
  );
}
