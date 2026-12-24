import { ConfigProvider, App as AntApp } from "antd";
import arEG from "antd/locale/ar_EG";
import enUS from "antd/locale/en_US";
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { phcTheme } from "@/components/phc/antd/theme";

// Ant Design with the PHC theme for the whole signed-in app; AppShell mounts it once.
// shortcut: toasts and confirm dialogs outside finance still use sonner and ConfirmHost, move them to antd page by page.
export function AntdProvider({ children }: { children: ReactNode }) {
  const { lang } = useI18n();
  const rtl = lang === "ar";
  return (
    <ConfigProvider theme={phcTheme} direction={rtl ? "rtl" : "ltr"} locale={rtl ? arEG : enUS} getPopupContainer={() => document.body}>
      <AntApp component={false}>{children}</AntApp>
    </ConfigProvider>
  );
}
