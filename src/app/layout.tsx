import type { Metadata } from "next";
import type { ReactNode } from "react";
import { toCvView } from "@/modules/profile/application/cv-view";
import { loadCv } from "@/modules/profile/infrastructure/load-cv";
import { ContactProvider } from "./(cv)/_components/contact-context";
import { newsreader, plexMono } from "./fonts";
import "./globals.css";
import "./print.css";

export const metadata: Metadata = {
  title: "koldundev-cv",
};

// Only the two public contact fields of the DTO travel to the client (the address stays split, A-03).
const { emailParts, linkedinUrl } = toCvView(loadCv(), null);

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${newsreader.variable} ${plexMono.variable}`}>
      <body>
        <ContactProvider value={{ emailParts, linkedinUrl }}>{children}</ContactProvider>
      </body>
    </html>
  );
}
