import type { Metadata } from "next"
import { origin } from "@/lib/site"

const title = "Du bist zu HomeTrack eingeladen"
const description = "Erstelle deinen eigenen Haushalt und behalte Strom, Gas und Wasser im Blick. Wähle dafür deine eigene E-Mail-Adresse."
const images = [{ url: "/share.png", type: "image/png", width: 1200, height: 630, alt: "HomeTrack – Zählerstände und Verbrauch im Blick" }]

export const metadata: Metadata = {
  title: "Einladung",
  description,
  referrer: "no-referrer",
  openGraph: {
    type: "website", siteName: "HomeTrack", locale: "de_DE",
    url: origin + "/invite", title, description, images,
  },
  twitter: { card: "summary_large_image", title, description, images },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
