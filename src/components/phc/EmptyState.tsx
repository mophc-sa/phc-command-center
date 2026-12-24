import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, Empty } from "antd";

type Action = { label: string; onClick: () => void; icon?: LucideIcon };

/**
 * EmptyState 2.0 — backward-compatible upgrade.
 *
 * Legacy usage (message only) works unchanged.
 * New usage: pass icon + title + description + primaryAction / secondaryAction.
 *
 * Never pass a loading message here — use Skeleton components for loading states.
 */
export function EmptyState({
  // Legacy compat
  message,
  hint,
  // New optional props
  icon: Icon,
  title,
  description,
  primaryAction,
  secondaryAction,
  variant = "empty",
  compact = false,
  className,
}: {
  message?: string;
  hint?: string;
  icon?: LucideIcon;
  title?: string;
  description?: string;
  primaryAction?: Action;
  secondaryAction?: Action;
  variant?: "empty" | "error" | "no-results";
  compact?: boolean;
  className?: string;
}) {
  const displayTitle = title ?? message;
  const displayDesc = description ?? hint;
  const PrimaryIcon = primaryAction?.icon;

  return (
    <div
      role={variant === "error" ? "alert" : undefined}
      className={cn(
        "rounded-lg border border-dashed",
        compact ? "px-4 py-4" : "px-5 py-6",
        variant === "error" ? "border-destructive/30 bg-destructive/5" : "border-border bg-surface/40",
        className,
      )}
    >
      <Empty
        image={Icon ? <Icon className="mx-auto h-8 w-8 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" /> : Empty.PRESENTED_IMAGE_SIMPLE}
        styles={{ image: { height: compact ? 32 : 40, marginBottom: 8 } }}
        style={{ margin: 0 }}
        description={
          displayTitle || displayDesc ? (
            <>
              {displayTitle ? <p className="text-sm font-medium text-foreground">{displayTitle}</p> : null}
              {displayDesc ? <p className="mx-auto mt-0.5 max-w-xs text-xs text-muted-foreground">{displayDesc}</p> : null}
            </>
          ) : null
        }
      >
        {primaryAction || secondaryAction ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {primaryAction ? (
              <Button type="primary" size="small" onClick={primaryAction.onClick} icon={PrimaryIcon ? <PrimaryIcon className="h-3.5 w-3.5" aria-hidden="true" /> : undefined}>
                {primaryAction.label}
              </Button>
            ) : null}
            {secondaryAction ? (
              <Button type="text" size="small" onClick={secondaryAction.onClick}>
                {secondaryAction.label}
              </Button>
            ) : null}
          </div>
        ) : null}
      </Empty>
    </div>
  );
}
