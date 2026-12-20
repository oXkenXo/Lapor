import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LaporTarif — Pelaporan & Cek Aturan Pungli Parkir",
  description:
    "Platform pelaporan pungli parkir untuk masyarakat umum Indonesia dengan bukti foto privat, pelacakan status tiket, dan panduan aturan resmi.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
