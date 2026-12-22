import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

// Text boxes have a visible gray outline, so they're easy to find (spec section 4)
export const fieldClass =
  "w-full rounded-lg border border-outline bg-white px-3 text-[15px] text-ink placeholder:text-soft/70 focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-cerulean aria-[invalid=true]:border-raspberry-dark aria-[invalid=true]:border-2 disabled:bg-light disabled:text-soft";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClass, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldClass, "min-h-24 py-2 leading-snug", className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(fieldClass, "h-10 cursor-pointer pr-8", className)} {...props} />;
}
