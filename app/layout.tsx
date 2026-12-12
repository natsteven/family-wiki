import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { Nav } from "./nav";
import { OnboardingBanner } from "./onboarding-banner";
import { FeedbackButton } from "./feedback-button";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Family Wiki",
  description: "Photos, stories, and family tree for the family",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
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
