/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.scdn.co' }, // Spotify images
      { protocol: 'https', hostname: '**.googleusercontent.com' }, // YouTube/Google avatars
      { protocol: 'https', hostname: 'i.ytimg.com' },
      { protocol: 'https', hostname: '**.mzstatic.com' }, // Apple Music artwork
    ],
  },
};

export default nextConfig;
