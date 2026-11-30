import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import { cn } from "@/lib/utils";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-inter",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
});

export const viewport: Viewport = {
  colorScheme: "light dark",
};

export const metadata: Metadata = {
  title: "CapiTalk — Connect Beyond Your Department",
  description:
    "Campus-wide random chat platform for students. Meet students across departments in safe, real-time, private conversations.",
  keywords: [
    "CapiTalk",
    "Campus Chat",
    "Student Chat",
    "College Chat",
    "Random Chat",
    "Student Community",
  ],
  icons: {
    icon: [
      { url: "/logo.svg", type: "image/svg+xml" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/logo.svg",
    apple: "/logo.svg",
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var d=document.documentElement,m=localStorage.getItem('capitalk_theme');if(m===null){var r=localStorage.getItem('capitalk-storage');if(r){var p=JSON.parse(r);if(p&&p.state&&typeof p.state.themeMode==='number')m=String(p.state.themeMode);}}if(m==='1'){d.classList.add('dark');d.setAttribute('data-theme','dark');}else{d.classList.remove('dark');d.setAttribute('data-theme','light');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("h-full", "antialiased", inter.variable, "font-sans")} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-[var(--surface-canvas)] text-[var(--text-ink)] selection:bg-[#8ed462] selection:text-[#2c2e2a] transition-colors duration-200">
        {children}
        <SpeedInsights />
        <Analytics />
        {process.env.NODE_ENV === "development" && (
          <Script
            src="//unpkg.com/react-grab/dist/index.global.js"
            crossOrigin="anonymous"
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
