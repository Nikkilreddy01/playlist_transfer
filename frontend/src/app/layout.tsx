import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import { QueryProvider } from '@/components/providers/query-provider';
import { Navbar } from '@/components/layout/navbar';
import './globals.css';

export const metadata: Metadata = {
  title: 'Playlist Transfer — Move your music anywhere',
  description:
    'Migrate playlists between Spotify, Apple Music, and YouTube Music with intelligent song matching.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen">
        <QueryProvider>
          <Navbar />
          <main className="container py-8">{children}</main>
          <Toaster theme="dark" position="bottom-right" richColors closeButton />
        </QueryProvider>
      </body>
    </html>
  );
}
