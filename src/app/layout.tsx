import type { Metadata } from "next";
import type { ReactNode } from "react";
import { toCvView } from "@/modules/profile/application/cv-view";
import { loadCv } from "@/modules/profile/infrastructure/load-cv";
import { AnalyticsProvider } from "./_shared/analytics-provider";
import { ContactProvider } from "./_shared/contact-context";
import { newsreader, plexMono } from "./fonts";
import "./globals.css";
import "./print.css";

// Only the two public contact fields of the DTO travel to the client (the address stays split, A-03).
const cv = loadCv();
const { emailParts, linkedinUrl } = toCvView(cv, null);

// Title and description come from the CV content, the single source of truth.
export const metadata: Metadata = {
  title: `${cv.name} — ${cv.role}`,
  description: `${cv.name}, ${cv.role}. An interactive CV: ask it questions, check the fit with your role, see how it was built.`,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${newsreader.variable} ${plexMono.variable}`}>
      <body>
        <AnalyticsProvider />
        <ContactProvider value={{ emailParts, linkedinUrl }}>{children}</ContactProvider>
      </body>
    </html>
  );
}
