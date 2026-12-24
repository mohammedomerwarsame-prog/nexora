/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The browser talks to /pb on this same site; Next.js forwards those calls to PocketBase.
  // This avoids cross-origin and login problems when running in GitHub Codespaces.
  async rewrites() {
    return [
      {
        source: "/pb/:path*",
        destination: `${process.env.PB_INTERNAL_URL ?? "http://127.0.0.1:8090"}/:path*`,
      },
    ];
  },
};

export default nextConfig;
