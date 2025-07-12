import type { Metadata } from "next";
import "./globals.css";


export const metadata: Metadata = {
  title: "Ace Group of Institutions",
  description: "Consultancy and Training",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

