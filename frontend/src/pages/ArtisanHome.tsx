import { useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  CalendarCheck,
  Check,
  Clock3,
  HandCoins,
  Leaf,
  MapPin,
  Package,
  Play,
  Sprout,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useToast } from "../components/Toast";
import { formatINR } from "../data/mockData";

type ArtisanTask = {
  id: string;
  title: string;
  order: string;
  quantity: number;
  completed: number;
  due: string;
  rate: number;
  status: "Ready to start" | "In progress" | "Completed";
};

const initialTasks: ArtisanTask[] = [
  { id: "TSK-0823", title: "Coconut shell diya set", order: "GR-2408 · Aster & Co.", quantity: 36, completed: 14, due: "18 Dec 2026", rate: 125, status: "In progress" },
  { id: "TSK-0827", title: "Terracotta tea light pair", order: "GR-2408 · Aster & Co.", quantity: 24, completed: 0, due: "19 Dec 2026", rate: 95, status: "Ready to start" },
];

function readTasks(): ArtisanTask[] {
  try {
    const saved = localStorage.getItem("gramya.artisan.tasks");
    return saved ? JSON.parse(saved) as ArtisanTask[] : initialTasks;
  } catch (error) {
    console.error("Could not load artisan demo tasks.", error);
    return initialTasks;
  }
}

