import './globals.css';
import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import { Providers } from '@/providers/providers';

export const metadata: Metadata = {
  title: 'Product Reviews',
  description: 'A demo product review system',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
