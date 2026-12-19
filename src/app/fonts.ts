import { IBM_Plex_Mono, Newsreader } from "next/font/google";

// next/font downloads these files at build time and serves them from our own origin:
// no runtime request ever reaches fonts.googleapis.com or fonts.gstatic.com.

/** Display and reading face (DESIGN.md §2). Variable font: weights 400 and 600 come from the wght axis. */
export const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
  adjustFontFallback: true,
  variable: "--font-newsreader",
});

/** Mono face for metadata, figure captions, citations and UI labels (DESIGN.md §2). */
export const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  adjustFontFallback: true,
  variable: "--font-plex-mono",
});
