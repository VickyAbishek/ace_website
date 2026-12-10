import type { Metadata } from "next";
import Script from 'next/script';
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
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;

  return (
    <html lang="en">
      <head>
        {pixelId && (
          <Script
            id="meta-pixel"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                !function(f,b,e,v,n,t,s)
                {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
                n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
                n.queue=[];t=b.createElement(e);t.async=!0;
                t.src=v;s=b.getElementsByTagName(e)[0];
                s.parentNode.insertBefore(t,s)}(window, document,'script',
                'https://connect.facebook.net/en_US/fbevents.js');
                fbq('init', '${pixelId}');
                fbq('track', 'PageView');
              `,
            }}
          />
        )}
      </head>
      <body>
        {pixelId && (
          <noscript>
            <img
              height="1"
              width="1"
              style={{ display: 'none' }}
              src={`https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1`}
              alt=""
            />
          </noscript>
        )}
        {children}
        {process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID && (
          <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID} />
        )}
      </body>
    </html>
  );
}

