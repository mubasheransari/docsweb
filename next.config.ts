import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  webpack: (config, { isServer, webpack }) => {
    if (!isServer) {
      // Some browser-capable libraries (pptxgenjs, exceljs, …) reference Node built-ins in code paths
      // that never run in the browser. Strip the `node:` scheme and stub the modules out for the client bundle.
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^node:/, (res: { request: string }) => { res.request = res.request.replace(/^node:/, ""); }));
      config.resolve.fallback = { ...config.resolve.fallback, fs: false, https: false, http: false, net: false, tls: false, zlib: false, path: false, os: false, stream: false, crypto: false, child_process: false, url: false, buffer: false, util: false };
    }
    return config;
  },
};
export default nextConfig;
