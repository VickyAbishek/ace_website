import type { Metadata } from "next";
import { GoogleAnalytics } from '@next/third-parties/google';
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Ace Group of Institutions - Study Abroad Consultancy & Education Services",
    template: "%s | Ace Group of Institutions"
  },
  description: "Leading education consultancy helping students achieve their dreams of studying abroad in USA, UK, Canada, and Australia. Expert guidance for university admissions, visa support, and career counseling.",
  keywords: ["study abroad", "education consultancy", "overseas education", "university admissions", "USA universities", "UK universities", "Canada universities", "Australia universities", "student visa", "IELTS", "TOEFL", "career counseling"],
  authors: [{ name: "Ace Group of Institutions" }],
  creator: "Ace Group of Institutions",
  publisher: "Ace Group of Institutions",
  metadataBase: new URL('https://www.acegroupofinstitute.in'),
  alternates: {
    canonical: '/',
  },
  icons: {
    icon: '/logo.svg',
    shortcut: '/logo.svg',
    apple: '/logo.svg',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://www.acegroupofinstitute.in',
    title: 'Ace Group of Institutions - Study Abroad Consultancy',
    description: 'Leading education consultancy helping students achieve their dreams of studying abroad in USA, UK, Canada, and Australia.',
    siteName: 'Ace Group of Institutions',
    images: [{
      url: '/logo.svg',
      width: 1200,
      height: 630,
      alt: 'Ace Group of Institutions Logo',
    }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Ace Group of Institutions - Study Abroad Consultancy',
    description: 'Leading education consultancy helping students achieve their dreams of studying abroad.',
    images: ['/logo.svg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    // Add your verification codes here when you get them
    // google: 'your-google-verification-code',
    // yandex: 'your-yandex-verification-code',
    // bing: 'your-bing-verification-code',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
        {process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID && (
          <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID} />
        )}
      </body>
    </html>
  );
}

