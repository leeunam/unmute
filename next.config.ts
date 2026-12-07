import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O painel de compras é HTML estático em public/painel.
  async rewrites() {
    return [{ source: "/painel", destination: "/painel/index.html" }];
  },
  // A raiz é a landing; a demo de voz mora em /voz. Links antigos (/?auto=75) vão para /voz com a mesma query.
  // Só com ?auto: o QR e o post da NewHack chegam com ?utm_… e devem ver a landing.
  async redirects() {
    return [{ source: "/", has: [{ type: "query", key: "auto" }], destination: "/voz", permanent: false }];
  },
};

export default nextConfig;
