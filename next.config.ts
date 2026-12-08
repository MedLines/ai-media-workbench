import type { NextConfig } from "next";

// The hosted demo (NEXT_PUBLIC_HOSTED_DEMO=1) serves only /demo; the other routes need the local
// database, media files and models, so they redirect there. See src/lib/hosted-demo.ts.
const hostedDemo = process.env.NEXT_PUBLIC_HOSTED_DEMO === '1'

const nextConfig: NextConfig = {
  async redirects() {
    if (!hostedDemo) return []
    return ['/', '/projects', '/projects/:path*', '/workbench-lab/:path*'].map((source) => ({
      source,
      destination: '/demo',
      permanent: false,
    }))
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '500mb',
    },
  },
};

export default nextConfig;
