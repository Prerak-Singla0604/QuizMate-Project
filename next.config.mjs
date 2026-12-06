/** @type {import('next').NextConfig} */
const nextConfig = {
  // Pin the project root. Without this Next.js picks a package-lock.json found higher up
  // (for example in the home folder) as the workspace root and warns about it.
  outputFileTracingRoot: import.meta.dirname,
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
