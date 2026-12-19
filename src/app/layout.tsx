import type { Metadata } from "next";
import type { ReactNode } from "react";
import { newsreader, plexMono } from "./fonts";
import "./globals.css";
import "./print.css";

export const metadata: Metadata = {
  title: "koldundev-cv",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${newsreader.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
