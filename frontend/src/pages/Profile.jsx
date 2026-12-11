import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { KeyRound, Mail, MapPin, Phone, Shield, Sparkles, Sprout, User, UserCheck } from "lucide-react";
import { PageHeader, StatusBadge } from "../components/ui";
import { v1Api } from "../api/v1Client";
import { useToast } from "../components/Toast";

const ROLE_LABELS = {
  SUPER_ADMIN: "Super Admin",
  CLUSTER_MANAGER: "Cluster Manager",
  QUALITY_INSPECTOR: "Quality Inspector",
  PROCUREMENT_MANAGER: "Procurement Manager",
  ARTISAN: "Artisan",
  CORPORATE_BUYER: "Corporate Buyer",
};

const GENDER_LABELS = {
  FEMALE: "Female",
  MALE: "Male",
  OTHER: "Other",
  PREFER_NOT_TO_SAY: "Prefer not to say",
};

export default function ProfilePage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "security" ? "security" : "overview";

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("gramya.user") || "null");
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    let cancelled = false;
    v1Api.getCurrentUser()
      .then((data) => {
        if (cancelled) return;
        if (data?.user) {
          setUser(data.user);
          localStorage.setItem("gramya.user", JSON.stringify(data.user));
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Unable to load profile.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const displayName = user?.name || "Authenticated User";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "U";
  const displayRole = ROLE_LABELS[user?.role] || user?.role || "—";
  const clusterName =
    user?.clusterName ||
    (typeof user?.cluster === "object" && user?.cluster !== null
      ? user.cluster.name || "Assigned"
      : "All / Not assigned");
  const artisanProfile = user?.artisanProfile || null;

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (!passwordForm.currentPassword) {
      toast("Current password is required.", "error");
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      toast("New password must contain at least 8 characters.", "error");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast("New password and confirmation do not match.", "error");
      return;
    }

    setSavingPassword(true);
    try {
      await v1Api.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      toast("Password updated successfully.");
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to update password.", "error");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Account · Profile & Security"
        title="My Profile"
        description="Manage your Gramya ERP account details and security settings."
      />

      {loading && !user ? (
        <div className="page-loading" role="status">
          <span className="loading-dot" />
          Loading profile...
        </div>
      ) : error && !user ? (
        <section className="card">
          <p>{error}</p>
        </section>
      ) : (
        <div style={{ display: "grid", gap: 20, maxWidth: 880 }}>
          <section className="card" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <span className="avatar avatar-admin" style={{ width: 60, height: 60, fontSize: 20 }}>
                {initials}
              </span>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <h2 style={{ margin: 0 }}>{displayName}</h2>
                  <StatusBadge status={user?.isActive === false ? "INACTIVE" : "ACTIVE"} />
                </div>
                <p style={{ margin: "4px 0 0", opacity: 0.75 }}>
                  {displayRole} · {user?.email || "—"}
                </p>
              </div>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className={`button ${activeTab === "overview" ? "button-primary" : "button-secondary"}`}
                onClick={() => setSearchParams({})}
              >
                <User size={15} /> Profile Overview
              </button>
              <button
                type="button"
                className={`button ${activeTab === "security" ? "button-primary" : "button-secondary"}`}
                onClick={() => setSearchParams({ tab: "security" })}
              >
                <KeyRound size={15} /> Change Password
              </button>
            </div>
          </section>

          {activeTab === "overview" ? (
            <>
              <section className="card">
                <h3 style={{ marginTop: 0, marginBottom: 16 }}>Account Information</h3>
                <div className="detail-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
                  <div className="detail-item">
                    <small style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.7 }}>
                      <User size={14} /> Full name
                    </small>
                    <strong>{displayName}</strong>
                  </div>

                  <div className="detail-item">
                    <small style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.7 }}>
                      <Mail size={14} /> Email address
                    </small>
                    <strong>{user?.email || "—"}</strong>
                  </div>

                  <div className="detail-item">
                    <small style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.7 }}>
                      <Shield size={14} /> Role
                    </small>
                    <strong>{displayRole}</strong>
                  </div>

                  <div className="detail-item">
                    <small style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.7 }}>
                      <Sprout size={14} /> Cluster assignment
                    </small>
                    <strong>{clusterName}</strong>
                  </div>

                  <div className="detail-item">
                    <small style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.7 }}>
                      <UserCheck size={14} /> Account status
                    </small>
                    <strong>{user?.isActive === false ? "Inactive" : "Active"}</strong>
                  </div>
                </div>
              </section>

              {artisanProfile && (
                <section className="card">
                  <h3 style={{ marginTop: 0, marginBottom: 16 }}>Personal &amp; Craft Details</h3>
                  <div className="detail-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
                    <div className="detail-item">
                      <small style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.7 }}>
                        <Phone size={14} /> Phone number
                      </small>
                      <strong>{artisanProfile.phone || "—"}</strong>
                    </div>

                    <div className="detail-item">
                      <small style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.7 }}>
                        <User size={14} /> Age
                      </small>
                      <strong>{artisanProfile.age ?? "—"}</strong>
                    </div>

                    <div className="detail-item">
                      <small style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.7 }}>
                        <User size={14} /> Gender
                      </small>
                      <strong>{GENDER_LABELS[artisanProfile.gender] || artisanProfile.gender || "—"}</strong>
                    </div>

                    <div className="detail-item">
                      <small style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.7 }}>
                        <MapPin size={14} /> Address
                      </small>
                      <strong>{artisanProfile.address || "—"}</strong>
                    </div>

                    <div className="detail-item" style={{ gridColumn: "1 / -1" }}>
                      <small style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.7 }}>
                        <Sparkles size={14} /> Craft specializations
                      </small>
                      <strong>
                        {Array.isArray(artisanProfile.skills) && artisanProfile.skills.length
                          ? artisanProfile.skills.join(", ")
                          : "—"}
                      </strong>
                    </div>
                  </div>
                </section>
              )}
            </>
          ) : (
            <section className="card" style={{ maxWidth: 520 }}>
              <h3 style={{ marginTop: 0, marginBottom: 8 }}>Change Password</h3>
              <p style={{ marginTop: 0, marginBottom: 16, opacity: 0.75 }}>
                Update your account password. Use at least 8 characters.
              </p>
              <form className="form-grid" onSubmit={handlePasswordSubmit}>
                <label className="form-field form-full">
                  <span>Current password *</span>
                  <input
                    type="password"
                    required
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                    placeholder="Enter current password"
                  />
                </label>

                <label className="form-field form-full">
                  <span>New password * (min 8 characters)</span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                    placeholder="Enter new password"
                  />
                </label>

                <label className="form-field form-full">
                  <span>Confirm new password *</span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                    placeholder="Re-enter new password"
                  />
                </label>

                <div className="form-full" style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                  <button type="submit" className="button button-primary" disabled={savingPassword}>
                    <KeyRound size={15} /> {savingPassword ? "Updating..." : "Update Password"}
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
