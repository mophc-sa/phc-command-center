import { App } from "antd";
import { useI18n } from "@/lib/i18n";

// Toasts and confirm dialogs in the Ant Design look, for any page (AntdProvider wraps the whole app in AppShell).
// Same names and shapes as sonner's toast and ConfirmHost's confirmAction, so call sites barely change.
export function useFinanceUi() {
  const { message, modal } = App.useApp();
  const { lang } = useI18n();
  const ar = lang === "ar";
  return {
    toast: { success: (m: string) => void message.success(m), error: (m: string) => void message.error(m) },
    confirmAction: (text: string) =>
      new Promise<boolean>((resolve) => {
        modal.confirm({
          title: text, centered: true, okText: ar ? "تأكيد" : "Confirm", cancelText: ar ? "إلغاء" : "Cancel",
          okButtonProps: { danger: true }, onOk: () => resolve(true), onCancel: () => resolve(false),
        });
      }),
  };
}
