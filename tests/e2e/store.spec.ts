import sharp from "sharp";
import { RESALE_DISCLAIMER } from "../../src/content/disclaimer";
import { E2E, PAGES } from "./env";
import { expect, test } from "./fixtures";

const SOON = [
  "Creed Aventus Eau de Parfum", "Yves Saint Laurent Y Le Parfum", "Tom Ford Oud Wood", "Maison Francis Kurkdjian Baccarat Rouge 540 Extrait",
  "Valentino Uomo Born in Roma", "Emporio Armani Stronger With You Intensely", "Versace Eros Eau de Parfum", "Parfums de Marly Layton",
  "Dior Sauvage Elixir", "Louis Vuitton Imagination", "Initio Parfums Privés Side Effect", "Jean Paul Gaultier Le Male Elixir",
];
const origin = { origin: E2E.site };
const flat = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();

for (const width of [360, 820, 1440]) {
  test(`every page fits and loads its pictures at ${width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    for (const path of PAGES) {
      const res = await page.goto(path);
      expect(res!.status(), path).toBe(200);
      await expect(page.locator("h1"), path).toHaveCount(1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} sideways scroll`).toBeLessThanOrEqual(0);
      const broken = await page.evaluate(async () => {
        const images = [...document.images].filter((i) => i.getClientRects().length > 0 && getComputedStyle(i).display !== "none");
        images.forEach((i) => (i.loading = "eager"));
        await Promise.all(images.map((i) => (i.complete ? null : new Promise((r) => ((i.onload = r), (i.onerror = r))))));
        return images.filter((i) => i.naturalWidth === 0).map((i) => i.currentSrc || i.src);
      });
      expect(broken, `${path} pictures`).toEqual([]);
    }
  });
}

test("homepage carries the headline, button and every section", async ({ page }) => {
  await page.goto("/");
  expect(flat(await page.locator("h1").textContent())).toBe("THE NEXT STANDARD IN LUXURY.");
  await expect(page.getByText("Discover a curated selection of designer fragrances and premium accessories.").first()).toBeVisible();
  for (const name of ["New arrivals", "Fragrance", "Accessories", "Featured", "The exclusive collection", "Coming soon", "Chosen, not stocked", "First to know"]) {
    await expect(page.getByRole("heading", { name, exact: true }).first(), name).toBeAttached();
  }
  await page.getByRole("link", { name: "Shop now" }).click();
  await expect(page).toHaveURL("/shop");
});

test("menu works on a phone, and every internal link leads somewhere", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Fragrance" }).click();
  await expect(page).toHaveURL("/collections/fragrances");
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
  const links = new Set<string>();
  for (const path of ["/", "/shop", "/contact", "/products/creed-aventus", "/policies/terms"]) {
    await page.goto(path);
    for (const href of await page.locator("a[href^='/']").evaluateAll((a) => a.map((x) => x.getAttribute("href")!.split("#")[0]!))) links.add(href);
  }
  expect(links.size).toBeGreaterThan(25);
  for (const href of links) expect((await request.get(href)).status(), href).toBe(200);
});

test("prices are exact and in Canadian dollars", async ({ page }) => {
  const prices: Record<string, string> = {
    "xerjoff-naxos": "$250 CAD",
    "maison-francis-kurkdjian-baccarat-rouge-540": "$250 CAD",
    "arcteryx-beanie-black": "$50 CAD",
    "arcteryx-beanie-grey": "$50 CAD",
    "arcteryx-beanie-blue": "$50 CAD",
  };
  await page.goto("/shop");
  for (const [slug, price] of Object.entries(prices)) {
    await expect(page.locator("article", { has: page.locator(`a[href="/products/${slug}"]`) }).getByText(price, { exact: true }), slug).toBeVisible();
  }
  for (const [slug, price] of Object.entries(prices)) {
    await page.goto(`/products/${slug}`);
    await expect(page.getByText(price, { exact: true }).first(), slug).toBeVisible();
    await expect(page.getByRole("button", { name: /^Add to cart/ }).first(), slug).toBeEnabled();
  }
  await page.goto("/products/maison-francis-kurkdjian-baccarat-rouge-540");
  await expect(page.getByText("Being confirmed").first()).toBeVisible(); // bottle size is never guessed
});

