import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, Sprout, Star } from "lucide-react";
import { v1Api } from "../api/v1Client";

export default function PublicReviewPage() {
  const { token } = useParams();
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    v1Api.getPublicArtisanReviewInfo(token)
      .then((data) => {
        if (!cancelled) setInfo(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Review page not found.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (comment.trim().length < 3) {
      setError("Please write at least 3 characters of feedback.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await v1Api.submitPublicReview(token, {
        rating,
        comment: comment.trim(),
        customerName: customerName.trim() || undefined,
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={{ minHeight: "100vh", background: "#f7f6f1", display: "grid", placeItems: "center", padding: 16 }}>
      <section className="card" style={{ width: "100%", maxWidth: 460, padding: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, color: "#3d6140" }}>
          <Sprout size={22} />
          <strong style={{ fontSize: 18 }}>Gramya</strong>
          <small style={{ opacity: 0.7 }}>· Artisan Feedback</small>
        </div>

        {loading ? (
          <div className="page-loading" role="status"><span className="loading-dot" /> Loading artisan details...</div>
        ) : error && !info ? (
          <p style={{ color: "#b42318" }}>{error}</p>
        ) : submitted ? (
          <div style={{ textAlign: "center", padding: "16px 0" }}>
            <CheckCircle2 size={44} color="#3d6140" style={{ margin: "0 auto 12px" }} />
            <h2 style={{ margin: "0 0 8px" }}>Thank you for your feedback!</h2>
            <p style={{ opacity: 0.75, margin: 0 }}>
              Your review for <strong>{info?.artisan?.name}</strong> has been recorded.
            </p>
          </div>
        ) : (
          <>
            <div style={{ marginBottom: 18, paddingBottom: 14, borderBottom: "1px solid #e6e7df" }}>
              <h2 style={{ margin: "0 0 4px" }}>{info?.artisan?.name}</h2>
              <p style={{ margin: 0, opacity: 0.75, fontSize: 14 }}>
                {Array.isArray(info?.artisan?.skills) && info.artisan.skills.length
                  ? info.artisan.skills.join(" · ")
                  : "Handcrafted Artisan Work"}
                {info?.artisan?.clusterName ? ` · ${info.artisan.clusterName}` : ""}
              </p>
            </div>

            <form onSubmit={handleSubmit} style={{ display: "grid", gap: 14 }}>
              <div>
                <span style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Your Rating *</span>
                <div style={{ display: "flex", gap: 8 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`Rate ${star} stars`}
                      onClick={() => setRating(star)}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        padding: 4,
                        color: star <= rating ? "#d97706" : "#cbd5e1",
                      }}
                    >
                      <Star size={28} fill={star <= rating ? "#d97706" : "none"} />
                    </button>
                  ))}
                </div>
              </div>

              <label className="form-field">
                <span>Written feedback *</span>
                <textarea
                  required
                  minLength={3}
                  maxLength={1000}
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience with this handcrafted product..."
                  style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid #d5ddd2", resize: "vertical" }}
                />
              </label>

              <label className="form-field">
                <span>Your name (optional)</span>
                <input
                  maxLength={100}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Ananya R."
                />
              </label>

              {error && <p style={{ color: "#b42318", margin: 0, fontSize: 13 }}>{error}</p>}

              <button type="submit" className="button button-primary" disabled={submitting} style={{ minHeight: 44 }}>
                {submitting ? "Submitting..." : "Submit Review"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
