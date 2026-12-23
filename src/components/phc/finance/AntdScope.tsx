import { ConfigProvider, App as AntApp } from "antd";
import arEG from "antd/locale/ar_EG";
import enUS from "antd/locale/en_US";
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { phcTheme } from "./theme";

// Ant Design is scoped to the finance pages only: wrap a finance page in this and nothing else in the app loads it.
// shortcut: toasts and confirm dialogs still use sonner and ConfirmHost, bridge them if finance pages start using antd message/Modal.
export function AntdScope({ children }: { children: ReactNode }) {
  const { lang } = useI18n();
  const rtl = lang === "ar";
  return (
    <ConfigProvider theme={phcTheme} direction={rtl ? "rtl" : "ltr"} locale={rtl ? arEG : enUS} getPopupContainer={() => document.body}>
      <AntApp component={false}>{children}</AntApp>
    </ConfigProvider>
  );
}
