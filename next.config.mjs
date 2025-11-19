/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === 'production';

const nextConfig = {
  output: "export", // Enables static export
  basePath: isProd ? "/fc-cm-web-parser" : "",
  assetPrefix: isProd ? "/fc-cm-web-parser/" : "",
  images: {
    unoptimized: true, // Disable image optimization since it's not supported on GitHub Pages
  },
};

export default nextConfig;
