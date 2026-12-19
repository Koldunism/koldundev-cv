import type { ReactNode } from "react";

/** Shared frame of the 404 and error pages: one `h1` in the document style, then actions. */
export function ErrorPageShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main
      id="main"
      className="mx-auto flex min-h-[60vh] w-full max-w-[1120px] flex-col justify-center gap-8 px-5 py-16 md:px-8 xl:px-16"
    >
      <h1 className="font-serif text-h2 break-words">{title}</h1>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </main>
  );
}

export const actionClass =
  "inline-flex min-h-11 items-center rounded-sm border border-border-strong px-4 font-mono text-ui text-text-primary hover:bg-bg-subtle md:min-h-10";
