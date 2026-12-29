/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    const consent = { source: "/oauth/:path*", headers: [
      {key:"Content-Security-Policy", value:"frame-ancestors 'none'"},
      {key:"Referrer-Policy", value:"no-referrer"},
      {key:"Cache-Control", value:"no-store"},
    ] }
    return [consent, {
      source: "/:path*",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
    }]
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
