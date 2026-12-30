import type { NextConfig } from "next";

const preview = process.env.RAILWAY_PUBLIC_DOMAIN;

const config: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer"],
  allowedDevOrigins: preview ? [preview] : [],
  experimental: { serverActions: { allowedOrigins: preview ? [preview] : [] } },
  devIndicators: false,
  agentRules: false,
  poweredByHeader: false,
};

export default config;
