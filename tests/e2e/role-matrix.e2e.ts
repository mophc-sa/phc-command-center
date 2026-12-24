import { test, expect } from "@playwright/test";
import { signInWithCachedSession } from "./fixtures/auth";
import { ALL_ROLES, ROLE_MATRIX, getRoleCredentials, type RoleName } from "./fixtures/roles";

for (const role of ALL_ROLES) {
  test.describe(`role: ${role}`, () => {
    const creds = getRoleCredentials(role as RoleName);

    test.skip(!creds, `Skipping ${role}: TEST_${role.toUpperCase()}_EMAIL/PASSWORD not set`);

    const matrix = ROLE_MATRIX[role as RoleName];

    test("signs in and lands on the correct page (Sprint 1D contract)", async ({ page }) => {
      if (!creds) return;
      const failedRequests: string[] = [];
      page.on("response", (response) => {
        if (response.status() >= 400) failedRequests.push(`${response.status()} ${new URL(response.url()).pathname}`);
      });
      await signInWithCachedSession(page, creds.email, creds.password);

      // Exact landing path per Sprint 1D role landing contract.
      await expect(page).toHaveURL((url) => url.pathname === matrix.landing, { timeout: 10_000 });

      // No console/runtime errors on the landing page.
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      await page.waitForLoadState("networkidle").catch(() => undefined);
      expect(errors, `Console/runtime errors for ${role}: ${errors.join(" | ")}; HTTP paths: ${failedRequests.join(" | ")}`).toEqual([]);
    });

    for (const route of matrix.allow) {
      test(`allowed route ${route} loads (2xx)`, async ({ page }) => {
        if (!creds) return;
        await signInWithCachedSession(page, creds.email, creds.password);
        const resp = await page.goto(route);
        expect(resp?.status(), `expected 2xx for ${route}`).toBeLessThan(400);
        await expect(page).toHaveURL((url) => url.pathname === route);
        await expect(page.locator("body")).not.toContainText(
          /access denied|not authorized|forbidden|permission/i,
        );
      });
    }

    for (const route of matrix.deny) {
      test(`denied route ${route} redirects or shows access-denied`, async ({ page }) => {
        if (!creds) return;
        await signInWithCachedSession(page, creds.email, creds.password);
        await page.goto(route);
        // Client-side route guards resolve asynchronously after page.goto().
        // Wait for either a redirect or an explicit access-denied surface.
        await expect
          .poll(
            async () => {
              const pathname = new URL(page.url()).pathname;
              const body = await page.locator("body").innerText();
              return (
                pathname !== route ||
                /access denied|not authorized|forbidden|permission/i.test(body)
              );
            },
            {
              message: `role ${role} should not fully access ${route}`,
              timeout: 10_000,
            },
          )
          .toBe(true);
      });
    }

    test("Arabic mode renders RTL", async ({ page }) => {
      if (!creds) return;
      await signInWithCachedSession(page, creds.email, creds.password);
      await page.evaluate(() => localStorage.setItem("phc-lang", "ar"));
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    });
  });
}


test.describe("operational UX regression", () => {
  const creds = getRoleCredentials("bd_manager");
  test.skip(!creds, "Requires the isolated intake operator fixture");

  test("the Arabic sidebar is drawn on the right, beside the page", async ({ page }) => {
    // `dir="rtl"` on the document passed on 2026-09-21 while the sidebar sat
    // on the left, over the page. Measure where it is drawn instead. Run on
    // this operator account because it opens app pages without an MFA step.
    if (!creds) return;
    await signInWithCachedSession(page, creds.email, creds.password);
    await page.evaluate(() => localStorage.setItem("phc-lang", "ar"));
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/lead-tender-inbox");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const sidebar = page.locator("aside").first();
    await expect(sidebar).toBeVisible();
    const box = await sidebar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThan(1280 / 2);
    expect(box!.x + box!.width).toBeGreaterThanOrEqual(1280 - 1);
    const main = await page.locator("#main-content").boundingBox();
    expect(main).not.toBeNull();
    // The page must end where the sidebar begins, not run underneath it.
    expect(main!.x + main!.width).toBeLessThanOrEqual(box!.x + 1);
  });

  for (const lang of ["en", "ar"] as const) {
    test(`request form retains input after a failed save (${lang}, mobile)`, async ({ page }) => {
      if (!creds) return;
      await signInWithCachedSession(page, creds.email, creds.password);
      await page.evaluate(language => localStorage.setItem("phc-lang", language), lang);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/lead-tender-inbox");
      await expect(page).toHaveURL(url => url.pathname === "/lead-tender-inbox");
      await page.getByRole("button", { name: lang === "ar" ? "إدخال جديد" : "New Intake", exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.locator("#companyName").fill("Synthetic UX Company");
      await dialog.locator("#projectName").fill("Synthetic UX Project");
      await dialog.locator("#contactName").fill("Synthetic Contact");
      await dialog.locator("#phone").fill("0501234567");
      await dialog.locator("#sourceType").click();
      // Scoped to this field's own listbox: antd keeps a closed Select's options in the DOM.
      await page.locator("#sourceType_list").getByRole("option").first().click();
      // bd_manager can review intake, so the form is the one-step "Save & send
      // to pricing" (2026-12-15): request type and deadline are required, and an
      // unticked BOQ needs the pricing assumption before anything is written.
      await dialog.locator("#requestType").click();
      await page.locator("#requestType_list").getByRole("option").filter({ hasText: "JIH" }).first().click();
      await dialog.locator("#deadline").fill("2026-12-30");
      await dialog.locator("#pricingAssumption").fill("Synthetic unit rate per sign type");
      let rejectedWrites = 0;
      await page.route("**/rest/v1/**", async route => {
        if (route.request().method() === "POST") { rejectedWrites++; await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ message: "Synthetic save unavailable" }) }); }
        else await route.continue();
      });
      await dialog.getByRole("button", { name: lang === "ar" ? "حفظ وإرسال للتسعير" : "Save & send to pricing", exact: true }).click();
      await expect.poll(() => rejectedWrites).toBeGreaterThan(0);
      await expect(dialog.getByRole("alert")).toBeVisible();
      await expect(dialog.locator("#projectName")).toHaveValue("Synthetic UX Project");
      const bounds = await dialog.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(391);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });
  }
});
