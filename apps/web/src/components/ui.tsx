import type { LucideIcon } from "lucide-react";
import Link from "next/link";

/** A surface for one block of content. `title` and `action` form its header row. */
export function Card({
  title,
  description,
  action,
  children,
  className = "",
  padded = true,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section className={`rounded-[var(--radius-card)] border border-stone-200/80 bg-white shadow-[var(--shadow-card)] ${padded ? "p-5 sm:p-6" : ""} ${className}`}>
      {title || action ? (
        <div className={`mb-4 flex items-start justify-between gap-3 ${padded ? "" : "px-5 pt-5 sm:px-6 sm:pt-6"}`}>
          <div>
            {title ? <h2 className="text-base font-semibold tracking-tight text-stone-900">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-sm text-stone-500">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export type Tone = "stone" | "green" | "amber" | "red" | "blue" | "brand";
const TONES: Record<Tone, string> = {
  stone: "bg-stone-100 text-stone-700 ring-stone-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  brand: "bg-brand-soft text-brand-strong ring-brand-muted",
};

export function Badge({ children, tone = "stone" }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone]}`}>
      {children}
    </span>
  );
}

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50";
export const buttonClass = `${base} bg-brand px-4 py-2.5 text-white shadow-sm hover:bg-brand-strong`;
export const secondaryButtonClass = `${base} border border-stone-200 bg-white px-4 py-2.5 text-stone-800 shadow-sm hover:border-stone-300 hover:bg-stone-50`;
export const ghostButtonClass = `${base} px-3 py-2 text-stone-600 hover:bg-stone-100 hover:text-stone-900`;
/** An input with no width of its own: give it one (`w-48`, `min-w-72`). */
export const fieldClass =
  "rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm shadow-sm placeholder:text-stone-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10";
export const inputClass = `w-full ${fieldClass}`;

export function ButtonLink({
  href,
  children,
  secondary = false,
  icon: Icon,
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  secondary?: boolean;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <Link href={href} className={`${secondary ? secondaryButtonClass : buttonClass} ${className}`}>
      {Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </Link>
  );
}

export function Empty({ children, icon: Icon }: { children: React.ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-dashed border-stone-200 bg-stone-50/60 px-4 py-5 text-sm text-stone-500">
      {Icon ? <Icon className="size-5 shrink-0 text-stone-400" aria-hidden /> : null}
      <div>{children}</div>
    </div>
  );
}

/** Title row at the top of a page: what this page is, and its main actions. */
export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-brand">{eyebrow}</p> : null}
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-[1.75rem]">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-stone-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** One number at a glance. */
export function Stat({
  label,
  value,
  hint,
  icon: Icon,
  tone = "stone",
  href,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
  href?: string;
}) {
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-stone-500">{label}</span>
        {Icon ? <IconChip icon={Icon} tone={tone} /> : null}
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight text-stone-900">{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-stone-500">{hint}</div> : null}
    </>
  );
  const cls = "block rounded-[var(--radius-card)] border border-stone-200/80 bg-white p-4 shadow-[var(--shadow-card)]";
  return href ? (
    <Link href={href} className={`${cls} transition hover:border-stone-300 hover:shadow-[var(--shadow-lift)]`}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function IconChip({ icon: Icon, tone = "stone", size = "md" }: { icon: LucideIcon; tone?: Tone; size?: "md" | "lg" }) {
  const box = size === "lg" ? "size-11 rounded-2xl" : "size-8 rounded-xl";
  const icon = size === "lg" ? "size-5" : "size-4";
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ring-1 ring-inset ${box} ${TONES[tone]}`}>
      <Icon className={icon} aria-hidden />
    </span>
  );
}

/** Segmented tabs that are plain links (the selected one comes from the URL). */
export function Tabs({ items, current }: { items: { id: string; label: string; href: string }[]; current: string }) {
  return (
    <nav className="inline-flex max-w-full overflow-x-auto rounded-xl border border-stone-200 bg-stone-100/70 p-1 text-sm" aria-label="Tabs">
      {items.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          aria-current={t.id === current ? "page" : undefined}
          className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-medium transition ${
            t.id === current ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * A button that unfolds what sits behind it (a form, a long list): the page shows the button only until it is
 * needed. No script: a native <details>.
 */
export function Reveal({
  label,
  icon: Icon,
  children,
  tone = "secondary",
  className = "",
  open,
}: {
  open?: boolean;
  label: React.ReactNode;
  icon?: LucideIcon;
  children: React.ReactNode;
  tone?: "secondary" | "danger" | "ghost";
  className?: string;
}) {
  const look =
    tone === "danger"
      ? `${base} border border-rose-200 bg-white px-4 py-2.5 text-rose-700 hover:bg-rose-50`
      : tone === "ghost"
        ? ghostButtonClass
        : secondaryButtonClass;
  return (
    <details open={open} className={`group ${className}`}>
      <summary className={`${look} cursor-pointer list-none group-open:bg-stone-100 [&::-webkit-details-marker]:hidden`}>
        {Icon ? <Icon className="size-4" aria-hidden /> : null}
        {label}
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}
