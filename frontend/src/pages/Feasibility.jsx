import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, CircleAlert, Clock3, Download, Gauge, Package, Play, RefreshCw, RotateCcw, ShieldCheck, Sparkles, Users, Wallet, } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, } from "recharts";
import { Link, useNavigate } from "react-router-dom";
import { PageHeader, Panel, StatusBadge } from "../components/ui";
import { useToast } from "../components/Toast";
import { v1Api } from "../api/v1Client";
import { kalai360Api } from "../integration/kalai360/kalai360Api";
import { flagshipRequirements, formatINR, materials } from "../data/mockData";
const analysisSteps = [
    "Order requirements",
    "Bill of materials",
    "Inventory check",
    "Artisan capacity",
    "Cluster allocation",
    "Cost estimate",
    "Deadline confidence",
    "Recommendation",
];
const plans = {
    balanced: { label: "Balanced optimisation", description: "Protects the deadline while keeping work distributed fairly.", cost: 1015000, days: 14, confidence: 88, capacity: 84, tag: "RECOMMENDED" },
    fastest: { label: "Fastest delivery", description: "Prioritises skilled capacity and parallel production.", cost: 1124000, days: 11, confidence: 96, capacity: 92, tag: "3 DAYS FASTER" },
    lowest: { label: "Lowest cost", description: "Maximises current local capacity with a tighter schedule buffer.", cost: 924000, days: 17, confidence: 71, capacity: 77, tag: "₹91K LOWER" },
};
const allocation = [
    { cluster: "Madurai Collective", skill: "Coconut craft · Terracotta", units: 430, artisans: 12, days: 14, utilization: 84, color: "#174d3a" },
    { cluster: "Thanjavur Makers", skill: "Palm weaving · Assembly", units: 340, artisans: 10, days: 13, utilization: 76, color: "#6d8b72" },
    { cluster: "Dindigul Weavers", skill: "Banana fibre · Textile", units: 230, artisans: 8, days: 14, utilization: 72, color: "#c77b55" },
];
const costData = [
    { name: "Artisan wages", value: 526000, color: "#174d3a" },
    { name: "Materials", value: 334000, color: "#a8b99d" },
    { name: "Packaging", value: 94000, color: "#d8cbb1" },
    { name: "Fulfilment", value: 61000, color: "#c77b55" },
];
export default function FeasibilityPage() {
    const [selectedOrderId, setSelectedOrderId] = useState("");
    const [selectedPlan, setSelectedPlan] = useState("balanced");
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [step, setStep] = useState(analysisSteps.length);
    const [orders, setOrders] = useState([]);
    const [ordersLoading, setOrdersLoading] = useState(true);
    const [ordersError, setOrdersError] = useState("");
    const [aiFeasibility, setAiFeasibility] = useState(null);
    const [showOrderSelect, setShowOrderSelect] = useState(false);
    const navigate = useNavigate();
    const toast = useToast();

    const loadOrders = useCallback(async () => {
        setOrdersLoading(true);
        setOrdersError("");
        try {
            const data = await v1Api.listOrders({ page: 1, limit: 50 });
            const items = (Array.isArray(data?.items) ? data.items : []).map((o) => {
                const lineItems = Array.isArray(o.lineItems) ? o.lineItems : [];
                const qty = lineItems.reduce((s, l) => s + (l.quantity || 0), 0) || o.quantity || 100;
                return {
                    id: o.orderNumber || o._id,
                    _id: o._id,
                    productId: lineItems[0]?.product?.productId || lineItems[0]?.product?.sku || lineItems[0]?.product?._id || "",
                    buyer: o.buyerName || "Corporate Buyer",
                    title: lineItems.map((l) => l.product?.name).filter(Boolean).join(", ") || o.notes || "Corporate order",
                    quantity: qty,
                    value: o.orderValue ?? 0,
                    unitPrice: qty > 0 ? Math.round((o.orderValue ?? 0) / qty) : 1200,
                    due: o.dueDate || "2026-12-30",
                    status: o.status || "SUBMITTED",
                };
            });
            setOrders(items);
            if (items.length > 0 && !selectedOrderId) {
                setSelectedOrderId(items[0].id);
            }
        } catch (err) {
            setOrdersError(err instanceof Error ? err.message : "Failed to load orders.");
        } finally {
            setOrdersLoading(false);
        }
    }, [selectedOrderId]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    const selectedOrder = orders.find((order) => order.id === selectedOrderId) ?? orders[0];
    const plan = plans[selectedPlan];
    const quantityScale = (selectedOrder?.quantity ?? 1000) / 1000;
    const selectedCost = Math.round(plan.cost * quantityScale);
    const estimatedDays = Math.max(1, Math.ceil(plan.days * quantityScale));
    const simulationStart = new Date(2026, 11, 8);
    const deadlineDate = selectedOrder ? new Date(selectedOrder.due) : new Date(2026, 11, 23);
    const daysUntilDeadline = Math.max(0, Math.ceil((deadlineDate.getTime() - simulationStart.getTime()) / 86_400_000));
    const meetsDeadline = estimatedDays <= daysUntilDeadline;
    const estimatedCompletion = new Date(simulationStart);
    estimatedCompletion.setDate(estimatedCompletion.getDate() + estimatedDays);
    const completionLabel = new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(estimatedCompletion);
    const materialData = useMemo(() => flagshipRequirements.map((material) => ({
        ...material,
        need: Math.ceil(material.need * quantityScale),
        free: Math.min(Math.ceil(material.need * quantityScale), Math.max(0, material.onHand - (materials.find((item) => item.name === material.name)?.reserved ?? 0))),
        shortage: Math.max(0, Math.ceil(material.need * quantityScale) - Math.max(0, material.onHand - (materials.find((item) => item.name === material.name)?.reserved ?? 0))),
    })), [quantityScale]);
    const selectedAllocation = allocation.map((item, index) => {
        const assigned = allocation.slice(0, index).reduce((total, previous) => total + Math.round(previous.units * quantityScale), 0);
        return {
            ...item,
            units: index === allocation.length - 1
                ? Math.max(0, (selectedOrder?.quantity ?? 1000) - assigned)
                : Math.round(item.units * quantityScale),
            artisans: Math.max(1, Math.round(item.artisans * quantityScale)),
        };
    });
    const allocatedArtisans = selectedAllocation.reduce((total, item) => total + item.artisans, 0);
    const scaledCostData = costData.map((item) => ({ ...item, value: Math.round(item.value * quantityScale) }));
    useEffect(() => {
        if (!isAnalyzing)
            return;
        const timer = window.setInterval(() => {
            setStep((current) => {
                if (current >= analysisSteps.length) {
                    window.clearInterval(timer);
                    setIsAnalyzing(false);
                    return analysisSteps.length;
                }
                return current + 1;
            });
        }, 420);
        return () => window.clearInterval(timer);
    }, [isAnalyzing]);
    const runAnalysis = () => {
        setStep(0);
        setIsAnalyzing(true);
        toast("Demo feasibility simulation started.");
    };
    const approvePlan = async () => {
        const confirmed = window.confirm(`${meetsDeadline ? "" : "This plan is projected to miss the delivery deadline. "}Approve the ${plans[selectedPlan].label.toLowerCase()} for ${selectedOrder.id} and create the production plan?`);
        if (!confirmed)
            return;
        let existingTasks = [];
        try {
            existingTasks = JSON.parse(localStorage.getItem("gramya.productionTasks") ?? "[]");
        }
        catch (error) {
            console.error("Could not read the existing production tasks.", error);
            toast("Existing production tasks could not be read, so this plan was not saved.", "error");
            return;
        }
        const nextTasks = [
            ...existingTasks.filter((task) => task.orderId !== selectedOrder.id),
            ...selectedAllocation.map((item, index) => ({
                id: `TSK-${String(Date.now()).slice(-3)}-${index + 1}`,
                orderId: selectedOrder.id,
                product: "Custom hamper production",
                cluster: item.cluster,
                units: item.units,
                artisans: item.artisans,
                due: selectedOrder.due,
            })),
        ];
        const updatedOrders = orders.map((order) => order.id === selectedOrder.id
            ? { ...order, status: "Planning", risk: meetsDeadline ? "Medium" : "High", progress: 0 }
            : order);
        try {
            if (selectedOrder._id) {
                const clusterData = await v1Api.listClusters({ page: 1, limit: 1 }).catch(() => null);
                const fallbackCluster = clusterData?.items?.[0]?._id;
                const targetCluster = selectedOrder.cluster?._id || selectedOrder.cluster || fallbackCluster;
                await v1Api.approveOrderAllocation(selectedOrder._id, targetCluster ? { cluster: targetCluster } : {});
            }
            localStorage.setItem("gramya.productionTasks", JSON.stringify(nextTasks));
            localStorage.setItem("gramya.approvedPlan", JSON.stringify({
                orderId: selectedOrder.id,
                plan: selectedPlan,
                approvedAt: new Date().toISOString(),
                allocation: selectedAllocation,
            }));
            setOrders(updatedOrders);
            toast(`Plan approved and allocation confirmed for ${selectedOrder.id}.`);
            navigate("/production-planning");
        }
        catch (error) {
            toast(error instanceof Error ? error.message : "The plan could not be saved.", "error");
        }
    };
    return (<div className="page feasibility-page">
      <PageHeader eyebrow="Intelligence · Demonstration simulation" title="Order feasibility engine" description="Understand constraints, test scenarios and approve a production plan with confidence." actions={<button className="button button-secondary" onClick={() => window.print()}><Download size={16}/> Export analysis</button>}/>

      <div className="simulation-notice"><Sparkles size={16}/><span><strong>Demonstration simulation</strong> · These results use synthetic operational data and deterministic demo calculations. They are not backend-generated AI predictions.</span><button className="notice-recheck" onClick={runAnalysis}><RotateCcw size={14}/> Re-run</button></div>

      <div className="feasibility-input-bar">
        <div className="selected-order-wrap">
          <span className="input-label">ANALYSING ORDER</span>
          <button className="selected-order-button" onClick={() => setShowOrderSelect((value) => !value)}>
            <span className="order-mini-icon"><Package size={17}/></span>
            <span><strong>{selectedOrder?.id} · {selectedOrder?.buyer}</strong><small>{selectedOrder?.quantity.toLocaleString("en-IN")} customised hampers · due {selectedOrder?.due}</small></span>
            <ChevronDown size={16}/>
          </button>
          {showOrderSelect && <div className="order-select-menu">{orders.map((order) => <button key={order.id} onClick={() => { setSelectedOrderId(order.id); setShowOrderSelect(false); }}><strong>{order.id}</strong><span>{order.buyer} · {order.quantity.toLocaleString("en-IN")} units</span></button>)}</div>}
        </div>
        <div className="input-divider"/>
        <div className="constraint-chip"><Clock3 size={16}/><span><small>DEADLINE</small><strong>{daysUntilDeadline} days · {selectedOrder?.due}</strong></span></div>
        <div className="constraint-chip"><Users size={16}/><span><small>AVAILABLE WORKFORCE</small><strong>30 skilled artisans</strong></span></div>
        <div className="constraint-chip"><Package size={16}/><span><small>PRODUCTS / HAMPER</small><strong>5 handcrafted items</strong></span></div>
        <button className="button button-primary analyze-button" disabled={isAnalyzing} onClick={runAnalysis}><Play size={15} fill="currentColor"/> {isAnalyzing ? "Analysing..." : "Run analysis"}</button>
      </div>

      <section className={`analysis-process ${isAnalyzing ? "analysis-running" : ""}`}>
        <div className="process-heading"><span>ANALYSIS PROCESS</span><span>{isAnalyzing ? "Calculating demo plan..." : "Last run · just now"}</span></div>
        <div className="process-steps">
          {analysisSteps.map((label, index) => {
            const completed = index < step;
            const active = isAnalyzing && index === step;
            return <div className={`process-step ${completed ? "process-complete" : ""} ${active ? "process-active" : ""}`} key={label}>
              <span className="process-marker">{completed ? <Check size={12}/> : index + 1}</span><span>{label}</span>{index < analysisSteps.length - 1 && <i />}
            </div>;
        })}
        </div>
      </section>

      <div className="feasibility-result-head">
        <div><span className="eyebrow">RESULTS OVERVIEW</span><h2>{meetsDeadline ? "Feasible with material procurement" : "Deadline at risk with this plan"}</h2><p>Capacity is available across all three clusters. Material shortages need replenishment before production can begin.</p></div>
        <div className={`feasibility-status ${meetsDeadline ? "" : "feasibility-status-risk"}`}><span className="feasible-icon"><ShieldCheck size={19}/></span><span><strong>{meetsDeadline ? "Conditionally feasible" : "Deadline at risk"}</strong><small>{materialData.some((item) => item.shortage > 0) ? "Procurement required" : "Materials available"} · {plan.confidence}% deadline confidence</small></span></div>
      </div>

      <div className="feasibility-kpis">
        <article className="feasibility-kpi"><span className="feasibility-kpi-icon green"><CalendarDaysIcon /></span><small>EST. COMPLETION</small><strong>{completionLabel}</strong><span className={`feasibility-kpi-note ${meetsDeadline ? "" : "feasibility-late-note"}`}>{meetsDeadline ? <Check size={13}/> : <CircleAlert size={13}/>} {meetsDeadline ? `${daysUntilDeadline - estimatedDays} days before deadline` : `${estimatedDays - daysUntilDeadline} days after deadline`}</span></article>
        <article className="feasibility-kpi"><span className="feasibility-kpi-icon sage"><Gauge size={17}/></span><small>DEADLINE CONFIDENCE</small><strong>{plan.confidence}%</strong><span className="feasibility-kpi-note">Based on demo capacity model</span></article>
        <article className="feasibility-kpi"><span className="feasibility-kpi-icon terracotta"><CircleAlert size={17}/></span><small>MATERIAL SHORTAGES</small><strong>{materialData.filter((item) => item.shortage > 0).length} materials</strong><span className="feasibility-kpi-note">Procurement lead time: 3 days</span></article>
        <article className="feasibility-kpi"><span className="feasibility-kpi-icon sand"><Users size={17}/></span><small>ARTISAN CAPACITY</small><strong>30 artisans</strong><span className="feasibility-kpi-note">Across 3 artisan clusters</span></article>
        <article className="feasibility-kpi"><span className="feasibility-kpi-icon green"><Wallet size={17}/></span><small>EST. PRODUCTION COST</small><strong>{formatINR(selectedCost)}</strong><span className="feasibility-kpi-note">Selling price {formatINR(selectedOrder?.value ?? 1840000)}</span></article>
      </div>

      <div className="feasibility-chart-grid">
        <Panel title="Material availability" subtitle="Required quantity vs usable stock · remaining shortages need procurement" className="material-chart-panel">
          <div className="material-chart-legend"><span><i className="legend-dot legend-actual"/> Usable stock</span><span><i className="legend-dot legend-planned"/> Shortage to procure</span></div>
          <div className="material-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={materialData} layout="vertical" margin={{ left: 3, right: 12, top: 0, bottom: 0 }} barCategoryGap={13}>
                <CartesianGrid stroke="#eeeee8" horizontal={false}/>
                <XAxis type="number" hide/>
                <YAxis type="category" dataKey="name" width={142} axisLine={false} tickLine={false} tick={{ fill: "#596159", fontSize: 11 }}/>
                <Tooltip formatter={(value) => [`${value}`, "Units"]} contentStyle={{ border: "1px solid #e8e8df", borderRadius: 9 }}/>
                <Bar dataKey="free" stackId="a" fill="#174d3a" radius={[4, 0, 0, 4]}/>
                <Bar dataKey="shortage" stackId="a" fill="#d8cbb1" radius={[0, 4, 4, 0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="material-shortage-list">{materialData.filter((item) => item.shortage > 0).slice(0, 3).map((item) => <span key={item.name}><CircleAlert size={13}/> {item.shortage} {item.unit} {item.name.toLowerCase()} short</span>)}</div>
        </Panel>

        <Panel title="Cluster capacity allocation" subtitle="Recommended artisan distribution" className="allocation-chart-panel">
          <div className="allocation-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={selectedAllocation} margin={{ left: -18, right: 4, top: 4, bottom: 0 }} barCategoryGap={24}>
                <CartesianGrid stroke="#eeeee8" vertical={false}/>
                <XAxis dataKey="cluster" axisLine={false} tickLine={false} tick={{ fill: "#737b71", fontSize: 10 }}/>
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#858c83", fontSize: 10 }}/>
                <Tooltip contentStyle={{ border: "1px solid #e8e8df", borderRadius: 9 }}/>
                <Bar dataKey="units" name="Assigned units" fill="#174d3a" radius={[5, 5, 0, 0]} maxBarSize={40}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="allocation-capacity-legend">{selectedAllocation.map((item) => <span key={item.cluster}><i style={{ backgroundColor: item.color }}/>{item.cluster.split(" ")[0]} <strong>{item.utilization}%</strong></span>)}</div>
        </Panel>
      </div>

      <Panel title="Cluster-wise production allocation" subtitle="Balanced across available skills and current workload" className="allocation-table-panel">
        <div className="table-scroll"><table className="data-table allocation-table"><thead><tr><th>ARTISAN CLUSTER</th><th>SKILL MATCH</th><th>ASSIGNED UNITS</th><th>ARTISANS</th><th>EST. DURATION</th><th>CAPACITY USE</th></tr></thead><tbody>
          {selectedAllocation.map((item) => <tr key={item.cluster}><td><span className="cluster-cell"><span className="cluster-avatar">{item.cluster[0]}</span><strong>{item.cluster}</strong></span></td><td>{item.skill}</td><td><strong>{item.units}</strong> <span className="table-muted">units</span></td><td>{item.artisans} artisans</td><td>{Math.max(1, Math.ceil(item.days * quantityScale))} days</td><td><div className="utilization-cell"><span className="mini-progress"><span style={{ width: `${item.utilization}%`, background: item.color }}/></span><strong>{item.utilization}%</strong></div></td></tr>)}
        </tbody></table></div>
        <div className="allocation-summary"><span><Users size={15}/> <strong>{allocatedArtisans} artisans</strong> assigned across 3 clusters</span><span>Total capacity reserved <strong>{plan.capacity}%</strong></span></div>
      </Panel>

      <div className="plan-comparison-section">
        <div className="plan-section-heading"><div><span className="eyebrow">OPTIMISATION STRATEGIES</span><h2>Choose your fulfilment plan</h2><p>Compare the trade-offs before approving production.</p></div><span className="demo-small-tag"><Sparkles size={13}/> DEMO PLANS</span></div>
        <div className="plan-cards">
          {Object.keys(plans).map((planId) => {
            const item = plans[planId];
            const selected = planId === selectedPlan;
            return <button className={`plan-card ${selected ? "plan-card-selected" : ""}`} key={planId} onClick={() => setSelectedPlan(planId)}>
              <div className="plan-card-top"><span className={`plan-radio ${selected ? "plan-radio-selected" : ""}`}>{selected && <i />}</span><span className={`plan-tag ${planId === "balanced" ? "plan-tag-green" : ""}`}>{item.tag}</span></div>
              <strong className="plan-card-title">{item.label}</strong><p>{item.description}</p>
              <div className="plan-metrics"><span><small>EST. COST</small><strong>{formatINR(Math.round(item.cost * quantityScale), true)}</strong></span><span><small>COMPLETION</small><strong>{Math.max(1, Math.ceil(item.days * quantityScale))} days</strong></span><span><small>CONFIDENCE</small><strong>{item.confidence}%</strong></span></div>
              <div className="plan-card-bottom"><span>Gross margin</span><strong>{Math.round((((selectedOrder?.value ?? 1840000) - item.cost * quantityScale) / (selectedOrder?.value ?? 1840000)) * 100)}%</strong><span className="plan-capacity">Capacity {item.capacity}%</span></div>
            </button>;
        })}
        </div>
      </div>

      <div className="constraint-recommendation-grid">
        <Panel title="Constraints & recommendations" subtitle="Operational considerations identified in this simulation" className="constraint-panel">
          <div className="constraint-list">
            <div className="constraint-row constraint-high"><span className="constraint-icon"><CircleAlert size={16}/></span><span><strong>Raw material shortages</strong><small>Coconut shell blanks, banana fibre cord, cotton pouches and terracotta units are below required stock.</small><Link to="/procurement">Review suggested procurement <ArrowRight size={13}/></Link></span><StatusBadge status="Action needed"/></div>
            <div className="constraint-row constraint-medium"><span className="constraint-icon"><Clock3 size={16}/></span><span><strong>Three-day procurement lead time</strong><small>Release purchase requests by 10 Dec to protect the selected delivery plan.</small></span><StatusBadge status="Monitor"/></div>
            <div className="constraint-row constraint-ok"><span className="constraint-icon"><Check size={16}/></span><span><strong>Skilled artisan capacity available</strong><small>All three clusters have capacity for their recommended task allocation.</small></span><StatusBadge status="On track"/></div>
          </div>
        </Panel>
        <Panel title="Cost composition" subtitle={`Estimated production cost · ${plan.label.toLowerCase()}`} className="cost-panel">
          <div className="cost-chart-wrap"><div className="cost-donut">
            <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={scaledCostData} dataKey="value" innerRadius={48} outerRadius={65} paddingAngle={3} stroke="none">{scaledCostData.map((item) => <Cell key={item.name} fill={item.color}/>)}</Pie><Tooltip formatter={(value) => formatINR(Number(value))}/></PieChart></ResponsiveContainer>
            <span><strong>{formatINR(selectedCost, true)}</strong><small>total cost</small></span>
          </div><div className="cost-legend">{scaledCostData.map((item) => <div key={item.name}><span><i style={{ backgroundColor: item.color }}/>{item.name}</span><strong>{formatINR(item.value, true)}</strong></div>)}</div></div>
          <div className="margin-callout"><span>Gross margin at {formatINR(selectedOrder?.value ?? 1840000)} selling price</span><strong>{formatINR((selectedOrder?.value ?? 1840000) - selectedCost)} <small>({Math.round((((selectedOrder?.value ?? 1840000) - selectedCost) / (selectedOrder?.value ?? 1840000)) * 100)}%)</small></strong></div>
        </Panel>
      </div>

      <div className="feasibility-approval-bar"><span className="approval-shield"><ShieldCheck size={18}/></span><span><strong>Human approval required</strong><small>This demonstration plan will update the local mock order and create a visible production-plan record.</small></span><button className="button button-secondary" onClick={() => navigate("/production-planning")}>Save for later</button><button className="button button-primary" onClick={approvePlan}>Approve & create tasks <ArrowRight size={15}/></button></div>
    </div>);
}
function CalendarDaysIcon() {
    return <Clock3 size={17}/>;
}
