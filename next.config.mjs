import { networkInterfaces } from "node:os";

// Development only: lets a phone on the same Wi-Fi use pages such as the test payment page.
const ownAddresses = Object.values(networkInterfaces()).flat().filter((a) => a?.family === "IPv4" && !a.internal).map((a) => a.address);

/** @type {import('next').NextConfig} */
const nextConfig = { output: "standalone", reactStrictMode: true, allowedDevOrigins: ownAddresses, devIndicators: false /* no corner badge in demos */, images: {
  formats: ["image/avif", "image/webp"],
  // Reference photography is hotlinked from Unsplash until Yuwa's own photos land in /public/work.
  remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
} };
export default nextConfig;