test("the twelve coming soon fragrances are labelled and cannot be bought", async ({ page }) => {
  await page.goto("/collections/coming-soon");
  const cards = page.locator("main article");
  await expect(cards).toHaveCount(12);
  for (const name of SOON) await expect(cards.getByRole("link", { name }), name).toBeVisible();
  const slugs = await cards.locator("h2 a, h3 a").evaluateAll((a) => a.map((x) => x.getAttribute("href")!));
  for (const i of slugs.keys()) {
    await expect(cards.nth(i)).toContainText("Out of stock");
    await expect(cards.nth(i)).toContainText("Coming soon");
    await expect(cards.nth(i).getByRole("button")).toHaveCount(0);
  }
  for (const slug of slugs) {
    await page.goto(slug);
    const main = page.locator("main");
    await expect(main.getByText("Currently unavailable.")).toBeVisible();
    await expect(main.getByText("Coming soon", { exact: true }).first()).toBeVisible();
    await expect(main.getByRole("button", { name: "Out of stock" })).toBeDisabled();
    // Related products below may be for sale; this item must not be.
    await expect(main.locator("h1").locator("xpath=ancestor::div[contains(@class,'sticky')]").getByRole("button", { name: /add to cart/i })).toHaveCount(0);
  }
});

test("search, filters and sorting", async ({ page }) => {
  await page.goto("/shop");
  const cards = page.locator("main article");
  await expect(cards).toHaveCount(17);
  await page.getByRole("button", { name: "Available now" }).click();
  await expect(cards).toHaveCount(5);
  await page.getByRole("button", { name: "Accessories", exact: true }).click();
  await expect(cards).toHaveCount(3);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByLabel("Sort").selectOption("price-asc");
  await expect(cards.first()).toContainText("$50 CAD");
  await page.getByLabel("Sort").selectOption("price-desc");
  await expect(cards.first()).toContainText("$250 CAD");
  await page.getByRole("button", { name: "Everything" }).click();
  await page.getByRole("searchbox", { name: "Search this collection" }).fill("arcteryx blue");
  await expect(cards).toHaveCount(1);
  await expect(page).toHaveURL(/q=arcteryx/);
  await page.getByRole("searchbox", { name: "Search this collection" }).fill("zzz");
  await expect(page.getByText("Nothing matches that.")).toBeVisible();
  await page.getByRole("button", { name: "Search" }).first().click();
  await page.getByLabel("Search by brand, name or colour").fill("naxos");
  await page.keyboard.press("Enter");
  await expect(cards).toHaveCount(1);
});

test("bag: add, change, remove, and the sums are right", async ({ page }) => {
  await page.goto("/products/xerjoff-naxos");
  await page.getByRole("button", { name: /^Add to cart/ }).first().click();
  const drawer = page.getByRole("dialog", { name: "Your bag" });
  await expect(drawer.getByText("$250.00 CAD")).toBeVisible();
  await drawer.getByRole("button", { name: "Close" }).click();
  for (const colour of ["black", "grey"]) {
    await page.goto(`/products/arcteryx-beanie-${colour}`);
    await page.getByRole("button", { name: /^Add to cart/ }).first().click();
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: "Close" }).click();
  }
  await expect(page.getByRole("button", { name: "Bag, 3 items" })).toBeVisible();
  await page.goto("/cart");
  const summary = page.getByRole("complementary", { name: "Order summary" });
  await expect(summary.getByText("$350.00")).toBeVisible();
  await page.getByRole("button", { name: /^Remove Naxos.*from bag/ }).click();
  await expect(summary.getByText("$100.00")).toBeVisible();
  // Nothing can be paid for yet, and the page says so.
  await expect(summary.getByRole("button", { name: "Checkout" })).toBeDisabled();
  await expect(summary.getByRole("status")).toContainText("Checkout is not open yet");
  await page.goto("/checkout");
  await expect(page.getByText("Checkout is not open yet.")).toBeVisible();
});

test("the server refuses payment while checkout is closed, and any cross-site request", async ({ request }) => {
  const order = {
    items: [{ id: "00000000-0000-4000-8000-000000000000", quantity: 1 }], acceptTerms: true, expectedTotalCents: 100,
    address: { email: "a@example.com", fullName: "A", line1: "1 St", city: "Moncton", province: "NB", postalCode: "E1C4Z6" },
  };
  expect((await request.post("/api/checkout", { headers: origin, data: order })).status()).toBe(503);
  for (const path of ["/api/checkout", "/api/newsletter", "/api/contact", "/api/notify", "/api/cart"]) {
    expect((await request.post(path, { headers: { origin: "https://evil.example" }, data: {} })).status(), path).toBe(403);
    expect((await request.post(path, { data: {} })).status(), `${path} without origin`).toBe(403);
  }
  expect((await request.post("/api/stripe/webhook", { data: "{}" })).status()).toBe(400);
  expect((await request.get("/api/cron/daily")).status()).toBe(401);
  expect((await request.get("/api/cron/daily", { headers: { authorization: `Bearer ${E2E.cronSecret}` } })).status()).toBe(200);
});

