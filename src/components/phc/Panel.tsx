import { Card } from "antd";
import type { ReactNode } from "react";
import { brand } from "@/components/phc/antd/theme";

// Ant Design Card in the PHC theme; same props as before so every caller keeps working.
export function Panel({
  title,
  subtitle,
  action,
  children,
  tone = "default",
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  /** "attention" = needs a look; "critical" = something is overdue or failing. */
  tone?: "default" | "attention" | "critical";
  className?: string;
}) {
  return (
    <Card
      className={className}
      style={tone === "default" ? undefined : { borderColor: tone === "critical" ? brand.danger : brand.warn }}
      styles={{ header: { paddingBlock: 12 }, title: { whiteSpace: "normal" }, body: { padding: "16px 20px" } }}
      extra={action}
      title={
        <div className="min-w-0 py-1">
          <h3 className="text-xs font-semibold tracking-[0.02em] text-muted-foreground">{title}</h3>
          {subtitle ? <p className="mt-1 text-xs font-normal text-muted-foreground">{subtitle}</p> : null}
        </div>
      }
    >
      {children}
    </Card>
  );
}
