import * as React from "react"
import { cn } from "@/lib/utils"

function Kbd({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "inline-flex h-6 min-w-6 select-none items-center justify-center rounded-md border border-border/70 bg-secondary/60 px-1.5 font-mono text-[11px] font-medium text-muted-foreground shadow-[inset_0_-1px_0_hsl(var(--border))]",
        className
      )}
      {...props}
    />
  )
}

export { Kbd }
