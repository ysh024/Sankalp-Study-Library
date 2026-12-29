import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { LibraryStoreProvider } from "@/lib/data/store";
import { ToastProvider } from "@/components/ui/ToastProvider";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  adjustFontFallback: true,
});

const preHydrationScript = `
(function() {
  try {
    if (localStorage.getItem('sankalp-theme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
    if (localStorage.getItem('sankalp-sidebar-collapsed') === '1') {
      document.documentElement.setAttribute('data-sidebar-collapsed', '1');
    }
  } catch (e) {}
})();
`;

function getMetadataBase(): URL {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000");
  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: "Sankalp Study Library — Seat Manager",
  description:
    "Modern library seat management web app for tracking 72 seats, student records, fees, printable receipts, WhatsApp reminders, and attendance.",
  applicationName: "Sankalp Study Library",
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Sankalp Study Library",
    title: "Sankalp Study Library — Seat Manager",
    description:
      "Live 72-seat floor plan, fee tracking, 1-page A5 receipts, WhatsApp reminders, Excel import/export, and attendance.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Sankalp Study Library — Seat Manager",
    description:
      "Live 72-seat floor plan, fee tracking, 1-page A5 receipts, WhatsApp reminders, Excel import/export, and attendance.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: preHydrationScript }} />
      </head>
      <body className="min-h-full bg-[#eef2f6] text-slate-950 transition-colors dark:bg-[#070b14] dark:text-slate-100">
        <ToastProvider>
          <LibraryStoreProvider>{children}</LibraryStoreProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
