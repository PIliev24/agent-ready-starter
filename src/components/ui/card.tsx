import * as React from "react";
import { cn } from "@/lib/utils";

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "rounded-lg border border-border bg-card p-5 text-card-foreground shadow-card",
        className,
      )}
      {...props}
    />
  );
}

export { Card };
