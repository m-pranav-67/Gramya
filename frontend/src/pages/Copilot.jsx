import { useState } from "react";
import { ArrowRight, ArrowUp, CircleAlert, ClipboardCheck, FileText, Leaf, Package, Plus, Sparkles, Users, Wallet, X, } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { PageHeader } from "../components/ui";
import { kalai360Api } from "../integration/kalai360/kalai360Api";
import { BRAND_NAME } from "../config/branding";
const orders = [];
const materials = [];
const activity = [];
const clusterPerformance = [];
const artisans = [];
const suggestedQuestions = [
    "Which orders are at risk?",
    "What materials need procurement?",
    "Which cluster has unused capacity?",
    "What are the expected artisan payouts?",
];
const insightIcon = {
    risk: CircleAlert,
    stock: Package,
    capacity: Users,
    earnings: Wallet,
};
function answerQuestion(question) {
    const prompt = question.toLowerCase();
    if (prompt.includes("risk") || prompt.includes("delay")) {
        const atRisk = orders.filter((order) => order.risk === "High");
        return {
            text: `${atRisk.length} orders are currently flagged high risk in this demo dataset. ${atRisk.map((order) => `${order.id} (${order.buyer})`).join(" and ")} need a production progress review. The flagship Aster & Co. hamper has a material dependency; the selected balanced plan assumes procurement is released within three days.`,
            source: "Corporate Orders · Feasibility simulation",
            insight: { label: "High-risk orders", value: String(atRisk.length).padStart(2, "0"), detail: "Review deadline and materials", icon: "risk" },
            action: { label: "Review order risk", path: "/orders" },
        };
    }
    if (prompt.includes("material") || prompt.includes("procure") || prompt.includes("shortage")) {
        const lowStock = materials.filter((material) => material.available < material.reorder);
        return {
            text: `${lowStock.length} tracked materials are below their reorder level. Banana fibre cord has 42 kg on hand against a 50 kg reorder point; coconut shell blanks and cotton drawstring pouches are also constrained for the flagship 1,000-hamper plan. These are synthetic demo inventory figures, not a live procurement feed.`,
            source: "Inventory · Demo BOM calculation",
            insight: { label: "Below reorder point", value: String(lowStock.length).padStart(2, "0"), detail: "Includes flagship order BOM", icon: "stock" },
            action: { label: "Open inventory", path: "/inventory" },
        };
    }
    if (prompt.includes("capacity") || prompt.includes("cluster") || prompt.includes("unused")) {
        const lowest = [...clusterPerformance].sort((a, b) => a.capacity - b.capacity)[0] || { name: "No cluster", capacity: 0 };
        return {
            text: `${lowest.name} currently has the lowest simulated utilisation at ${lowest.capacity}%. It is a good candidate for additional palm-weaving and textile tasks, subject to a skill and availability check. The feasibility plan already distributes the flagship work across all three clusters rather than overloading one group.`,
            source: "Cluster Capacity · Demo planning data",
            insight: { label: "Lowest utilisation", value: `${lowest.capacity}%`, detail: `${lowest.name} · current demo load`, icon: "capacity" },
            action: { label: "Compare cluster capacity", path: "/capacity" },
        };
    }
    if (prompt.includes("payout") || prompt.includes("earning") || prompt.includes("payment")) {
        const total = artisans.reduce((sum, artisan) => sum + artisan.earnings, 0);
        return {
            text: `The current synthetic artisan directory shows ${formatINR(total)} in estimated earnings across ${artisans.length} artisan profiles. This is profile-level demo data, not an approved payable ledger. Payment approval remains a separate human-controlled workflow.`,
            source: "Artisan Earnings · Synthetic directory estimates",
            insight: { label: "Profile earnings", value: formatINR(total, true), detail: "30 synthetic artisan records", icon: "earnings" },
            action: { label: "Review earnings", path: "/earnings" },
        };
    }
    return {
        text: `I can help with orders, inventory, cluster capacity and artisan earnings using the current demonstration dataset. I’ll show the records behind each answer so you can verify the context. No live backend or language model is connected in this preview.`,
        source: "GRAMYA demo data",
    };
}
export default function CopilotPage() {
    const navigate = useNavigate();
    const [question, setQuestion] = useState("");
    const [messages, setMessages] = useState([]);
    const [sending, setSending] = useState(false);
    const ask = async (text) => {
        const clean = text.trim();
        if (!clean || sending) return;
        const userMessage = { id: Date.now(), role: "user", text: clean };
        setMessages((current) => [...current, userMessage]);
        setQuestion("");
        setSending(true);
        try {
            const history = messages.map((m) => ({ role: m.role, text: m.text }));
            const result = await kalai360Api.queryCopilot(clean, {}, history);
            setMessages((current) => [
                ...current,
                {
                    id: Date.now() + 1,
                    role: "assistant",
                    text: result?.answer || `No response received from ${BRAND_NAME} Copilot.`,
                    source: result?.provider ? `${BRAND_NAME} · ${result.provider}` : `${BRAND_NAME} AI Copilot`,
                },
            ]);
        } catch (err) {
            setMessages((current) => [
                ...current,
                {
                    id: Date.now() + 1,
                    role: "assistant",
                    text: err instanceof Error ? err.message : `Unable to reach ${BRAND_NAME} Copilot.`,
                    source: "Error",
                },
            ]);
        } finally {
            setSending(false);
        }
    };
    const submit = (event) => {
        event.preventDefault();
        ask(question);
    };
    const approveAction = (message) => {
        const confirmed = window.confirm("Open this recommendation for review? No procurement, payment, or task allocation will be executed.");
        if (confirmed && message.action)
            navigate(message.action.path);
    };
    return (<div className="page copilot-page">
      <PageHeader eyebrow="Overview · AI operations copilot" title="GRAMYA Intelligence" description="Your operations assistant for artisan production, fulfilment and supply." actions={<span className="copilot-demo-pill"><span /> DEMO MODE</span>}/>
      <div className="copilot-layout">
        <section className="copilot-chat-panel">
          <div className="copilot-chat-heading"><div className="copilot-orb"><Sparkles size={20}/></div><div><strong>Good morning, Dharsan</strong><span>Ask about your operation. Answers are grounded in the local demo records.</span></div><button className="icon-button" aria-label="Clear conversation" title="Clear conversation" onClick={() => setMessages([])}><X size={16}/></button></div>
          <div className="copilot-conversation">
            <div className="assistant-welcome"><span className="assistant-avatar"><Sparkles size={16}/></span><div className="assistant-welcome-content"><span className="message-time">GRAMYA INTELLIGENCE · JUST NOW</span><p>I’m here to help you see what needs attention across the artisan network. Try a question or choose one of the prompts below.</p><div className="welcome-capabilities"><span><CircleAlert size={13}/> Order risk</span><span><Package size={13}/> Inventory</span><span><Users size={13}/> Capacity</span><span><Wallet size={13}/> Earnings</span></div></div></div>
            {messages.map((message) => message.role === "user" ? <div className="user-message" key={message.id}><span>{message.text}</span><small>YOU · JUST NOW</small></div> : <div className="assistant-message" key={message.id}><span className="assistant-avatar"><Sparkles size={15}/></span><div className="assistant-message-body"><span className="message-time">GRAMYA INTELLIGENCE · JUST NOW</span><p>{message.text}</p>{message.insight && (() => { const Icon = insightIcon[message.insight.icon]; return <div className="copilot-insight-card"><span className={`copilot-insight-icon insight-${message.insight.icon}`}><Icon size={16}/></span><span><small>{message.insight.label}</small><strong>{message.insight.value}</strong><em>{message.insight.detail}</em></span></div>; })()}{message.source && <div className="source-reference"><FileText size={13}/><span>Sources: {message.source}</span></div>}{message.action && <div className="copilot-action-card"><span><ClipboardCheck size={16}/><strong>Suggested next step</strong></span><button className="button button-secondary button-small" onClick={() => approveAction(message)}>Review recommendation <ArrowRight size={13}/></button></div>}</div></div>)}
            {sending && <div className="assistant-message"><span className="assistant-avatar"><Sparkles size={15}/></span><div className="typing-indicator"><i /><i /><i /><span>Checking demo records</span></div></div>}
          </div>
          {!messages.length && <div className="suggested-prompts"><span>TRY ASKING</span><div>{suggestedQuestions.map((item) => <button key={item} onClick={() => ask(item)}>{item}<ArrowRight size={13}/></button>)}</div></div>}
          <form className="copilot-compose" onSubmit={submit}><label htmlFor="copilot-prompt" className="sr-only">Ask GRAMYA Intelligence</label><input id="copilot-prompt" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask a question about your operations..."/><button className="copilot-send" type="submit" disabled={!question.trim() || sending} aria-label="Send message"><ArrowUp size={17}/></button></form>
          <p className="copilot-disclaimer"><Sparkles size={12}/> Demonstration responses use synthetic records. Verify before acting; all operational actions require authorised human approval.</p>
        </section>
        <aside className="copilot-side-column">
          <section className="copilot-side-card"><div className="side-card-heading"><span className="side-card-icon side-card-green"><CircleAlert size={16}/></span><span><strong>Needs attention</strong><small>From this demo dataset</small></span><Link to="/orders">View</Link></div>{orders.filter((order) => order.risk === "High").slice(0, 3).map((order) => <Link className="copilot-record-row" key={order.id} to="/orders"><span className="record-risk-dot"/><span><strong>{order.id} · {order.buyer}</strong><small>{order.title}</small></span><ArrowRight size={14}/></Link>)}</section>
          <section className="copilot-side-card"><div className="side-card-heading"><span className="side-card-icon side-card-sand"><Package size={16}/></span><span><strong>Material signals</strong><small>Below reorder level</small></span><Link to="/inventory">View</Link></div>{materials.filter((material) => material.available < material.reorder).slice(0, 3).map((material) => <div className="copilot-stock-row" key={material.id}><span>{material.name}</span><strong>{material.available} {material.unit}</strong></div>)}</section>
          <section className="copilot-side-card copilot-activity-card"><div className="side-card-heading"><span className="side-card-icon side-card-sage"><ActivityIcon /></span><span><strong>Recent signals</strong><small>Latest network updates</small></span></div>{activity.slice(0, 3).map((item) => <div className="copilot-mini-activity" key={item.time}><span>{item.initials}</span><p><strong>{item.person}</strong> {item.action}<small>{item.time}</small></p></div>)}</section>
          <div className="copilot-sustainability-note"><Leaf size={17}/><span><strong>Impact, with integrity</strong><small>Only verified metrics are used in public reporting. Estimates are clearly labelled.</small></span></div>
        </aside>
      </div>
    </div>);
}
function ActivityIcon() {
    return <Plus size={16}/>;
}
