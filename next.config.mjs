/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    ENGINE_API_BASE_URL: process.env.ENGINE_API_BASE_URL || "https://lichess.org",
    ENGINE_API_TOKEN: process.env.ENGINE_API_TOKEN || "",
  },
};

export default nextConfig;
