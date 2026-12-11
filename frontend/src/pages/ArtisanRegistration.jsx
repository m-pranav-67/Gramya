import { useCallback, useEffect, useState } from "react";
import { Plus, Search, UserPlus, X } from "lucide-react";
import { PageHeader, StatusBadge } from "../components/ui";
import { v1Api } from "../api/v1Client";
import { useToast } from "../components/Toast";

export default function ArtisanRegistrationPage() {
  const toast = useToast();
  const [artisans, setArtisans] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("gramya.user") || "{}") || {};
    } catch {
      return {};
    }
  })();
  const isClusterManager = currentUser?.role === "CLUSTER_MANAGER";
  const assignedClusterId =
    typeof currentUser?.cluster === "object" && currentUser?.cluster !== null
      ? currentUser.cluster._id || ""
      : currentUser?.cluster || "";

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    age: "",
    gender: "",
    address: "",
    cluster: assignedClusterId,
    skills: "",
    status: "ACTIVE",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [artisansRes, clustersRes] = await Promise.all([
        v1Api.listArtisans({ page: 1, limit: 100, search: search.trim() || undefined }),
        v1Api.listClusters({ page: 1, limit: 100 }),
      ]);
      setArtisans(artisansRes?.items || []);
      const clusterItems = clustersRes?.items || [];
      setClusters(clusterItems);
      if (!isClusterManager && clusterItems.length > 0) {
        setForm((prev) => (prev.cluster ? prev : { ...prev, cluster: clusterItems[0]._id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load artisans.");
    } finally {
      setLoading(false);
    }
  }, [search, isClusterManager]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const clusterNameById = new Map(clusters.map((c) => [c._id, c.name]));

  const handleSubmit = async (event) => {
    event.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    if (!name) {
      toast("Full name is required.", "error");
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast("A valid email address is required.", "error");
      return;
    }
    if (!form.password || form.password.length < 8) {
      toast("Password must contain at least 8 characters.", "error");
      return;
    }
    if (!isClusterManager && !form.cluster) {
      toast("Please select a cluster.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name,
        email,
        password: form.password,
        phone: form.phone.trim() || undefined,
        age: form.age ? Number(form.age) : undefined,
        gender: form.gender || undefined,
        address: form.address.trim() || undefined,
        skills: form.skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        status: form.status,
      };
      if (!isClusterManager && form.cluster) {
        payload.cluster = form.cluster;
      }
      await v1Api.createArtisan(payload);
      toast(`Artisan ${name} registered successfully.`);
      setModalOpen(false);
      setForm({
        name: "",
        email: "",
        password: "",
        phone: "",
        age: "",
        gender: "",
        address: "",
        cluster: isClusterManager ? assignedClusterId : clusters[0]?._id || "",
        skills: "",
        status: "ACTIVE",
      });
      await loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to register artisan.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Operations · Artisan Accounts"
        title="Artisan Registration"
        description="Register and manage authorized artisan accounts within your assigned scope."
        actions={
          <button className="button button-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> Create Artisan
          </button>
        }
      />

      <section className="card">
        <div className="table-toolbar" style={{ display: "flex", gap: 12, marginBottom: 16 }}>
          <div className="search-input-wrap" style={{ flex: 1, maxWidth: 360, display: "flex", alignItems: "center", gap: 8 }}>
            <Search size={16} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search artisans by name, email, or skill..."
              aria-label="Search artisans"
              style={{ width: "100%" }}
            />
          </div>
        </div>

        {loading ? (
          <div className="page-loading" role="status">
            <span className="loading-dot" /> Loading artisans...
          </div>
        ) : error ? (
          <p>{error}</p>
        ) : artisans.length === 0 ? (
          <p>No artisan accounts found.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Cluster</th>
                  <th>Skills</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {artisans.map((artisan) => (
                  <tr key={artisan._id}>
                    <td><strong>{artisan.name}</strong></td>
                    <td>{artisan.email || "—"}</td>
                    <td>{artisan.phone || "—"}</td>
                    <td>{clusterNameById.get(artisan.cluster) || artisan.cluster || "—"}</td>
                    <td>{Array.isArray(artisan.skills) && artisan.skills.length ? artisan.skills.join(", ") : "—"}</td>
                    <td><StatusBadge status={artisan.status || "ACTIVE"} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="artisan-reg-title">
          <div className="modal-card" style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <div>
                <span className="modal-eyebrow">AUTHORIZED ACCOUNT PROVISIONING</span>
                <h2 id="artisan-reg-title">Register Artisan</h2>
              </div>
              <button className="icon-button" aria-label="Close" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form className="form-grid" onSubmit={handleSubmit}>
              <label className="form-field form-full">
                <span>Full name *</span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Meenakshi P."
                />
              </label>

              <label className="form-field form-full">
                <span>Email address *</span>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="artisan@gramya.org"
                />
              </label>

              <label className="form-field form-full">
                <span>Initial password * (min 8 characters)</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                  placeholder="Set login password for artisan"
                />
              </label>

              <label className="form-field">
                <span>Phone number</span>
                <input
                  value={form.phone}
                  onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="+91 98765 43210"
                />
              </label>

              <label className="form-field">
                <span>Account status</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </label>

              <label className="form-field">
                <span>Age</span>
                <input
                  type="number"
                  min={18}
                  max={100}
                  value={form.age}
                  onChange={(e) => setForm((prev) => ({ ...prev, age: e.target.value }))}
                  placeholder="e.g. 32"
                />
              </label>

              <label className="form-field">
                <span>Gender</span>
                <select
                  value={form.gender}
                  onChange={(e) => setForm((prev) => ({ ...prev, gender: e.target.value }))}
                >
                  <option value="">Select gender</option>
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                  <option value="OTHER">Other</option>
                  <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                </select>
              </label>

              <label className="form-field form-full">
                <span>Address</span>
                <input
                  value={form.address}
                  onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                  placeholder="Village / Town, District, State"
                />
              </label>

              <label className="form-field form-full">
                <span>Cluster *</span>
                {isClusterManager ? (
                  <input
                    readOnly
                    value={clusterNameById.get(assignedClusterId) || "Assigned Cluster"}
                  />
                ) : (
                  <select
                    required
                    value={form.cluster}
                    onChange={(e) => setForm((prev) => ({ ...prev, cluster: e.target.value }))}
                  >
                    <option value="">Select cluster</option>
                    {clusters.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </label>

              <label className="form-field form-full">
                <span>Skills / craft specialization (comma-separated)</span>
                <input
                  value={form.skills}
                  onChange={(e) => setForm((prev) => ({ ...prev, skills: e.target.value }))}
                  placeholder="e.g. Palm weaving, Basketry"
                />
              </label>

              <div className="modal-actions form-full" style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="button button-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary" disabled={submitting}>
                  <UserPlus size={16} /> {submitting ? "Registering..." : "Register Artisan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
