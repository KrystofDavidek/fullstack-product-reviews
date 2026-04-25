import './globals.css';
import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import { Providers } from '@/providers/providers';
import { SiteHeader } from '@/components/site-header';

export const metadata: Metadata = {
  title: 'Product Reviews',
  description: 'A demo product review system',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans antialiased">
        <Providers>
          <div className="relative flex min-h-screen flex-col">
            <SiteHeader />
            <div className="flex-1">{children}</div>
          </div>
        </Providers>
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
