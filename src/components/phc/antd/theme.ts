import type { ThemeConfig } from "antd";
// PHC brand layer over Ant Design: values come from src/styles.css of the app (oklch converted to hex).
// Gold is for fills; text that must read on white or on the gold tint uses the darker bronze.
export const brand = {
  gold: "#BC8546", goldSoft: "#FEEDDB", bronze: "#885627", ink: "#13161B", inkMuted: "#5F6469",
  page: "#F6F5F2", surface: "#FAFAF9", danger: "#B32E2F", info: "#2F6FA8", ok: "#2E7D4F", warn: "#A8690F",
};
export const phcTheme: ThemeConfig = {
  token: {
    colorPrimary: brand.gold, colorLink: brand.bronze, colorLinkHover: brand.gold, colorInfo: brand.info, colorSuccess: brand.ok, colorWarning: brand.warn, colorError: brand.danger,
    colorTextBase: brand.ink, colorTextSecondary: brand.inkMuted, colorBgLayout: brand.page, colorBgContainer: "#FFFFFF",
    colorBorder: "rgba(19,22,27,0.18)", colorBorderSecondary: "rgba(19,22,27,0.09)",
    borderRadius: 10, borderRadiusLG: 16, borderRadiusSM: 8, controlHeight: 36, fontSize: 14,
    fontFamily: '"Lama Sans","Manifa Pro","Inter",system-ui,sans-serif', boxShadowTertiary: "0 1px 2px rgba(19,22,27,0.05)",
  },
  components: {
    Button: { primaryColor: brand.ink, fontWeight: 500, primaryShadow: "none" },
    Menu: { itemSelectedBg: brand.goldSoft, itemSelectedColor: brand.bronze, itemBorderRadius: 10, itemHeight: 40, groupTitleColor: brand.inkMuted },
    Layout: { siderBg: "#FFFFFF", headerBg: "#FFFFFF", headerPadding: "0 24px" },
    Table: { headerBg: brand.surface, headerColor: brand.inkMuted, cellPaddingBlock: 11, rowHoverBg: "#FBF6EF", headerSplitColor: "transparent" },
    Card: { headerFontSize: 15 },
    Tag: { defaultBg: brand.surface },
    Segmented: { itemSelectedBg: brand.goldSoft, itemSelectedColor: brand.bronze },
    Tabs: { itemSelectedColor: brand.bronze, inkBarColor: brand.gold },
    Steps: { colorPrimary: brand.gold },
  },
};
