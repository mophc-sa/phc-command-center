import { createFileRoute, Link } from "@tanstack/react-router";
import { BarChart3, CalendarDays, FileText, Landmark, LayoutDashboard, Target, Users, Wallet, type LucideIcon } from "lucide-react";
import { Card, Col, Row, Typography } from "antd";
import { useAuth } from "@/hooks/useSupabaseAuth";
import { brand } from "@/components/phc/antd/theme";
import { useI18n } from "@/lib/i18n";
import { canSeeCommandCenter } from "@/lib/roles";
import { canSeeCollections } from "@/lib/contract-billing";

// Image 01 (Omar's CRM review, 2026-11-18): one page that opens the six places
// the sales cycle runs on — from first enquiry to signed contract. The other
// departments' areas follow for the people who work in them; nothing here is a
// new page, every card opens one that exists.
export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "Home — PHC" }, { name: "robots", content: "noindex" }] }),
  component: HomePage,
});

type HomeTile = { to: string; icon: LucideIcon; en: [string, string]; ar: [string, string] };

function HomePage() {
  const { lang } = useI18n();
  const ar = lang === "ar";
  const { roles } = useAuth();
  const sales: HomeTile[] = [
    canSeeCommandCenter(roles)
      ? { to: "/command-center", icon: LayoutDashboard, en: ["Dashboard", "Key sales performance at a glance"], ar: ["لوحة الإدارة", "أهم مؤشرات المبيعات بنظرة"] }
      : { to: "/sales-management", icon: LayoutDashboard, en: ["Dashboard", "Your performance and the team's"], ar: ["لوحة الأداء", "أداؤك وأداء الفريق"] },
    { to: "/my-workspace", icon: CalendarDays, en: ["My Day", "Today's tasks, calls and follow-ups"], ar: ["يومي", "مهام اليوم والاتصالات والمتابعات"] },
    { to: "/opportunities", icon: Target, en: ["Opportunities", "Track and move deals to a signed contract"], ar: ["الفرص", "تابع الصفقات حتى توقيع العقد"] },
    { to: "/quotations", icon: FileText, en: ["Quotations", "Quotations and their revisions"], ar: ["عروض الأسعار", "العروض وإصداراتها"] },
    { to: "/accounts", icon: Users, en: ["Customers", "Companies and the people at them"], ar: ["العملاء", "الشركات والأشخاص المرتبطون بها"] },
    { to: "/reports", icon: BarChart3, en: ["Reports", "Sales, pipeline and the weekly report"], ar: ["التقارير", "المبيعات وخط الفرص والتقرير الأسبوعي"] },
  ];
  const company: HomeTile[] = [
    { to: "/projects", icon: Landmark, en: ["Projects", "Awarded work in production"], ar: ["المشاريع", "الأعمال المرساة في التنفيذ"] },
    ...(canSeeCollections(roles) ? [{ to: "/collections", icon: Wallet, en: ["Finance", "Billing and collections"], ar: ["المالية", "الفوترة والتحصيل"] } as HomeTile] : []),
  ];
  const tile = (c: HomeTile) => {
    const [title, sub] = ar ? c.ar : c.en;
    return (
      <Col key={c.to} xs={24} sm={12} lg={8}>
        <Link to={c.to as never} className="block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Card hoverable className="h-full" styles={{ body: { padding: 20, display: "flex", gap: 16, alignItems: "flex-start" } }}>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ background: brand.goldSoft, color: brand.bronze }}>
              <c.icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-lg font-semibold text-foreground">{title}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{sub}</span>
            </span>
          </Card>
        </Link>
      </Col>
    );
  };
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <Typography.Title level={1} style={{ marginBottom: 4, fontSize: 30 }}>{ar ? "مرحبًا بك في PHC" : "Welcome to PHC"}</Typography.Title>
        <Typography.Text type="secondary" style={{ fontSize: 16 }}>{ar ? "من أول استفسار حتى توقيع العقد." : "From first enquiry to signed contract."}</Typography.Text>
      </div>
      <Row gutter={[16, 16]}>{sales.map(tile)}</Row>
      <div>
        <Typography.Title level={2} type="secondary" style={{ fontSize: 14, marginBottom: 12 }}>{ar ? "أقسام الشركة" : "Company areas"}</Typography.Title>
        <Row gutter={[16, 16]}>{company.map(tile)}</Row>
      </div>
    </div>
  );
}
