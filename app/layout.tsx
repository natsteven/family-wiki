import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Newsreader } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { Nav } from "./nav";
import { OnboardingBanner } from "./onboarding-banner";
import { FeedbackButton } from "./feedback-button";

const uiFont = Instrument_Sans({
  variable: "--font-ui",
  subsets: ["latin"],
});

const bookFont = Newsreader({
  variable: "--font-book",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: "Family Wiki",
  description: "Photos, stories, and family tree for the family",
  appleWebApp: { title: "Family", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eceee8" },
    { media: "(prefers-color-scheme: dark)", color: "#141917" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${uiFont.variable} ${bookFont.variable}`}>
      <body>
        <Providers>
          <Nav />
          <OnboardingBanner />
          <div className="pb-20">{children}</div>
          <FeedbackButton />
        </Providers>
      </body>
    </html>
  );
}
