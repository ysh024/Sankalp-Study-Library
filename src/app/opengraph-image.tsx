import { ImageResponse } from "next/og";

export const alt = "Sankalp Study Library — Seat Manager";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  const rows = [
    ["p", "p", "f", "p", "d", "p", "p", "f", "p", "p", "p", "d", "f", "p", "p", "p", "p", "f"],
    ["p", "f", "p", "p", "p", "o", "p", "p", "f", "p", "d", "p", "p", "f", "p", "p", "f", "p"],
    ["f", "p", "p", "p", "f", "p", "p", "d", "p", "p", "f", "p", "p", "p", "o", "p", "p", "f"],
    ["p", "p", "p", "f", "p", "p", "f", "p", "p", "p", "p", "f", "p", "d", "p", "p", "p", "x"],
  ];

  const colorMap: Record<string, string> = {
    p: "#3b82f6",
    f: "#34d399",
    d: "#fbbf24",
    o: "#f43f5e",
    x: "#334155",
  };

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #0b1120 0%, #0f172a 55%, #1e1b4b 100%)",
          padding: "64px 72px",
          fontFamily: "sans-serif",
          color: "#ffffff",
        }}
      >
        {/* Left: Brand Logo + Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "56%",
            gap: "24px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            <div
              style={{
                width: "88px",
                height: "88px",
                borderRadius: "24px",
                background: "linear-gradient(145deg, #6366f1 0%, #4f46e5 55%, #312e81 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "2px solid rgba(255,255,255,0.22)",
              }}
            >
              <svg width="58" height="58" viewBox="0 0 64 64" fill="none">
                <path
                  d="M14 26C20.5 26 27 28 32 32V49C27 45.2 20.5 43.2 14 43.2V26Z"
                  fill="#ffffff"
                />
                <path
                  d="M50 26C43.5 26 37 28 32 32V49C37 45.2 43.5 43.2 50 43.2V26Z"
                  fill="#e0e7ff"
                />
                <path
                  d="M32 10L35.2 18.6L43 20.8L35.2 23L32 30.5L28.8 23L21 20.8L28.8 18.6L32 10Z"
                  fill="#facc15"
                />
              </svg>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "30px", fontWeight: 800, letterSpacing: "-0.02em" }}>
                Sankalp Study Library
              </span>
              <span style={{ fontSize: "18px", fontWeight: 600, color: "#a5b4fc" }}>
                Seat Manager
              </span>
            </div>
          </div>

          <div
            style={{
              fontSize: "48px",
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              display: "flex",
            }}
          >
            Smart 72-Seat Library Management
          </div>

          <div
            style={{
              fontSize: "21px",
              lineHeight: 1.4,
              color: "#cbd5e1",
              display: "flex",
            }}
          >
            Live floor plan, fee tracking, 1-page A5 receipts, WhatsApp reminders &amp; attendance.
          </div>

          <div style={{ display: "flex", gap: "12px", marginTop: "6px" }}>
            {["No Double Booking", "Admin + 1 Staff", "Mobile Ready"].map((label) => (
              <div
                key={label}
                style={{
                  display: "flex",
                  padding: "8px 16px",
                  borderRadius: "9999px",
                  background: "rgba(255,255,255,0.09)",
                  border: "1px solid rgba(255,255,255,0.16)",
                  fontSize: "15px",
                  fontWeight: 600,
                  color: "#e2e8f0",
                }}
              >
                {label}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Stylized 4x18 Hall Blueprint Card */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "39%",
            background: "rgba(15,23,42,0.85)",
            border: "1px solid rgba(255,255,255,0.14)",
            borderRadius: "24px",
            padding: "26px",
            gap: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "14px",
              fontWeight: 700,
              color: "#cbd5e1",
            }}
          >
            <span>LIVE HALL MAP</span>
            <span style={{ color: "#34d399" }}>72 SEATS</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {rows.map((r, rIdx) => (
              <div key={rIdx} style={{ display: "flex", flexDirection: "row", gap: "5px" }}>
                {r.map((cell, cIdx) => (
                  <div
                    key={cIdx}
                    style={{
                      width: "16px",
                      height: "24px",
                      borderRadius: "4px",
                      background: colorMap[cell],
                    }}
                  />
                ))}
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: "6px",
              fontSize: "12px",
              color: "#94a3b8",
              fontWeight: 600,
            }}
          >
            <span style={{ color: "#34d399" }}>● Free</span>
            <span style={{ color: "#60a5fa" }}>● Paid</span>
            <span style={{ color: "#fbbf24" }}>● Due</span>
            <span style={{ color: "#fb7185" }}>● Overdue</span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
