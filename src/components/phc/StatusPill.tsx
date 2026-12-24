import { Tag } from "antd";
import type { ReactNode } from "react";

type Tone = "neutral" | "attention" | "positive" | "muted" | "danger";

// Ant Design Tag in the PHC theme; the tone names stay so the 75 call sites do not change.
const TONE_COLOR: Record<Tone, string | undefined> = {
  neutral: undefined,
  attention: "warning",
  positive: "success",
  muted: undefined,
  danger: "error",
};

export function StatusPill({
  tone = "neutral",
  children,
  className,
  icon,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <Tag
      color={TONE_COLOR[tone]}
      variant={tone === "muted" ? "outlined" : "filled"}
      icon={icon}
      className={className}
      // Tag ships with an end margin; callers space pills themselves (ms-2, mt-1).
      style={{ marginInlineEnd: 0, borderRadius: 999, background: tone === "muted" ? "transparent" : undefined }}
    >
      {children}
    </Tag>
  );
}
