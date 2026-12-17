import { useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Download, QrCode, Star } from "lucide-react";
import { v1Api } from "../api/v1Client";

export default function ArtisanReviewsSection() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const qrWrapRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    v1Api.getMyReviews()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  if (loading || !data) return null;

  const FRONTEND_BASE_URL = (
    import.meta?.env?.VITE_PUBLIC_APP_URL ||
    (import.meta?.env?.PROD ? "https://gramya-gilt.vercel.app" : window.location.origin)
  ).replace(/\/+$/, "");
  const reviewUrl = `${FRONTEND_BASE_URL}/review/${data.reviewToken}`;

  const downloadQr = () => {
    const canvas = qrWrapRef.current?.querySelector("canvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `gramya-artisan-review-qr.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <section className="card" style={{ marginTop: 20 }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 20 }}>
        <div style={{ flex: "1 1 280px" }}>
          <span className="artisan-overline">CUSTOMER FEEDBACK</span>
          <h3 style={{ margin: "2px 0 8px" }}>Customer Reviews &amp; Rating</h3>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <Star size={22} fill="#d97706" color="#d97706" />
            <strong style={{ fontSize: 22 }}>{data.averageRating || 0}</strong>
            <span style={{ opacity: 0.7 }}>({data.totalReviews || 0} reviews)</span>
          </div>

          {data.reviews?.length === 0 ? (
            <p style={{ opacity: 0.75, fontSize: 13 }}>
              No customer reviews yet. Share your QR code on product packaging to collect feedback.
            </p>
          ) : (
            <div style={{ display: "grid", gap: 8, maxHeight: 220, overflowY: "auto" }}>
              {data.reviews.map((rev, idx) => (
                <div key={rev._id || idx} style={{ padding: 10, borderRadius: 8, background: "#f7f7f4", border: "1px solid #e6e7df" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                    <strong>{rev.customerName || "Verified Customer"} · {"★".repeat(rev.rating)}</strong>
                    <span style={{ opacity: 0.65 }}>{rev.createdAt ? new Date(rev.createdAt).toLocaleDateString("en-IN") : ""}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13 }}>{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div ref={qrWrapRef} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: 14, borderRadius: 10, background: "#f7f7f4", border: "1px solid #e6e7df" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600 }}>
            <QrCode size={14} /> My Review QR
          </span>
          <QRCodeCanvas value={reviewUrl} size={132} includeMargin />
          <button type="button" className="button button-secondary button-small" onClick={downloadQr}>
            <Download size={14} /> Download QR
          </button>
        </div>
      </div>
    </section>
  );
}
