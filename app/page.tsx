import type { Metadata } from "next"
import { redirect } from "next/navigation"
import LoginForm from "@/components/login-form"
import { currentMember } from "@/lib/auth"
import { description, origin } from "@/lib/site"

const title = "HomeTrack – Zählerstände und Verbrauch im Blick"
const images = [{ url: "/share", width: 1200, height: 630, alt: title }]

export const metadata: Metadata = {
  title: { absolute: title },
  alternates: { canonical: origin },
  robots: { index: process.env.VERCEL_ENV === "production", follow: true },
  openGraph: { type: "website", siteName: "HomeTrack", locale: "de_DE", url: origin, title, description, images },
  twitter: { card: "summary_large_image", title, description, images },
}

export default async function Home() {
  if (await currentMember()) redirect("/dashboard")
  return <LoginForm home />
}
