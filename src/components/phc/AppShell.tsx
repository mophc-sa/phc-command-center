import { Link, useRouterState, useNavigate, type LinkProps } from "@tanstack/react-router";
import { useEffect, useState, useCallback, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useI18n, localeFor } from "@/lib/i18n";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { canViewSalesAdmin, canCreateSalesRecords, canSeeCommandCenter, ALL_ROLES, type AppRole } from "@/lib/roles";
import { usePinnedRecords, type PinnedRecord } from "@/hooks/usePinnedRecords";
import { useRecentRecords } from "@/hooks/useRecentRecords";
import { useNotifications } from "@/hooks/useNotifications";
import { badgeLabel, unreadCount } from "@/lib/notifications";
import { useIdleLogout } from "@/hooks/useIdleLogout";
import { canImportMasterList, isBdOrSalesOps, isSalesManager, isSalesTeam, requiresMfa } from "@/lib/roles";
import { canSeePricingNav } from "@/lib/pricing-access";
import { canSeeCollections } from "@/lib/contract-billing";
import { canReadLedger } from "@/lib/finance/ledger-actions";
import { CommandPalette, RECORD_TYPE_ICONS } from "@/components/phc/CommandPalette";
import { NotificationCenter } from "@/components/phc/NotificationCenter";
import { NewIntakeDialog } from "@/components/phc/NewIntakeDialog";
import { FontSizeControl } from "@/components/phc/FontSizeControl";
import { BackButton } from "@/components/phc/BackButton";
import { StatusPill } from "@/components/phc/StatusPill";
import { SectionNav } from "@/components/phc/SectionNav";
import { Avatar, Badge, Button, Drawer, Dropdown, Menu as AntMenu, type MenuProps } from "antd";
import {
  Gauge,
  LayoutDashboard,
  FolderKanban,
  Inbox,
  ShieldCheck,
  Mic,
  LineChart,
  Activity,
  Settings,
  Home,
  Menu,
  Globe,
  LogOut,
  Bell,
  ShieldAlert,
  Building2,
  Contact2,
  Landmark,
  Layers,
  Briefcase,
  Truck,
  Library,
  Bot,
  BookOpen,
  Gavel,
  Award,
  BellRing,
  CalendarDays,
  DatabaseZap,
  Mailbox,
  CalendarClock,
  Search,
  Plus,
  Pin,
  Calculator,
  FileText,
  SlidersHorizontal,
  Wallet,
  TrendingUp,
  Upload,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { brand } from "@/components/phc/antd/theme";

const phcLogo = { url: "/phc-logo.png" };

// ── Nav type system ────────────────────────────────────────────────────────

type NavLink = {
  kind: "link";
  // Typed against the generated route tree rather than `string`. A plain
  // `string` here means the sidebar — every user's primary way through the
  // app — is the one place a link to a route that does not exist compiles
  // cleanly. That is exactly how "/pipeline-overview" survived on the
  // workspace dashboard.
  to: LinkProps["to"];
  /** Search params for view-style entries (e.g. Awarded Projects = won filter). */
  search?: Record<string, string>;
  key: string;
  icon: LucideIcon;
  requireAdmin?: boolean;
  /** Shown only when this returns true for the user's roles (SQL still decides access). */
  showIf?: (roles: readonly AppRole[]) => boolean;
};

type NavButton = {
  kind: "button";
  action: "notifications";
  key: string;
  icon: LucideIcon;
};

type NavItem = NavLink | NavButton;

type NavGroup = {
  key: string;
  fallback: string;
  /** A group with no heading that is not pinned to the bottom. */
  flat?: boolean;
  collapsible?: boolean;
  items: NavItem[];
};

// ── Navigation architecture ────────────────────────────────────────────────

// Phase 1 (PRD 2026-08-12, "Existing Pages — Final Decision"): SALES carries
// exactly four destinations. Everything a salesperson used to reach through a
// duplicated tab or a standalone queue is now either a filtered view of one of
// these four, or an action inside a record.
//
// Routes are NOT deleted when they leave this list — /quotations, /follow-ups,
// /targets, /award-queue and /tender-conversion all keep working, keep their
// data, and stay reachable by direct link and from the ⌘K palette (which
// indexes every page in PAGES, see CommandPalette.tsx). Nav membership and
// route existence are separate concerns; only nav membership changed here.
const NAV_GROUPS: NavGroup[] = [
  // Order from Omar's CRM review, image 02 (2026-11-18): Dashboard · My Day ·
  // Opportunities · Quotations · Customers · Reports, settings at the bottom.
  // The other departments' sections follow, so the company-wide system keeps
  // them; a sales-only user sees only the items marked `sales`.
  {
    key: "navgroup_home",
    fallback: "My work",
    items: [
      { kind: "link",   to: "/home",             key: "nav_home",              icon: Home },
      { kind: "link",   to: "/command-center",   key: "nav_command_center",    icon: LayoutDashboard, showIf: canSeeCommandCenter },
      { kind: "link",   to: "/my-workspace",     key: "nav_my_day",            icon: Briefcase },
      // Calendar and meetings sit with the day's work (image 02: inside My Day).
      { kind: "link",   to: "/calendar",         key: "nav_calendar",          icon: CalendarDays },
      { kind: "link",   to: "/meetings",         key: "nav_meetings",          icon: Mic },
      { kind: "link",   to: "/action-center",    key: "nav_action_center",     icon: BellRing },
      { kind: "link",   to: "/approvals",        key: "nav_approvals",         icon: ShieldCheck },
      { kind: "button", action: "notifications", key: "nav_notifications",     icon: Bell },
    ],
  },
  {
    key: "navgroup_sales",
    fallback: "Sales",
    items: [
      { kind: "link", to: "/opportunities",     key: "nav_opportunities", icon: FolderKanban },
      { kind: "link", to: "/quotations",        key: "nav_quotations",    icon: FileText },
      { kind: "link", to: "/lead-tender-inbox", key: "nav_intake",        icon: Mailbox },
      { kind: "link", to: "/tenders",           key: "nav_tenders",       icon: Gavel },
      // Awarded Projects is a VIEW: the Opportunities list filtered to the
      // awarded stages (verbal award, contract received/signed, won).
      {
        kind: "link",
        to: "/opportunities",
        search: { q: "", stage: "awarded", tier: "all", view: "table" },
        key: "nav_awarded_projects",
        icon: Award,
      },
    ],
  },
  {
    // "Customers" in image 02: companies and the people at them.
    key: "navgroup_crm",
    fallback: "Customers",
    items: [
      { kind: "link", to: "/accounts", key: "nav_accounts", icon: Building2 },
      { kind: "link", to: "/contacts", key: "nav_contacts", icon: Contact2 },
    ],
  },
  {
    key: "navgroup_reports",
    fallback: "Reports & Analysis",
    items: [
      { kind: "link", to: "/sales-management", key: "nav_sales_management", icon: Gauge },
      { kind: "link", to: "/reports", key: "nav_reports", icon: LineChart },
    ],
  },
  {
    // Production owns Projects; the link back to Sales is the won → project handoff.
    key: "navgroup_production",
    fallback: "Production",
    items: [
      { kind: "link", to: "/projects", key: "nav_projects", icon: Landmark },
      { kind: "link", to: "/submittals", key: "nav_submittals", icon: Layers },
    ],
  },
  {
    // Commercial & Finance: the pricing loop and the money after the award.
    key: "navgroup_pricing_finance",
    fallback: "Pricing",
    items: [
      { kind: "link", to: "/pricing", key: "nav_pricing_queue", icon: Calculator, showIf: canSeePricingNav },
      { kind: "link", to: "/pricing/settings", key: "nav_pricing_settings", icon: SlidersHorizontal, showIf: canSeePricingNav },
    ],
  },
  {
    // Finance: the monthly routine (/finance lists the steps in order), then contracts and collection.
    key: "navgroup_finance",
    fallback: "Finance",
    items: [
      { kind: "link", to: "/finance", key: "nav_finance_home", icon: Wallet, showIf: canReadLedger },
      { kind: "link", to: "/ledger-sync", key: "nav_ledger_sync", icon: Upload, showIf: canReadLedger },
      { kind: "link", to: "/ledger-allocation", key: "nav_ledger_allocation", icon: Layers, showIf: canReadLedger },
      { kind: "link", to: "/ledger-reports", key: "nav_ledger_reports", icon: FileText, showIf: canReadLedger },
      { kind: "link", to: "/budget", key: "nav_budget", icon: Calculator, showIf: canReadLedger },
      { kind: "link", to: "/finance-deals", key: "nav_finance_deals", icon: FileText, showIf: canSeeCollections },
      { kind: "link", to: "/collections", key: "nav_collections", icon: Wallet, showIf: canSeeCollections },
      { kind: "link", to: "/project-profit", key: "nav_project_profit", icon: TrendingUp, showIf: canSeePricingNav },
    ],
  },
  {
    key: "navgroup_resources",
    fallback: "Resources",
    items: [
      { kind: "link", to: "/knowledge",         key: "nav_knowledge",         icon: BookOpen },
      { kind: "link", to: "/reference-library", key: "nav_reference_library", icon: Library },
      { kind: "link", to: "/vendors",           key: "nav_vendors",           icon: Truck },
      { kind: "link", to: "/discovery",         key: "nav_discovery",         icon: Inbox },
    ],
  },
  {
    // Administration surfaces, collapsed: not places a salesperson works.
    key: "navgroup_admin",
    fallback: "Admin",
    collapsible: true,
    items: [
      { kind: "link", to: "/ai-agents",       key: "nav_ai_configuration", icon: Bot },
      { kind: "link", to: "/agent-activity",  key: "nav_ai_audit",         icon: Activity },
      { kind: "link", to: "/data-import",     key: "nav_data_import",     icon: DatabaseZap, requireAdmin: true },
      { kind: "link", to: "/data-sync", key: "nav_data_sync", icon: DatabaseZap, showIf: canImportMasterList },
      { kind: "link", to: "/admin-settings",  key: "nav_admin_settings",  icon: ShieldAlert, requireAdmin: true },
    ],
  },
  {
    // Image 02: settings at the bottom, on its own, for everyone.
    key: "navgroup_settings",
    fallback: "",
    items: [{ kind: "link", to: "/settings", key: "nav_settings", icon: Settings }],
  },
];

/** Images 21–28: Dashboard · My Day · Opportunities · Quotations · Customers · Reports, Settings at the bottom. */
function salesTeamNav(manager: boolean, tenders: boolean): NavGroup[] {
  return [
    {
      key: "navgroup_sales_team",
      fallback: "",
      flat: true,
      items: [
        // The salesperson's own dashboard; the sales manager's is the management one.
        { kind: "link", to: manager ? "/command-center" : "/my-dashboard", key: "nav_dashboard", icon: LayoutDashboard },
        { kind: "link", to: "/my-workspace", key: "nav_my_day", icon: Briefcase },
        { kind: "link", to: "/opportunities", key: "nav_opportunities", icon: FolderKanban },
        { kind: "link", to: "/quotations", key: "nav_quotations", icon: FileText },
        { kind: "link", to: "/accounts", key: "nav_customers", icon: Building2 },
        // BD / sales ops and the sales manager enter and follow tenders (Marie, 2026-11-22):
        // without this they could add a tender and never see it again.
        // ... and they review intake: without it the review queue (and every
        // request they entered) was reachable only by link (Marie, 2026-12-16).
        ...(tenders ? [{ kind: "link" as const, to: "/lead-tender-inbox" as const, key: "nav_intake", icon: Mailbox }] : []),
        ...(tenders ? [{ kind: "link" as const, to: "/tenders" as const, key: "nav_tenders", icon: Gavel }] : []),
        { kind: "link", to: "/reports", key: "nav_reports", icon: LineChart },
        { kind: "button", action: "notifications", key: "nav_notifications", icon: Bell },
      ],
    },
    { key: "navgroup_settings", fallback: "", items: [{ kind: "link", to: "/settings", key: "nav_settings", icon: Settings }] },
  ];
}

// Every sidebar path, so a link is not lit when a longer one under it is
// (/pricing must not light up on /pricing/settings).
const NAV_LINK_PATHS: string[] = NAV_GROUPS.flatMap((g) =>
  g.items.flatMap((i) => (i.kind === "link" ? [String(i.to)] : [])),
);

// Admin routes — used to auto-open the admin group when the user is on one
const ADMIN_ROUTE_PREFIXES = [
  "/ai-agents", "/agent-activity", "/data-import", "/admin-settings", "/settings",
];

// Record type → to-path segment mapping (for auto-tracking recents)
const PATH_TO_TYPE: Record<string, PinnedRecord["type"]> = {
  opportunities: "opportunity",
  accounts: "account",
  projects: "project",
};

// ── AppShell ───────────────────────────────────────────────────────────────

export function AppShell({ children }: { children: ReactNode }) {
  const { t, lang, setLang, dir } = useI18n();
  const { user, signOut, roles } = useAuth();
  const nav_ = useNavigate();
  const qc = useQueryClient();
  const path = useRouterState({ select: (s) => s.location.pathname });
  // A nav entry that is a *filtered view* of another entry (Awarded Projects
  // vs Opportunities) needs to know whether its own filter is the one applied.
  // Select a PRIMITIVE: a selector returning a fresh object/Map every call has
  // no stable identity, which makes useRouterState re-render on every store
  // read and can spin into a render loop.
  const currentStage = useRouterState({
    select: (s) => String((s.location.search as Record<string, unknown> | undefined)?.stage ?? ""),
  });

  const canAdmin = canViewSalesAdmin(roles);
  // The sales team gets the seven pages of Omar's images, in that order, flat.
  // A BD manager's Dashboard is the BD dashboard, even with sales-manager authority (Marie, 2026-12-02).
  const groups = isSalesTeam(roles) ? salesTeamNav(isSalesManager(roles) && !roles?.includes("bd_manager"), isSalesManager(roles) || isBdOrSalesOps(roles)) : NAV_GROUPS;
  // Same authority as every other record-creation entry point: pipeline
  // operators plus salespeople. Viewers and system_admin do not get it.
  const canCreate = canCreateSalesRecords(roles);
  const topRole = ALL_ROLES.find((r) => (roles as AppRole[]).includes(r));

  // 30-minute inactivity auto sign-out for sensitive roles only.
  useIdleLogout(requiresMfa(roles), 30, lang);

  // UI state
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [newIntakeOpen, setNewIntakeOpen] = useState(false);

  const { data: notifItems = [] } = useNotifications();
  // Badge on UNREAD, not on total. Before Phase 4 the bell counted every
  // currently-open item, so it never reached zero and stopped meaning anything.
  const notifCount = unreadCount(notifItems);

  const isOnAdminRoute = ADMIN_ROUTE_PREFIXES.some((prefix) => path.startsWith(prefix));
  const [adminOpen, setAdminOpen] = useState(() => canAdmin || isOnAdminRoute);

  // Auto-open admin group when navigating to admin route
  useEffect(() => {
    if (isOnAdminRoute) setAdminOpen(true);
  }, [isOnAdminRoute]);

  // Recents & pins
  const { trackRecent } = useRecentRecords();
  const { pinned } = usePinnedRecords();

  // Auto-track $id page visits from the path
  useEffect(() => {
    const m = path.match(/^\/(opportunities|accounts|projects)\/([0-9a-f-]{36})/i);
    if (!m) return;
    const [, segment, id] = m;
    const type = PATH_TO_TYPE[segment];
    if (!type) return;
    // Try to find the label in React Query cache
    const cached =
      qc.getQueryData<any>(["opportunity", id]) ??
      qc.getQueryData<any>(["company", id]) ??
      qc.getQueryData<any>(["project", id]);
    const label =
      cached?.project_name ??
      cached?.name ??
      cached?.tender_name ??
      (type.charAt(0).toUpperCase() + type.slice(1));
    trackRecent({ id, type, label, to: path, visitedAt: Date.now() });
  }, [path, qc, trackRecent]);

  // Global keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const isActive = useCallback(
    (to: string) =>
      to === "/" ? path === "/" : path === to || path.startsWith(to + "/"),
    [path],
  );

  const tSafe = useCallback(
    (k: string, fallback: string) => {
      const v = t(k as never);
      return v === k ? fallback : v;
    },
    [t],
  );

  // ── Nav items (Ant Design Menu) ─────────────────────────────────────────

  // Two entries can share a path when one of them is a filtered view of the
  // other (Opportunities and Awarded Projects both live on /opportunities).
  // A filtered entry is only "active" when its filter is the one applied, and
  // a link is not lit when a longer sidebar path under it is.
  function isItemActive(n: NavLink) {
    const filterMatches = n.search
      ? currentStage === (n.search.stage ?? "")
      : currentStage === "" || currentStage === "all";
    const deeper = NAV_LINK_PATHS.some(
      (p) => p !== String(n.to) && p.startsWith(String(n.to) + "/") && isActive(p),
    );
    return isActive(n.to ?? "") && filterMatches && !deeper;
  }

  const navIcon = (Icon: LucideIcon) => <Icon size={16} strokeWidth={1.75} aria-hidden="true" />;

  function toMenuItem(n: NavItem): NonNullable<MenuProps["items"]>[number] {
    if (n.kind === "button") {
      return {
        key: n.key,
        icon: navIcon(n.icon),
        label: t(n.key as never),
        onClick: () => { setNotifOpen(true); setMobileOpen(false); },
      };
    }
    return {
      key: n.key,
      icon: navIcon(n.icon),
      label: (
        <Link to={n.to} search={n.search as never} onClick={() => setMobileOpen(false)}>
          {t(n.key as never)}
        </Link>
      ),
    };
  }

  const visibleGroups = groups
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (n) =>
          (!(n.kind === "link" && n.requireAdmin) || canAdmin) &&
          !(n.kind === "link" && n.showIf && !n.showIf(roles as AppRole[])),
      ),
    }))
    .filter((g) => g.items.length > 0);

  // A group with no heading that is not flat (Settings) is pinned to the bottom of the sidebar.
  const bottomGroups = visibleGroups.filter((g) => !g.fallback && !g.flat);
  const mainGroups = visibleGroups.filter((g) => g.fallback || g.flat);

  const selectedKeys = visibleGroups.flatMap((g) =>
    g.items.flatMap((n) => (n.kind === "link" && isItemActive(n) ? [n.key] : [])),
  );

  const mainItems: MenuProps["items"] = [
    ...(pinned.length > 0
      ? [
          {
            type: "group" as const,
            key: "pinned",
            label: t("cmd_pinned"),
            children: pinned.map((r) => ({
              key: `pin:${r.id}`,
              icon: navIcon(RECORD_TYPE_ICONS[r.type] ?? Pin),
              label: (
                <Link to={r.to as never} onClick={() => setMobileOpen(false)}>
                  {r.label}
                </Link>
              ),
            })),
          },
          { type: "divider" as const, key: "pinned-divider" },
        ]
      : []),
    ...mainGroups.map((g) =>
      g.collapsible
        ? { key: g.key, label: tSafe(g.key, g.fallback), children: g.items.map(toMenuItem) }
        : { type: "group" as const, key: g.key, label: g.fallback ? tSafe(g.key, g.fallback) : undefined, children: g.items.map(toMenuItem) },
    ),
  ];

  const collapsibleKeys = mainGroups.filter((g) => g.collapsible).map((g) => g.key);
  const menuStyle = { borderInlineEnd: 0, background: "transparent" };

  // ── Sidebar content ──────────────────────────────────────────────────────

  const sidebar = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="px-4 pt-5 pb-4">
        <Link to="/my-workspace" className="flex items-center gap-3 rounded-lg px-1 py-1 transition-opacity hover:opacity-80">
          <img
            src={phcLogo.url}
            alt="PHC Wayfinding Signs"
            className="h-7 min-w-0 flex-1 object-contain object-left brightness-0"
          />
        </Link>
      </div>

      {/* Search trigger */}
      <div className="px-3 pb-2">
        <Button
          block
          shape="round"
          icon={<Search size={14} aria-hidden="true" />}
          onClick={() => { setPaletteOpen(true); setMobileOpen(false); }}
          aria-label={t("cmd_placeholder")}
          style={{ justifyContent: "flex-start", color: "var(--muted-foreground)" }}
        >
          <span className="flex-1 truncate text-start">{t("cmd_placeholder")}</span>
          <kbd className="hidden select-none rounded bg-surface-2 px-1 py-0.5 font-mono text-2xs text-muted-foreground sm:inline">
            {typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K"}
          </kbd>
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col overflow-y-auto px-1 pb-2" aria-label="Main navigation">
        <AntMenu
          mode="inline"
          items={mainItems}
          selectedKeys={selectedKeys}
          openKeys={adminOpen ? collapsibleKeys : []}
          onOpenChange={(keys) => setAdminOpen(collapsibleKeys.some((k) => keys.includes(k)))}
          style={menuStyle}
        />
        {bottomGroups.length > 0 ? (
          <div className="mt-auto border-t border-border/60 pt-1">
            <AntMenu
              mode="inline"
              items={bottomGroups.flatMap((g) => g.items.map(toMenuItem))}
              selectedKeys={selectedKeys}
              style={menuStyle}
            />
          </div>
        ) : null}
      </nav>

      {/* Footer identity */}
      <div className="border-t border-border/60 px-3 py-3">
        <div className="flex items-center gap-2.5 px-1">
          <Avatar size={32} style={{ background: brand.goldSoft, color: brand.bronze, fontWeight: 600 }}>
            {(user?.email ?? "?").slice(0, 1).toUpperCase()}
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-foreground leading-tight">
              {user?.email ?? ""}
            </div>
            <div className="mt-0.5 text-2xs tracking-[0.02em] text-muted-foreground">
              {topRole ? t(`role_${topRole}` as never) : "—"}
            </div>
          </div>
          <Button
            type="text"
            shape="circle"
            icon={<LogOut size={15} />}
            aria-label={t("sign_out")}
            title={t("sign_out")}
            onClick={async () => {
              await signOut();
              nav_({ to: "/auth", search: { next: "" } });
            }}
          />
        </div>
      </div>
    </div>
  );

  // ── Layout ─────────────────────────────────────────────────────────────

  // The wall board renders bare: no sidebar, no command palette, no bell, no
  // skip link. Not a style choice -- there is nobody at that screen to click
  // any of it, and every control it does not draw is one a passer-by cannot
  // use. The gate above still ran in full, so this is chrome removed, not
  // authorisation skipped.
  //
  // Placed AFTER every hook on purpose: an early return above them would make
  // the hook order depend on the route, which React forbids.
  if (path === "/board") {
    return (
      <div dir={dir} className="bg-background text-foreground">
        {children}
      </div>
    );
  }

  return (
    <div dir={dir} className="min-h-screen bg-background text-foreground">
      {/* Skip-to-main-content (WCAG 2.4.1) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-md focus:border focus:border-border focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:text-foreground focus:shadow-lg"
      >
        {lang === "ar" ? "تخطى إلى المحتوى الرئيسي" : "Skip to main content"}
      </a>

      {/* Sidebar — desktop */}
      <aside
        className={cn(
          "fixed inset-y-0 z-40 hidden w-[15.5rem] bg-sidebar md:block",
          // Already branched on `dir`, so the side is physical on purpose:
          // a logical `end-0` here would flip a second time and land left.
          dir === "rtl"
            ? "right-0 border-l border-sidebar-border"
            : "left-0 border-r border-sidebar-border",
        )}
      >
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        placement={dir === "rtl" ? "right" : "left"}
        size="min(18rem, 85vw)"
        closable={false}
        rootClassName="md:hidden"
        styles={{ body: { padding: 0 } }}
      >
        {sidebar}
      </Drawer>

      {/* Main column */}
      <div className={cn("flex min-h-screen flex-col", dir === "rtl" ? "md:mr-[15.5rem]" : "md:ml-[15.5rem]")}>
        <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-2xl backdrop-saturate-150">
          <div className="flex h-12 items-center gap-3 px-4 md:px-8">
            {/* Mobile hamburger */}
            {/* Visibility sits on a wrapper: antd's runtime CSS outranks a Tailwind display class on the Button itself. */}
            <span className="md:hidden">
              <Button
                shape="circle"
                icon={<Menu size={16} />}
                onClick={() => setMobileOpen(true)}
                aria-label={lang === "ar" ? "فتح القائمة" : "Open navigation"}
              />
            </span>

            <BackButton />

            {/* Desktop status */}
            <div className="hidden items-center gap-3 md:flex">
              <StatusPill tone="positive">● {t("agent_status_running")}</StatusPill>
              <span className="text-xs tracking-[0.02em] text-muted-foreground">
                {t("last_refreshed")}
                <span className="ms-2 normal-case tracking-normal text-foreground">
                  {new Date().toLocaleTimeString(localeFor(lang),
                    { hour: "2-digit", minute: "2-digit" },
                  )}
                </span>
              </span>
            </div>

            {/* Right actions */}
            <div className="ms-auto flex items-center gap-2">
              {/* Asked for on 2026-09-02: "add a homepage button somewhere
                  clear". The logo already linked home, but a logo is a brand
                  mark before it is a control -- people do not click it to
                  navigate, and nothing said they could.
                  "/" is the right target rather than any one page: it lands
                  each role where their day starts, which is what home means
                  here. Labelled on desktop, icon-only where the bar is tight. */}
              <Button
                shape="round"
                icon={<Home size={14} />}
                onClick={() => nav_({ to: "/" })}
                aria-label={t("nav_home")}
                title={t("nav_home")}
              >
                <span className="hidden sm:inline">{t("nav_home")}</span>
              </Button>

              <FontSizeControl />

              {/* Language toggle */}
              <Button shape="round" icon={<Globe size={14} />} onClick={() => setLang(lang === "en" ? "ar" : "en")} aria-label={t("language")}>
                {lang === "en" ? "AR" : "EN"}
              </Button>

              {/* The single entry form (spec §6, D11), mounted in the shell header so it is reachable from every page.
                  Collapses to the quick-actions menu below on narrow screens. */}
              {canCreate ? (
                <span className="hidden sm:inline-flex">
                  <Button type="primary" shape="round" icon={<Plus size={14} />} onClick={() => setNewIntakeOpen(true)}>
                    {t("nav_new_intake")}
                  </Button>
                </span>
              ) : null}

              {/* Quick Actions "+" */}
              <Dropdown
                trigger={["click"]}
                placement={dir === "rtl" ? "bottomLeft" : "bottomRight"}
                menu={{
                  items: [
                    { type: "group", key: "qa", label: t("nav_quick_actions"), children: [
                      ...(canCreate ? [{ key: "intake", icon: <Plus size={14} />, label: t("nav_new_intake"), onClick: () => setNewIntakeOpen(true) }] : []),
                      // Goes to the inbox list itself: "show me the queue", not "create something".
                      { key: "inbox", icon: <Mailbox size={14} />, label: t("nav_intake"), onClick: () => nav_({ to: "/lead-tender-inbox" }) },
                      { key: "activity", icon: <Activity size={14} />, label: t("qa_log_activity"), onClick: () => nav_({ to: "/my-workspace" }) },
                      { key: "follow", icon: <CalendarClock size={14} />, label: t("qa_new_follow_up"), onClick: () => nav_({ to: "/follow-ups" }) },
                      { key: "opp", icon: <FolderKanban size={14} />, label: t("qa_new_opportunity"), onClick: () => nav_({ to: "/opportunities", search: { q: "", stage: "all", tier: "all", view: "cards" } }) },
                    ] },
                  ],
                }}
              >
                <Button shape="circle" icon={<Plus size={14} />} aria-label={t("nav_quick_actions")} />
              </Dropdown>

              {/* Notification bell: badge on UNREAD, not on total. */}
              <Badge count={notifCount > 0 ? badgeLabel(notifCount) : 0} size="small" offset={dir === "rtl" ? [4, 2] : [-4, 2]}>
                <Button
                  shape="circle"
                  icon={<Bell size={14} />}
                  onClick={() => setNotifOpen(true)}
                  aria-label={`${t("notif_title")}${notifCount > 0 ? ` (${notifCount})` : ""}`}
                />
              </Badge>
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 px-4 py-5 md:px-8 md:py-6">
          {children}
        </main>
      </div>

      {/* Global overlays — mounted once at shell level */}
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <NotificationCenter open={notifOpen} onOpenChange={setNotifOpen} />
      {/* ⌥↑/⌥↓ between the sections of a long page (manager feedback 2026-10-19). */}
      <SectionNav />
      {/* Mounted at shell level so the one intake form opens from any page (§6). */}
      {canCreate ? <NewIntakeDialog open={newIntakeOpen} onOpenChange={setNewIntakeOpen} /> : null}
    </div>
  );
}
