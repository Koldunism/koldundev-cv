"use client";

/**
 * Last resort when the root layout itself fails: it replaces the layout, so it imports neither
 * the layout nor the fonts nor the stylesheet. Same copy, minimal inline styles, no details.
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          padding: "4rem 1.25rem",
          background: "#fff",
          color: "#111",
          fontFamily: "Georgia, serif",
        }}
      >
        <main>
          <h1 style={{ fontSize: "2rem", fontWeight: 400 }}>Something broke on this page.</h1>
          <button
            type="button"
            onClick={reset}
            style={{
              minHeight: "44px",
              padding: "0 1rem",
              border: "1px solid #111",
              background: "#fff",
              color: "#111",
              font: "inherit",
              cursor: "pointer",
            }}
          >
            Reload
          </button>
        </main>
      </body>
    </html>
  );
}
