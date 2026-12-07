import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O painel de compras é HTML estático em public/painel; a raiz continua sendo a demo de voz.
  async rewrites() {
    return [{ source: "/painel", destination: "/painel/index.html" }];
  },
};

export default nextConfig;