export default function ArtisanHome() {
  const [tasks, setTasks] = useState(readTasks);
  const [attendance, setAttendance] = useState(() => {
    try {
      return localStorage.getItem("gramya.artisan.attendance") === "true";
    } catch (error) {
      console.error("Could not load artisan demo attendance.", error);
      return false;
    }
  });
  const [selectedTask, setSelectedTask] = useState<ArtisanTask | null>(null);
  const [completedInput, setCompletedInput] = useState("");
  const toast = useToast();
  const completedUnits = tasks.reduce((sum, task) => sum + task.completed, 0);
  const todayEarnings = tasks.reduce((sum, task) => sum + task.completed * task.rate, 0);

  const saveTasks = (nextTasks: ArtisanTask[]) => {
    try {
      localStorage.setItem("gramya.artisan.tasks", JSON.stringify(nextTasks));
      setTasks(nextTasks);
    } catch (error) {
      console.error("Could not save artisan demo tasks.", error);
      toast("Your update could not be saved in this browser.", "error");
    }
  };

  const startTask = (task: ArtisanTask) => {
    saveTasks(tasks.map((item) => item.id === task.id ? { ...item, status: "In progress" } : item));
    toast(`${task.title} started.`);
  };

  const checkIn = () => {
    try {
      localStorage.setItem("gramya.artisan.attendance", "true");
      setAttendance(true);
      toast("Attendance marked for today.");
    } catch (error) {
      console.error("Could not save artisan demo attendance.", error);
      toast("Attendance could not be saved in this browser.", "error");
    }
  };

  const submitUnits = () => {
    if (!selectedTask) return;
    const units = Number(completedInput);
    const remaining = selectedTask.quantity - selectedTask.completed;
    if (!Number.isInteger(units) || units < 1 || units > remaining) {
      toast(`Enter a whole number between 1 and ${remaining}.`, "error");
      return;
    }
    const nextTasks = tasks.map((item) => item.id === selectedTask.id
      ? { ...item, completed: item.completed + units, status: item.completed + units >= item.quantity ? "Completed" as const : "In progress" as const }
      : item);
    saveTasks(nextTasks);
    setSelectedTask(null);
    setCompletedInput("");
    toast(`${units} completed units recorded. Your earnings estimate is updated.`);
  };

  return (
    <div className="artisan-app">
      <header className="artisan-mobile-header"><span className="artisan-brand"><Sprout size={19} /> gramya</span><button aria-label="Notifications" className="icon-button" onClick={() => toast("You are all caught up on notifications.")}><Bell size={18} /></button></header>
      <main className="artisan-home">
        <div className="artisan-welcome"><div><span className="artisan-overline">TUESDAY · 8 DECEMBER 2026</span><h1>Vanakkam, Meenakshi</h1><p>Here’s your workday at a glance.</p></div><span className="artisan-avatar">MP</span></div>
        <div className="artisan-cluster-chip"><MapPin size={14} /> Madurai Collective <span>·</span> <Leaf size={13} /> Coconut craft</div>

        <section className="artisan-attendance-card"><div className={`attendance-icon ${attendance ? "attendance-checked" : ""}`}>{attendance ? <Check size={18} /> : <CalendarCheck size={18} />}</div><span><strong>{attendance ? "You're checked in" : "Mark your attendance"}</strong><small>{attendance ? "Today · 8:42 AM · Madurai Collective" : "Start your day by checking in."}</small></span><button className={`attendance-action ${attendance ? "attendance-action-done" : ""}`} onClick={checkIn} disabled={attendance}>{attendance ? "Checked in" : "Check in"}</button></section>

        <section className="artisan-today-summary"><div><span><Package size={14} /></span><small>COMPLETED</small><strong>{completedUnits} <em>units</em></strong></div><div><span><HandCoins size={14} /></span><small>TODAY'S EARNINGS</small><strong>{formatINR(todayEarnings)}</strong></div><div><span><Clock3 size={14} /></span><small>OPEN TASKS</small><strong>{tasks.filter((task) => task.status !== "Completed").length}</strong></div></section>

        <div className="artisan-section-title"><div><span className="artisan-overline">YOUR WORK</span><h2>Today's tasks</h2></div><span className="artisan-task-count">{tasks.filter((task) => task.status !== "Completed").length} active</span></div>

        <div className="artisan-task-list">{tasks.map((task) => <article className={`artisan-task-card ${task.status === "Completed" ? "artisan-task-complete" : ""}`} key={task.id}>
          <div className="artisan-task-image"><Package size={25} /><span>{task.status === "Completed" ? <BadgeCheck size={15} /> : null}</span></div>
          <div className="artisan-task-info"><div className="artisan-task-meta"><span>{task.id}</span><span className={`artisan-task-status task-status-${task.status.toLowerCase().replaceAll(" ", "-")}`}>{task.status}</span></div><h3>{task.title}</h3><p>{task.order}</p><div className="artisan-task-facts"><span><Package size={12} /> {task.completed} / {task.quantity} units</span><span><Clock3 size={12} /> Due {task.due.replace(" 2026", "")}</span></div><div className="artisan-task-progress"><span style={{ width: `${Math.min(100, task.completed / task.quantity * 100)}%` }} /></div><div className="artisan-task-bottom"><span>{formatINR(task.rate)} <small>per unit</small></span><strong>{formatINR(task.rate * task.completed)} <small>earned</small></strong></div>
            {task.status === "Ready to start" ? <button className="artisan-task-button" onClick={() => startTask(task)}><Play size={14} fill="currentColor" /> Start task</button> : task.status === "Completed" ? <button className="artisan-task-button artisan-task-button-done" onClick={() => toast("This task is complete and ready for quality inspection.")}><BadgeCheck size={15} /> Completed</button> : <button className="artisan-task-button" onClick={() => { setSelectedTask(task); setCompletedInput(""); }}><Check size={15} /> Update progress <ArrowRight size={14} /></button>}
          </div>
        </article>)}</div>

        <section className="artisan-payment-note"><span><HandCoins size={17} /></span><div><strong>Clear work. Clear earnings.</strong><p>Each unit you complete is counted at your agreed piece-rate. Your payment history is always available.</p><button onClick={() => toast("Your demo earnings and payment history are up to date.")}>View earnings <ArrowRight size={13} /></button></div></section>
        <footer className="artisan-footer"><span><Sprout size={13} /> MADE WITH MEANING</span><span>Need help? Contact your cluster manager</span></footer>
      </main>
      <nav className="artisan-bottom-nav"><Link className="artisan-bottom-active" to="/dashboard"><Sprout size={17} /><span>Home</span></Link><Link to="/tasks"><Package size={17} /><span>Tasks</span></Link><Link to="/attendance"><CalendarCheck size={17} /><span>Attendance</span></Link><Link to="/earnings"><HandCoins size={17} /><span>Earnings</span></Link></nav>

      {selectedTask && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedTask(null); }}><section className="modal-card artisan-progress-modal" role="dialog" aria-modal="true" aria-labelledby="artisan-progress-title"><div className="modal-heading"><div><span className="eyebrow">{selectedTask.id} · PRODUCTION UPDATE</span><h2 id="artisan-progress-title">{selectedTask.title}</h2><p>{selectedTask.order}</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => setSelectedTask(null)}><X size={18} /></button></div><div className="artisan-progress-facts"><span><small>ASSIGNED</small><strong>{selectedTask.quantity} units</strong></span><span><small>ALREADY DONE</small><strong>{selectedTask.completed} units</strong></span><span><small>PIECE-RATE</small><strong>{formatINR(selectedTask.rate)}</strong></span></div><label className="form-field"><span>How many more units did you complete?</span><input type="number" inputMode="numeric" min="1" max={selectedTask.quantity - selectedTask.completed} value={completedInput} onChange={(event) => setCompletedInput(event.target.value)} placeholder={`Up to ${selectedTask.quantity - selectedTask.completed} units`} /></label><div className="artisan-earnings-preview"><HandCoins size={15} /><span>New units will add to your estimated earnings.</span></div><div className="modal-actions"><button className="button button-secondary" onClick={() => setSelectedTask(null)}>Cancel</button><button className="button button-primary" onClick={submitUnits}>Save progress <Check size={14} /></button></div></section></div>}
    </div>
  );
}
