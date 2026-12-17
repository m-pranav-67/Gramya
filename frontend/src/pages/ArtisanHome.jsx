import { useCallback, useEffect, useState } from "react";
import { ArrowRight, BadgeCheck, Bell, CalendarCheck, Check, Clock3, HandCoins, Leaf, MapPin, Package, Play, Sprout, X, } from "lucide-react";
import { Link } from "react-router-dom";
import { useToast } from "../components/Toast";
import { v1Api } from "../api/v1Client";
import VoiceAssistantWidget from "../components/VoiceAssistantWidget";
import ArtisanReviewsSection from "../components/ArtisanReviewsSection";
import { formatINR } from "../data/mockData";

export default function ArtisanHome() {
    const [tasks, setTasks] = useState([]);
    const [earnings, setEarnings] = useState([]);
    const [attendance, setAttendance] = useState(false);
    const [loading, setLoading] = useState(true);
    const [selectedTask, setSelectedTask] = useState(null);
    const [completedInput, setCompletedInput] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const toast = useToast();

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const [prodRes, earnRes, attRes] = await Promise.all([
                v1Api.listProduction({ page: 1, limit: 50 }).catch(() => ({ items: [] })),
                v1Api.listEarnings({ page: 1, limit: 50 }).catch(() => ({ items: [] })),
                v1Api.listAttendance({ page: 1, limit: 10 }).catch(() => ({ items: [] })),
            ]);
            const mappedTasks = (Array.isArray(prodRes?.items) ? prodRes.items : []).map((t) => ({
                id: t._id,
                title: t.product?.name || "Production task",
                order: t.order?.orderNumber || "—",
                quantity: t.quantity ?? 0,
                completed: t.completedQuantity ?? 0,
                due: t.dueDate ? new Date(t.dueDate).toLocaleDateString("en-IN") : "—",
                rate: t.pieceRate ?? 0,
                status: t.status || "ACTIVE",
            }));
            const terminal = new Set(["COMPLETED", "CANCELLED", "REJECTED", "CLOSED"]);
            setTasks(mappedTasks.filter((t) => !terminal.has(String(t.status).toUpperCase())));
            setEarnings(Array.isArray(earnRes?.items) ? earnRes.items : []);
            const today = new Date().toISOString().slice(0, 10);
            const checkedInToday = (Array.isArray(attRes?.items) ? attRes.items : []).some(
                (a) => a.date && String(a.date).slice(0, 10) === today && a.status === "PRESENT"
            );
            setAttendance(checkedInToday);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const completedUnits = tasks.reduce((sum, task) => sum + task.completed, 0);
    const todayEarnings = earnings.reduce((sum, e) => sum + (e.amount ?? 0), 0);

    const startTask = async (task) => {
        toast(`${task.title} is ${task.status}. Use "Update progress" to record units.`);
    };

    const checkIn = async () => {
        toast("Use the Attendance module to record daily attendance.");
    };
    const submitUnits = async () => {
        if (!selectedTask || submitting)
            return;
        const units = Number(completedInput);
        const remaining = selectedTask.quantity - selectedTask.completed;
        if (!Number.isInteger(units) || units < 1 || units > remaining) {
            toast(`Enter a whole number between 1 and ${remaining}.`, "error");
            return;
        }
        setSubmitting(true);
        try {
            await v1Api.recordProductionProgress(selectedTask.id, { units });
            setSelectedTask(null);
            setCompletedInput("");
            toast(`${units} completed units recorded.`);
            await loadData();
        } catch (err) {
            toast(err instanceof Error ? err.message : "Could not record progress.", "error");
        } finally {
            setSubmitting(false);
        }
    };
    const userName = (() => {
        try {
            return JSON.parse(localStorage.getItem("gramya.user") || "{}")?.name || "Artisan";
        } catch {
            return "Artisan";
        }
    })();
    const firstName = userName.split(" ")[0] || "Artisan";
    const initials = userName.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase() || "AR";
    return (<div className="artisan-app">
      <header className="artisan-mobile-header"><span className="artisan-brand"><Sprout size={19}/> gramya</span><button aria-label="Notifications" className="icon-button" onClick={() => toast("You are all caught up on notifications.")}><Bell size={18}/></button></header>
      <main className="artisan-home">
        <VoiceAssistantWidget onActionComplete={loadData} />
        <div className="artisan-welcome"><div><span className="artisan-overline">TODAY'S WORKSPACE</span><h1>Vanakkam, {firstName}</h1><p>Here’s your workday at a glance.</p></div><span className="artisan-avatar">{initials}</span></div>
        <div className="artisan-cluster-chip"><MapPin size={14}/> Madurai Collective <span>·</span> <Leaf size={13}/> Coconut craft</div>

        <section className="artisan-attendance-card"><div className={`attendance-icon ${attendance ? "attendance-checked" : ""}`}>{attendance ? <Check size={18}/> : <CalendarCheck size={18}/>}</div><span><strong>{attendance ? "You're checked in" : "Mark your attendance"}</strong><small>{attendance ? "Today · 8:42 AM · Madurai Collective" : "Start your day by checking in."}</small></span><button className={`attendance-action ${attendance ? "attendance-action-done" : ""}`} onClick={checkIn} disabled={attendance}>{attendance ? "Checked in" : "Check in"}</button></section>

        <section className="artisan-today-summary"><div><span><Package size={14}/></span><small>COMPLETED</small><strong>{completedUnits} <em>units</em></strong></div><div><span><HandCoins size={14}/></span><small>TODAY'S EARNINGS</small><strong>{formatINR(todayEarnings)}</strong></div><div><span><Clock3 size={14}/></span><small>OPEN TASKS</small><strong>{tasks.filter((task) => task.status !== "Completed").length}</strong></div></section>

        <div className="artisan-section-title"><div><span className="artisan-overline">YOUR WORK</span><h2>Today's tasks</h2></div><span className="artisan-task-count">{tasks.filter((task) => task.status !== "Completed").length} active</span></div>

        <div className="artisan-task-list">{tasks.map((task) => <article className={`artisan-task-card ${task.status === "Completed" ? "artisan-task-complete" : ""}`} key={task.id}>
          <div className="artisan-task-image"><Package size={25}/><span>{task.status === "Completed" ? <BadgeCheck size={15}/> : null}</span></div>
          <div className="artisan-task-info"><div className="artisan-task-meta"><span>{task.id}</span><span className={`artisan-task-status task-status-${task.status.toLowerCase().replaceAll(" ", "-")}`}>{task.status}</span></div><h3>{task.title}</h3><p>{task.order}</p><div className="artisan-task-facts"><span><Package size={12}/> {task.completed} / {task.quantity} units</span><span><Clock3 size={12}/> Due {task.due.replace(" 2026", "")}</span></div><div className="artisan-task-progress"><span style={{ width: `${Math.min(100, task.completed / task.quantity * 100)}%` }}/></div><div className="artisan-task-bottom"><span>{formatINR(task.rate)} <small>per unit</small></span><strong>{formatINR(task.rate * task.completed)} <small>earned</small></strong></div>
            {task.status === "COMPLETED" ? <button className="artisan-task-button artisan-task-button-done" onClick={() => toast("This task is complete and ready for quality inspection.")}><BadgeCheck size={15}/> Completed</button> : <button className="artisan-task-button" onClick={() => { setSelectedTask(task); setCompletedInput(""); }}><Check size={15}/> Update progress <ArrowRight size={14}/></button>}
          </div>
        </article>)}</div>

        <section className="artisan-payment-note"><span><HandCoins size={17}/></span><div><strong>Clear work. Clear earnings.</strong><p>Each unit you complete is counted at your agreed piece-rate. Your payment history is always available.</p><button onClick={() => toast("Your demo earnings and payment history are up to date.")}>View earnings <ArrowRight size={13}/></button></div></section>
        <ArtisanReviewsSection />
        <footer className="artisan-footer"><span><Sprout size={13}/> MADE WITH MEANING</span><span>Need help? Contact your cluster manager</span></footer>
      </main>
      <nav className="artisan-bottom-nav"><Link className="artisan-bottom-active" to="/dashboard"><Sprout size={17}/><span>Home</span></Link><Link to="/tasks"><Package size={17}/><span>Tasks</span></Link><Link to="/attendance"><CalendarCheck size={17}/><span>Attendance</span></Link><Link to="/earnings"><HandCoins size={17}/><span>Earnings</span></Link></nav>

      {selectedTask && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget)
        setSelectedTask(null); }}><section className="modal-card artisan-progress-modal" role="dialog" aria-modal="true" aria-labelledby="artisan-progress-title"><div className="modal-heading"><div><span className="eyebrow">{selectedTask.id} · PRODUCTION UPDATE</span><h2 id="artisan-progress-title">{selectedTask.title}</h2><p>{selectedTask.order}</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => setSelectedTask(null)}><X size={18}/></button></div><div className="artisan-progress-facts"><span><small>ASSIGNED</small><strong>{selectedTask.quantity} units</strong></span><span><small>ALREADY DONE</small><strong>{selectedTask.completed} units</strong></span><span><small>PIECE-RATE</small><strong>{formatINR(selectedTask.rate)}</strong></span></div><label className="form-field"><span>How many more units did you complete?</span><input type="number" inputMode="numeric" min="1" max={selectedTask.quantity - selectedTask.completed} value={completedInput} onChange={(event) => setCompletedInput(event.target.value)} placeholder={`Up to ${selectedTask.quantity - selectedTask.completed} units`}/></label><div className="artisan-earnings-preview"><HandCoins size={15}/><span>New units will add to your estimated earnings.</span></div><div className="modal-actions"><button className="button button-secondary" onClick={() => setSelectedTask(null)}>Cancel</button><button className="button button-primary" onClick={submitUnits}>Save progress <Check size={14}/></button></div></section></div>}
    </div>);
}