test("newsletter and stock alerts need an unticked box to be ticked", async ({ page }) => {
  await page.goto("/");
  const form = page.locator("form", { has: page.getByRole("button", { name: "Join" }) });
  await expect(form.getByRole("checkbox")).not.toBeChecked();
  await form.getByLabel("Email address").fill("reader@example.com");
  await form.getByRole("button", { name: "Join" }).click();
  await expect(form.getByRole("alert")).toContainText("tick the box");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Join" }).click();
  await expect(page.getByText("You are on the list.")).toBeVisible();

  await page.goto("/products/creed-aventus");
  const notify = page.locator("form", { hasText: "Notify me when available" });
  await expect(notify.getByRole("checkbox")).not.toBeChecked();
  await notify.getByLabel("Email address").fill("reader@example.com");
  await notify.getByRole("button", { name: "Notify me" }).click();
  await expect(notify.getByText("Please tick the box")).toBeVisible();
  await notify.getByRole("checkbox").check();
  await notify.getByRole("button", { name: "Notify me" }).click();
  await expect(page.getByText("We will email you once")).toBeVisible();
});

test("contact forms", async ({ page }) => {
  await page.goto("/contact");
  const form = page.locator("main form");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Enter your name")).toBeVisible();
  await form.getByLabel("Name").fill("Sam Visitor");
  await form.getByLabel("Email").fill("sam@example.com");
  await form.getByLabel("Message").fill("Is the Naxos box included?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Thank you. We have your message.")).toBeVisible();
  await page.getByRole("button", { name: "Send another message" }).click();
  await page.getByRole("button", { name: "About an order" }).click();
  await form.getByLabel("Name").fill("Sam Visitor");
  await form.getByLabel("Email").fill("sam@example.com");
  await form.getByLabel("Message").fill("Where is my order please?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Enter your order number")).toBeVisible();
  await page.getByLabel("Order number").fill("1001");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Thank you. We have your message.")).toBeVisible();
});

