/** @type {import('next').NextConfig} */
// SSR-side / build-time API URL — used by next.config.mjs rewrites and by
// server components (e.g. eval/[runId]/page.tsx). In docker compose this
// resolves to the api service's container DNS; locally it's 127.0.0.1.
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

const nextConfig = {
  // Produces a minimal `.next/standalone/` server bundle for the docker image.
  output: "standalone",
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
  experimental: {
    typedRoutes: false,
  },
};

export default nextConfig;
