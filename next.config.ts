import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "prisma", "@huggingface/transformers", "onnxruntime-node", "unpdf"],
  devIndicators: false,
};

export default nextConfig;
