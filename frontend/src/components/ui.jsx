import { ArrowDownRight, ArrowUpRight, MoreHorizontal } from "lucide-react";
import IconButton from "@mui/material/IconButton";
export function PageHeader({ eyebrow, title, description, actions, }) {
    return (<div className="page-header">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>);
}
export function Panel({ title, subtitle, action, children, className = "", }) {
    return (<section className={`panel ${className}`}>
      {(title || action) && (<div className="panel-heading">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </div>)}
      {children}
    </section>);
}
export function StatusBadge({ status }) {
    const safeStatus = status ? String(status) : "UNKNOWN";
    const normalized = safeStatus.toLowerCase().replaceAll(" ", "-");
    return <span className={`status-badge status-${normalized}`}>{safeStatus}</span>;
}
export function KpiCard({ label, value, change, trend = "up", icon, tone = "green", note, }) {
    return (<article className="kpi-card">
      <div className="kpi-topline">
        <span className="kpi-label">{label}</span>
        <span className={`kpi-icon kpi-icon-${tone}`}>{icon}</span>
      </div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-meta">
        {change && (<span className={`kpi-change ${trend === "down" ? "change-down" : ""}`}>
            {trend === "down" ? <ArrowDownRight size={14}/> : <ArrowUpRight size={14}/>}
            {change}
          </span>)}
        {note && <span className="kpi-note">{note}</span>}
      </div>
    </article>);
}
export function PanelMoreButton({ label = "More options" }) {
    return <IconButton
      component="span"
      className="icon-button panel-more"
      aria-hidden="true"
      tabIndex={-1}
      title={label}
      disableRipple
      sx={{
        width: 32,
        height: 32,
        padding: 0,
        borderRadius: "7px",
        color: "#687168",
        cursor: "default",
        "&:hover": { backgroundColor: "transparent", color: "#687168" },
      }}
    ><MoreHorizontal size={18}/></IconButton>;
}
export function SectionLabel({ children }) {
    return <div className="section-label">{children}</div>;
}
