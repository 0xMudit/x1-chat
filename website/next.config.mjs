/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: { cpus: 2 },
  outputFileTracingRoot: process.cwd(),
  async headers() {
    return [{source:"/admin/:path*",headers:[
      {key:"X-Frame-Options",value:"DENY"},
      {key:"Content-Security-Policy",value:"frame-ancestors 'none'; form-action 'self'; base-uri 'none'"},
      {key:"Referrer-Policy",value:"same-origin"},
      {key:"X-Robots-Tag",value:"noindex, nofollow, noarchive"},
      {key:"Cache-Control",value:"private, no-store"}
    ]}]
  },

};

export default nextConfig;
