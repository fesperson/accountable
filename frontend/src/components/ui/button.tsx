import { Slot } from "radix-ui";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  primary: "bg-green text-midnight hover:brightness-95",
  secondary: "bg-light text-midnight hover:bg-add",
  danger: "bg-raspberry-dark text-white hover:brightness-110",
  ghost: "bg-transparent text-midnight hover:bg-light",
  band: "bg-white/10 text-white hover:bg-white/20",
  link: "bg-transparent text-green-text underline-offset-2 hover:underline px-0",
} as const;

const SIZES = {
  md: "h-10 px-4 text-[14.5px]",
  sm: "h-8 px-3 text-[13.5px]",
  icon: "h-8 w-8 p-0",
} as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  asChild?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  asChild,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot.Root : "button";
  return (
    <Component
      type={asChild ? undefined : type}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--radius-button)] font-semibold whitespace-nowrap transition-[background-color,filter] duration-100 disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
}
