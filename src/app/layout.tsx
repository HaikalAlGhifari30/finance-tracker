import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Toaster } from "sonner";
import { cookies } from "next/headers";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "FinTrack - Sistem Keuangan",
  description: "Kelola keuangan Anda dengan mudah dan efisien",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "FinTrack",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: "/icon",
    apple: [
      { url: "/logo.png", sizes: "180x180" }
    ]
  }
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0B6A6D" },
    { media: "(prefers-color-scheme: dark)", color: "#06393B" }
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const theme = cookieStore.get("theme")?.value || "system";
  const isDark = theme === "dark";

  return (
    <html lang="id" className={isDark ? "dark" : ""} suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="google" content="notranslate" />
      </head>
      <body className={`${inter.className} min-h-[100dvh] w-full bg-[#F3F6F6] dark:bg-[#091314] antialiased selection:bg-teal-500/30`} suppressHydrationWarning>
        <ThemeProvider>
          {children}
          <Toaster
            position="top-right"
            richColors
            closeButton
            offset={{
              top: "calc(env(safe-area-inset-top, 0px) + 16px)",
              right: "calc(env(safe-area-inset-right, 0px) + 16px)",
              bottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)",
              left: "calc(env(safe-area-inset-left, 0px) + 16px)",
            }}
            mobileOffset={{
              top: "calc(env(safe-area-inset-top, 0px) + 12px)",
              right: "calc(env(safe-area-inset-right, 0px) + 12px)",
              bottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)",
              left: "calc(env(safe-area-inset-left, 0px) + 12px)",
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
