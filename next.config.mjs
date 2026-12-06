/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/",
          destination: "/index.html",
        },
        {
          source: "/terms-of-use",
          destination: "/terms-of-use.html",
        },
        {
          source: "/privacy-policy",
          destination: "/privacy-policy.html",
        },
        {
          source: "/brand-safety-policy",
          destination: "/brand-safety-policy.html",
        },
        {
          source: "/cookies",
          destination: "/cookies.html",
        },
        {
          source: "/careers",
          destination: "/careers.html",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
