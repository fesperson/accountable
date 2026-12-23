import { useEffect, type ReactNode } from "react";
import { Link, NavLink } from "react-router";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";

const SECTIONS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/organizations", label: "Organizations" },
  { to: "/contacts", label: "Contacts" },
  { to: "/deals", label: "Deals" },
  { to: "/pipeline", label: "Pipeline" },
];

/**
 * The Midnight band at the top of every screen: Accountable, the five sections, the light or dark mode button,
 * then the screen's own title and figures.
 */
export function Band({ children, tight }: { children?: ReactNode; tight?: boolean }) {
  return (
    <div className={cn("band bg-midnight text-white", tight ? "px-6" : "px-10")}>
      <header className="flex h-[72px] items-center">
        <Link to="/" className="mr-auto text-[21px] font-bold tracking-[-0.02em]">
          Accountable
        </Link>
        <nav aria-label="Sections" className="flex gap-7">
          {SECTIONS.map((s) => (
            <NavLink
              key={s.to}
              to={s.to}
              end={s.end}
              className={({ isActive }) =>
                cn(
                  "py-1.5 font-medium text-mist hover:text-white",
                  isActive && "font-semibold text-green hover:text-green",
                )
              }
            >
              {s.label}
            </NavLink>
          ))}
        </nav>
        <ThemeToggle />
      </header>
      {children}
    </div>
  );
}

/** A screen title in the band, in Instrument Serif. */
export function BandTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h1 className={cn("font-serif text-[46px] leading-none font-normal", className)}>{children}</h1>;
}

/** A labelled figure in the band, in large JetBrains Mono. */
export function BandFigure({ label, value, testId }: { label: string; value: ReactNode; testId?: string }) {
  return (
    <dl>
      <dt className="text-[14px] font-medium text-mist">{label}</dt>
      <dd className="num text-[29px] leading-[1.2] font-semibold tracking-[-0.045em]" data-testid={testId}>
        {value}
      </dd>
    </dl>
  );
}

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Accountable` : "Accountable";
  }, [title]);
}

/** A screen with its band and the page below. */
export function Page({ band, children, title }: { band: ReactNode; children: ReactNode; title: string }) {
  usePageTitle(title);
  return (
    <div className="min-h-screen bg-page">
      <Band>{band}</Band>
      <main className="px-10 pt-6 pb-10">{children}</main>
    </div>
  );
}

export function Panel({
  children,
  className,
  ...props
}: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn("rounded-[var(--radius-panel)] bg-panel px-[30px] py-7 shadow-panel", className)} {...props}>
      {children}
    </section>
  );
}
