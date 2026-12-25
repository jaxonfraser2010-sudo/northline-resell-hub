import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

/** Automated accessibility checks (WCAG 2.2 A and AA rules that a machine can judge). */
const scan = async (page: import("@playwright/test").Page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`);
};

for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1440, height: 900 }]] as const) {
  for (const path of ["/", "/shop", "/products/xerjoff-naxos", "/products/creed-aventus", "/contact", "/policies/returns", "/admin/setup"]) {
    test(`accessible on ${name}: ${path}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(path);
      expect(await scan(page)).toEqual([]);
    });
  }
}

test("the bag is accessible and works from the keyboard", async ({ page }) => {
  await page.goto("/products/arcteryx-beanie-black");
  await page.getByRole("button", { name: /^Add to cart/ }).first().focus();
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog", { name: "Your bag" });
  await expect(drawer.getByText("$50.00 CAD")).toBeVisible();
  expect(await scan(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await page.goto("/checkout");
  await expect(page.getByText("Checkout is not open yet.")).toBeVisible();
  expect(await scan(page)).toEqual([]);
});
