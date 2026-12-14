import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils.js";

/* shadcn/ui Badge (MIT), Nepsis tokens. */
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[var(--ds-radius-pill)] px-3 py-1 text-xs font-extrabold transition-colors duration-[var(--ds-duration-fast)]",
  {
    variants: {
      variant: {
        default: "bg-[var(--primary)] text-[var(--primary-foreground)]",
        secondary: "bg-[var(--secondary)] text-[var(--secondary-foreground)]",
        outline: "border border-[var(--border)] text-[var(--foreground)]",
      },
    },
    defaultVariants: { variant: "default" },
  }
);
function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
export { Badge, badgeVariants };
