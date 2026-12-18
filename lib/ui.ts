// Shared Tailwind class strings. Colours/fonts come from the tokens in
// app/globals.css ("family album" look).

// 16px text on phones: iOS Safari zooms the page on focusing any input
// smaller than that.
export const inputClass =
  "w-full rounded-md border border-border bg-card px-3 py-2.5 text-base outline-none transition-colors focus:border-accent sm:py-2 sm:text-sm";

export const labelClass = "block text-sm font-medium";

export const buttonClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50";

export const secondaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:border-accent hover:text-accent disabled:opacity-50";

export const errorTextClass = "text-sm text-red-700 dark:text-red-400";

export const cardClass = "rounded-lg border border-border bg-card p-4";

// Page scaffolding.
export const mainClass = "mx-auto w-full px-4 pb-12 pt-6 sm:px-8 sm:pt-10";

export const pageTitleClass =
  "font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl";

export const sectionTitleClass = "font-serif text-2xl font-medium tracking-tight";

// Small label above a group (sentence case, not tracked caps).
export const groupLabelClass = "text-sm font-medium text-muted";

export const textLinkClass = "text-sm font-medium text-accent hover:underline";