test("policies are readable, honest about gaps, and carry the disclaimer", async ({ page }) => {
  for (const slug of ["terms", "privacy", "returns", "shipping", "faq", "authenticity"]) {
    await page.goto(`/policies/${slug}`);
    expect(flat(await page.locator("footer").textContent()), slug).toContain(RESALE_DISCLAIMER);
    const text = flat(await page.locator("main").textContent());
    expect(text.length, slug).toBeGreaterThan(900);
    expect(text, slug).not.toMatch(/\{\{|undefined|\bnull\b|lorem/i);
    if (["terms", "authenticity"].includes(slug)) expect(text, slug).toContain("not affiliated with");
  }
});

test("nothing claims to be authentic, sealed, new or official", async ({ page }) => {
  for (const path of ["/", "/shop", ...PAGES.filter((p) => p.startsWith("/products/"))]) {
    await page.goto(path);
    const text = flat(await page.locator("main").innerText());
    expect(text, path).not.toMatch(/\b(100% authentic|guaranteed authentic|genuine|brand new|factory sealed|official retailer|authorized retailer)\b/i);
  }
  await page.goto("/products/xerjoff-naxos");
  await expect(page.locator("dl").getByText("Not yet stated")).toHaveCount(4);
});

test("link previews show the brand, a picture and a description", async ({ request }) => {
  for (const [path, title] of [["/", "Northline"], ["/shop", "Shop all | Northline"], ["/products/xerjoff-naxos", "Xerjoff Naxos"], ["/collections/coming-soon", "Coming soon | Northline"], ["/policies/faq", "Northline"]] as const) {
    const html = await (await request.get(path, { headers: { "user-agent": "facebookexternalhit/1.1 Instagram" } })).text();
    const meta = (p: string) => html.match(new RegExp(`<meta (?:property|name)="${p}" content="([^"]*)"`))?.[1];
    expect(meta("og:title"), path).toContain(title);
    expect(meta("og:site_name"), path).toBe("Northline");
    expect(meta("og:description")!.length, path).toBeGreaterThan(30);
    expect(meta("twitter:card"), path).toBe("summary_large_image");
    const image = meta("og:image")!;
    expect(image, path).toMatch(/^http:\/\/localhost:3100\//);
    const res = await request.get(image);
    expect(res.headers()["content-type"]).toBe("image/jpeg");
    const body = await res.body();
    expect(body.length).toBeLessThan(300_000); // WhatsApp ignores larger ones
    expect(await sharp(body).metadata()).toMatchObject({ width: 1200, height: 630 });
  }
});

test("search engines: sitemap, robots, product data, real 404s", async ({ request }) => {
  const map = await (await request.get("/sitemap.xml")).text();
  for (const path of PAGES.filter((p) => p !== "/cart")) expect(map, path).toContain(`<loc>${E2E.site}${path === "/" ? "" : path}`);
  expect(map).not.toMatch(/admin|checkout|\/cart/);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain(`Sitemap: ${E2E.site}/sitemap.xml`);
  const html = await (await request.get("/products/xerjoff-naxos")).text();
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]!);
  expect(JSON.stringify(data)).toContain('"priceCurrency":"CAD"');
  for (const path of ["/products/nope", "/collections/nope", "/policies/nope", "/nope/x"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

test("security headers everywhere, strict script policy on sensitive pages", async ({ page, request }) => {
  for (const path of ["/", "/products/xerjoff-naxos", "/checkout", "/admin/setup"]) {
    const h = (await request.get(path, { maxRedirects: 0 })).headers();
    expect(h["strict-transport-security"], path).toContain("max-age=63072000");
    expect(h["x-frame-options"], path).toBe("DENY");
    expect(h["x-content-type-options"], path).toBe("nosniff");
    expect(h["content-security-policy"], path).toContain("frame-ancestors 'none'");
    expect(h["x-powered-by"], path).toBeUndefined();
  }
  for (const path of ["/checkout", "/admin/setup"]) {
    const res = await page.goto(path);
    const csp = res!.headers()["content-security-policy"]!;
    const script = csp.split(";").find((d) => d.trim().startsWith("script-src"))!;
    expect(script, path).toMatch(/'nonce-[\w+/=]+' 'strict-dynamic'/);
    expect(script, path).not.toContain("unsafe-inline");
    expect(res!.headers()["cache-control"], path).toContain("no-store");
  }
  await page.goto("/checkout");
  await expect(page.getByText("Your bag is empty.")).toBeVisible(); // scripts really do run under that policy
  // Rendered per visit behind a loading screen, so the status is sent before the answer is known.
  await page.goto("/order/nope");
  await expect(page.getByRole("heading", { name: /could not find/i })).toBeVisible();
});

test("no secret reaches the browser", async ({ page }) => {
  const bodies: string[] = [];
  page.on("response", async (r) => {
    if (/javascript|html|json/.test(r.headers()["content-type"] ?? "")) bodies.push(await r.text().catch(() => ""));
  });
  for (const path of ["/", "/shop", "/checkout", "/contact"]) await page.goto(path, { waitUntil: "networkidle" });
  const all = bodies.join("\n");
  expect(all.length).toBeGreaterThan(100_000);
  for (const secret of ["sk_test_123", E2E.webhookSecret, E2E.setupToken, E2E.cronSecret, "postgres://"]) expect(all).not.toContain(secret);
});

test("the header stays on one line, clear of the logo, at every width", async ({ page }) => {
  await page.goto("/shop");
  await page.locator("main article").first().getByRole("button").click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Bag, 1 item" })).toBeVisible();
  for (const width of [320, 360, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const { gap, tallest } = await page.evaluate(() => {
      const header = document.querySelector("header")!;
      const logo = header.querySelector('a[aria-label$=" home"] span')!.getBoundingClientRect();
      const others = [...header.querySelectorAll('button, nav a')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
      return {
        gap: Math.min(...others.map((r) => Math.max(logo.left - r.right, r.left - logo.right))),
        tallest: Math.max(...others.map((r) => r.height)),
      };
    });
    expect(gap, `space beside the logo at ${width}px`).toBeGreaterThanOrEqual(16);
    expect(tallest, `height of menu items at ${width}px`).toBeLessThan(44);
  }
});
