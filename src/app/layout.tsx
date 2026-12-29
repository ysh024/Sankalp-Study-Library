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

export const metadata: Metadata = {
  title: "Sankalp Study Library — Seat Manager",
  description:
    "Modern high-contrast library seat management web app for tracking 72 seats, fees, attendance, and student records.",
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
