import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, MoreHorizontal } from "lucide-react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || action) && (
        <div className="panel-heading">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase().replaceAll(" ", "-");
  return <span className={`status-badge status-${normalized}`}>{status}</span>;
}

export function KpiCard({
  label,
  value,
  change,
  trend = "up",
  icon,
  tone = "green",
  note,
}: {
  label: string;
  value: string;
  change?: string;
  trend?: "up" | "down" | "flat";
  icon: ReactNode;
  tone?: "green" | "sand" | "terracotta" | "sage";
  note?: string;
}) {
  return (
    <article className="kpi-card">
      <div className="kpi-topline">
        <span className="kpi-label">{label}</span>
        <span className={`kpi-icon kpi-icon-${tone}`}>{icon}</span>
      </div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-meta">
        {change && (
          <span className={`kpi-change ${trend === "down" ? "change-down" : ""}`}>
            {trend === "down" ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}
            {change}
          </span>
        )}
        {note && <span className="kpi-note">{note}</span>}
      </div>
    </article>
  );
}

export function PanelMoreButton({ label = "More options" }: { label?: string }) {
  return <span className="icon-button panel-more" aria-hidden="true" title={label}><MoreHorizontal size={18} /></span>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="section-label">{children}</div>;
}
