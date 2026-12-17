import { useEffect, useMemo, useState } from "react";
import { ExternalLink, MessageCircle, Search, Users } from "lucide-react";
import { PageHeader } from "../components/ui";
import { v1Api } from "../api/v1Client";
import { useToast } from "../components/Toast";

export default function WhatsappUpdatesPage() {
  const toast = useToast();
  const [recipients, setRecipients] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([v1Api.getWhatsappRecipients(), v1Api.getWhatsappTemplates()])
      .then(([recRes, tplRes]) => {
        if (cancelled) return;
        setRecipients(recRes?.items || []);
        setTemplates(tplRes?.items || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load WhatsApp recipients.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return recipients;
    return recipients.filter((r) => r.name.toLowerCase().includes(q));
  }, [recipients, search]);

  const validFiltered = filtered.filter((r) => r.isValidPhone);
  const allValidSelected = validFiltered.length > 0 && validFiltered.every((r) => selectedIds.has(r._id));

  const toggleSelectAll = () => {
    if (allValidSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(validFiltered.map((r) => r._id)));
    }
  };

  const toggleOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedRecipients = recipients.filter((r) => selectedIds.has(r._id) && r.isValidPhone);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Operations · Cluster Communication"
        title="WhatsApp Updates"
        description="Send official Click-to-Chat announcements to artisans in your cluster. You must press Send inside WhatsApp to deliver."
      />

      {loading ? (
        <div className="page-loading" role="status"><span className="loading-dot" /> Loading cluster artisans...</div>
      ) : error ? (
        <section className="card"><p>{error}</p></section>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20 }}>
          <section className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                <Users size={18} /> Artisans ({selectedRecipients.length} selected)
              </h3>
              <button type="button" className="button button-secondary button-small" onClick={toggleSelectAll} disabled={validFiltered.length === 0}>
                {allValidSelected ? "Clear all" : "Select all valid"}
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <Search size={15} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search artisans by name..."
                style={{ width: "100%", padding: "7px 10px", borderRadius: 6, border: "1px solid #d5ddd2" }}
              />
            </div>

            {filtered.length === 0 ? (
              <p style={{ opacity: 0.75 }}>No artisans available in your cluster.</p>
            ) : (
              <div style={{ display: "grid", gap: 8, maxHeight: 360, overflowY: "auto" }}>
                {filtered.map((a) => (
                  <label
                    key={a._id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "8px 10px",
                      borderRadius: 8,
                      border: "1px solid #e6e7df",
                      opacity: a.isValidPhone ? 1 : 0.6,
                      cursor: a.isValidPhone ? "pointer" : "not-allowed",
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <input
                        type="checkbox"
                        disabled={!a.isValidPhone}
                        checked={selectedIds.has(a._id)}
                        onChange={() => toggleOne(a._id)}
                      />
                      <span>
                        <strong style={{ display: "block", fontSize: 13 }}>{a.name}</strong>
                        <small style={{ opacity: 0.75 }}>
                          {a.isValidPhone ? `+${a.normalizedPhone}` : a.phone ? `Invalid: ${a.phone}` : "No WhatsApp number"}
                        </small>
                      </span>
                    </span>
                    <small style={{ opacity: 0.65 }}>{a.clusterName}</small>
                  </label>
                ))}
              </div>
            )}
          </section>

          <section className="card" style={{ display: "grid", gap: 14, alignContent: "start" }}>
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
              <MessageCircle size={18} /> Compose Announcement
            </h3>

            <label className="form-field">
              <span>Announcement template (optional)</span>
              <select
                defaultValue=""
                onChange={(e) => {
                  const tpl = templates.find((t) => t.id === e.target.value);
                  if (tpl) setMessage(tpl.body);
                }}
              >
                <option value="">Choose a template...</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Message ({message.length} characters)</span>
              <textarea
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your cluster announcement..."
                style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #d5ddd2", resize: "vertical" }}
              />
            </label>

            {message.trim() && (
              <div style={{ padding: 10, borderRadius: 8, background: "#f7f7f4", border: "1px solid #e6e7df", fontSize: 13 }}>
                <strong style={{ display: "block", marginBottom: 4 }}>Preview</strong>
                <span>{message}</span>
              </div>
            )}

            <div>
              <strong style={{ display: "block", fontSize: 13, marginBottom: 8 }}>
                Open WhatsApp per recipient ({selectedRecipients.length})
              </strong>
              {selectedRecipients.length === 0 ? (
                <p style={{ opacity: 0.75, fontSize: 13, margin: 0 }}>
                  Select one or more artisans with valid phone numbers to generate WhatsApp Click-to-Chat links.
                </p>
              ) : !message.trim() ? (
                <p style={{ opacity: 0.75, fontSize: 13, margin: 0 }}>
                  Enter a message above to enable WhatsApp links.
                </p>
              ) : (
                <div style={{ display: "grid", gap: 8, maxHeight: 200, overflowY: "auto" }}>
                  {selectedRecipients.map((r) => {
                    const url = `https://wa.me/${r.normalizedPhone}?text=${encodeURIComponent(message.trim())}`;
                    return (
                      <a
                        key={r._id}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => toast(`WhatsApp conversation opened for ${r.name}`)}
                        className="button button-primary button-small"
                        style={{ justifyContent: "space-between", textDecoration: "none" }}
                      >
                        <span>Open WhatsApp · {r.name} (+{r.normalizedPhone})</span>
                        <ExternalLink size={14} />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
