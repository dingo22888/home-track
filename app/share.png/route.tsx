import { ImageResponse } from "next/og"

export const dynamic = "force-static"

export function GET() {
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      width: "100%", height: "100%", background: "#111d30", color: "#f3f7fa" }}>
      <div style={{ display: "flex", alignItems: "center", fontSize: 106, fontWeight: 700, letterSpacing: -5 }}>
        <svg width="150" height="150" viewBox="0 0 32 32" style={{ marginRight: 30 }}>
          <rect width="32" height="32" rx="8" fill="#14264b"/>
          <path d="M4.5 13.5 16 5l11.5 8.5" fill="none" stroke="#94b2ff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
          <g fill="#94b2ff">
            <rect x="7" y="20" width="4.5" height="6.5" rx="1.5"/>
            <rect x="13.75" y="17" width="4.5" height="9.5" rx="1.5"/>
            <rect x="20.5" y="14" width="4.5" height="12.5" rx="1.5"/>
          </g>
        </svg>
        Home<span style={{ color: "#94b2ff" }}>Track</span>
      </div>
      <div style={{ marginTop: 40, fontSize: 46 }}>Zählerstände und Verbrauch im Blick</div>
    </div>,
    { width: 1200, height: 630 }
  )
}
