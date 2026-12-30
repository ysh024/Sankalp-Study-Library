import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(145deg, #10b981 0%, #047857 55%, #022c22 100%)",
          borderRadius: "40px",
        }}
      >
        <svg width="118" height="118" viewBox="0 0 64 64" fill="none">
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
    ),
    { ...size }
  );
}
