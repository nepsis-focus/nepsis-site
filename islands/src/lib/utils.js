import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/* shadcn/ui cn() helper — merges class names, later utilities win. */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
