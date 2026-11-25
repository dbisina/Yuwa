/** @type {import('next').NextConfig} */
const nextConfig = { reactStrictMode: true, images: {
  formats: ["image/avif", "image/webp"],
  // Reference photography is hotlinked from Unsplash until Yuwa's own photos land in /public/work.
  remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
} };
export default nextConfig;
