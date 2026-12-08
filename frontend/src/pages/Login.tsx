import { ArrowRight, Leaf, ShieldCheck, Sprout } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { UserRole } from "../components/AppShell";

const demoAccounts: { role: UserRole; name: string; initials: string; detail: string }[] = [
  { role: "Super Admin", name: "Pranav Menon", initials: "PM", detail: "Full platform access" },
  { role: "Cluster Manager", name: "Kalaivani R.", initials: "KR", detail: "Madurai Collective" },
  { role: "Artisan", name: "Meenakshi P.", initials: "MP", detail: "Artisan mobile experience" },
  { role: "Quality Inspector", name: "Saraswathi N.", initials: "SN", detail: "Quality & traceability" },
  { role: "Procurement Manager", name: "Arun Kumar", initials: "AK", detail: "Supply chain operations" },
  { role: "Corporate Buyer", name: "Aster & Co.", initials: "AC", detail: "Orders & impact passport" },
];

export default function LoginPage({ onLogin }: { onLogin: (role: UserRole) => void }) {
  const navigate = useNavigate();
  const enterDemo = (role: UserRole) => {
    localStorage.setItem("gramya.role", role);
    onLogin(role);
    navigate("/dashboard");
  };

  return (
    <main className="login-page">
      <section className="login-brand-panel">
        <div className="login-brand"><span className="login-brand-mark"><Sprout size={24} /></span><span>gramya<small>ARTISAN INTELLIGENCE</small></span></div>
        <div className="login-story"><span className="login-eyebrow"><Leaf size={14} /> MADE WITH MEANING</span><h1>Good work.<br /><em>Rooted in</em><br />community.</h1><p>Connecting corporate demand to the hands, skills and livelihoods of rural artisans.</p><div className="login-impact-proof"><span><strong>30</strong><small>artisans</small></span><i /><span><strong>3</strong><small>collectives</small></span><i /><span><strong>8</strong><small>active orders</small></span></div></div>
        <div className="login-brand-foot"><span>Artisan-made, thoughtfully delivered.</span><span>South India · Since 2024</span></div>
        <span className="login-decoration login-decoration-one" /><span className="login-decoration login-decoration-two" />
      </section>
      <section className="login-form-panel">
        <div className="login-form-wrap">
          <span className="login-demo-label"><ShieldCheck size={14} /> SECURE DEMO ENVIRONMENT</span>
          <h2>Welcome to GRAMYA</h2><p>Select a demonstration account to explore the platform.</p>
          <div className="login-account-list">{demoAccounts.map((account) => <button className="login-account" key={account.role} onClick={() => enterDemo(account.role)}><span className={`login-account-avatar login-avatar-${account.initials.toLowerCase()}`}>{account.initials}</span><span className="login-account-copy"><strong>{account.name}</strong><small>{account.detail}</small></span><span className="login-account-role">{account.role}</span><ArrowRight size={15} /></button>)}</div>
          <div className="login-notice"><ShieldCheck size={16} /><span><strong>Demo mode</strong><small>Sign-in is simulated. No credentials are collected or sent to a server.</small></span></div>
          <div className="login-back"><Leaf size={13} /> <span>Small-batch craft. Shared prosperity.</span></div>
        </div>
      </section>
    </main>
  );
}
