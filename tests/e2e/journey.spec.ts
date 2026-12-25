import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Locator, Page } from "@playwright/test";
import sharp from "sharp";
import { E2E } from "./env";
import { expect, test as base } from "./fixtures";

/**
 * The owner sets the store up, customers buy, the owner ships. Steps build on each other.
 * The payment page here is a stand-in (tests/support/fake-stripe.ts). No real payment is made.
 */
const OWNER = { name: "Olive Owner", email: "owner@example.com", password: "maple harbour lantern 42" };
const PACKER = { name: "Pat Packer", email: "packer@example.com", password: "copper window thunder 17" };

const test = base;
test.describe.configure({ mode: "serial" });

let owner: BrowserContext;
let desk: Page;
let adminProblems: string[] = [];
test.beforeAll(async ({ browser }) => {
  owner = await browser.newContext({ baseURL: E2E.site, extraHTTPHeaders: { "x-real-ip": "10.9.9.1" } });
  desk = await owner.newPage();
  desk.on("pageerror", (e) => adminProblems.push(e.message));
  desk.on("console", (m) => m.type() === "error" && adminProblems.push(m.text()));
});
test.afterAll(() => owner.close());
test.afterEach(() => {
  expect(adminProblems, "browser errors in the dashboard").toEqual([]);
  adminProblems = [];
});

const card = (page: Page, title: string) => page.locator("section", { has: page.getByRole("heading", { name: title, exact: true }) });
const save = async (form: Locator, button: string, message: string | RegExp) => {
  await form.getByRole("button", { name: button, exact: true }).click();
  await expect(form.getByRole("status").filter({ hasText: message })).toBeVisible({ timeout: 15_000 });
};
const settingsCard = async (title: string) => {
  await desk.goto("/admin/settings");
  return card(desk, title);
};
const openProduct = async (name: string) => {
  await desk.goto("/admin/products");
  await desk.getByRole("link", { name: new RegExp(name) }).first().click();
  await expect(desk.getByRole("button", { name: "Save product" })).toBeVisible();
  return desk.locator("form", { has: desk.getByRole("button", { name: "Save product" }) });
};
const addToBag = async (page: Page, slug: string) => {
  await page.goto(`/products/${slug}`);
  await page.getByRole("button", { name: /^Add to cart/ }).first().click();
  await expect(page.getByRole("dialog", { name: "Your bag" }).getByText(/CAD/).first()).toBeVisible();
};
const fillAddress = async (page: Page, email = "buyer@example.com") => {
  const form = page.locator("main form");
  await form.getByLabel("Email", { exact: true }).fill(email);
  await form.getByLabel("Full name").fill("Billie Buyer");
  await form.getByLabel("Street address").fill("12 Water St");
  await form.getByLabel("City").fill("Saint John");
  await form.getByLabel("Postal code").fill("e2l 2b3");
  await form.getByLabel("Province or territory").selectOption("NB");
};
const reachPayment = async (page: Page) => {
  await page.goto("/checkout");
  await fillAddress(page);
  await page.getByRole("checkbox", { name: /I have checked my order/ }).check();
  await page.getByRole("button", { name: /^Continue to payment, \$/ }).click();
  await expect(page.getByRole("heading", { name: "Stand-in payment page" })).toBeVisible();
};

test("strangers cannot reach any admin page", async ({ page, request }) => {
  for (const path of ["/admin", "/admin/orders", "/admin/products", "/admin/products/new", "/admin/settings", "/admin/staff", "/admin/content", "/admin/messages", "/admin/audience", "/admin/account"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin\/(login|setup)$/);
  }
  const csv = await request.get("/admin/audience/export", { maxRedirects: 0 });
  expect(csv.status()).not.toBe(200);
  expect(await csv.text()).not.toContain("@example.com");
});

test("only the setup token creates the owner, once", async ({ page }) => {
  await desk.goto("/admin/setup");
  const fill = async (token: string, password: string) => {
    await desk.getByLabel("Setup token").fill(token);
    await desk.getByLabel("Your name").fill(OWNER.name);
    await desk.getByLabel("Email").fill(OWNER.email);
    await desk.getByLabel("Password").fill(password);
    await desk.getByRole("button", { name: "Create account" }).click();
  };
  await fill("wrong-token", OWNER.password);
  await expect(desk.getByText("That setup token is not right.")).toBeVisible();
  await fill(E2E.setupToken, "short");
  await expect(desk.getByText("Use at least 12 characters").first()).toBeVisible();
  await fill(E2E.setupToken, OWNER.password);
  await expect(desk.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(desk.getByText("Checkout stays closed until all of them are.")).toBeVisible();
  await page.goto("/admin/setup");
  await expect(page).toHaveURL("/admin/login");
});

test("the owner fills in business details, shipping and tax", async ({ page }) => {
  const business = await settingsCard("Business details");
  await business.getByLabel("Legal business name").fill("Test Trading Co.");
  await business.getByLabel("Contact email").fill("not-an-email");
  await business.getByRole("button", { name: "Save" }).click();
  await expect(business.getByText(/invalid/i).first()).toBeVisible();
  await expect(business.getByLabel("Legal business name")).toHaveValue("Test Trading Co."); // typing is never lost
  await business.getByLabel("Contact email").fill("hello@example.com");
  await business.getByLabel("Mailing address").fill("1 Example Rd, Fredericton NB");
  await business.getByLabel("Response time").fill("Within 2 days");
  await save(business, "Save", "Saved.");
  const shipping = await settingsCard("Shipping");
  await shipping.getByLabel("Rate per order").fill("15");
  await save(shipping, "Save", "Saved.");
  const tax = await settingsCard("Sales tax");
  await tax.getByLabel("GST/HST status").selectOption("registered");
  await tax.getByRole("button", { name: "Save" }).click();
  await expect(tax.getByText("Add your GST/HST registration number.")).toBeVisible();
  await tax.getByLabel("GST/HST number").fill("123456789 RT0001");
  await save(tax, "Save", "Saved.");
  await page.goto("/contact");
  await expect(page.getByRole("main").getByText("hello@example.com").first()).toBeVisible();
  await page.goto("/policies/shipping");
  await expect(page.getByText("$15.00 CAD per order").first()).toBeVisible();
});

test("the owner confirms stock, size and facts, and swaps in a real photograph", async ({ page }) => {
  let form = await openProduct("Naxos");
  await form.getByLabel("Quantity in stock").fill("3");
  await form.getByLabel("Authenticity").selectOption("seller_verified");
  await form.getByRole("button", { name: "Save product" }).click();
  await expect(form.getByText("Say how it was checked").first()).toBeVisible(); // no bare claims
  await form.getByLabel("How, or by whom").fill("Batch code checked");
  await form.getByLabel("Condition").selectOption("new");
  await save(form, "Save product", "Saved. The store is up to date.");
  form = await openProduct("Baccarat Rouge 540 Eau");
  await form.getByLabel("Quantity in stock").fill("1");
  await form.getByLabel("Size").fill("70 ml");
  await form.getByLabel("Price in CAD").fill("260");
  await save(form, "Save product", "Saved. The store is up to date.");
  form = await openProduct("Beanie – Black");
  await form.getByLabel("Quantity in stock").fill("4");
  await save(form, "Save product", "Saved. The store is up to date.");

  const upload = card(desk, "Pictures").locator("form", { has: desk.getByRole("button", { name: "Upload picture" }) });
  const photo = await sharp({ create: { width: 1200, height: 1500, channels: 3, background: "#777" } }).withExif({ IFD0: { Copyright: "secret-location" } }).jpeg().toBuffer();
  await upload.locator("input[type=file]").setInputFiles({ name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<script>alert(1)</script>") });
  await upload.getByLabel("Describe the picture").fill("Black beanie on a table");
  await upload.getByRole("button", { name: "Upload picture" }).click();
  await expect(upload.getByText("Confirm that you may use this picture.")).toBeVisible();
  await upload.getByRole("checkbox", { name: /I took this picture/ }).check();
  await upload.getByRole("button", { name: "Upload picture" }).click();
  await expect(upload.getByText("That file could not be read as a picture.")).toBeVisible();
  await upload.locator("input[type=file]").setInputFiles({ name: "beanie.jpg", mimeType: "image/jpeg", buffer: photo });
  await upload.getByRole("button", { name: "Upload picture" }).click();
  await expect(card(desk, "Pictures").getByText("main picture, photograph", { exact: true })).toBeVisible();
  await expect(card(desk, "Pictures").getByText(/, illustration$|^illustration$/)).toHaveCount(0); // the stand-ins are gone

  await page.goto("/products/arcteryx-beanie-black");
  const image = page.getByRole("img", { name: "Black beanie on a table" });
  await expect(image).toBeVisible();
  expect(await image.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0);
  await expect(page.getByText("Pictures are illustrations")).toHaveCount(0);
  const preview = await page.request.get("/og/products/arcteryx-beanie-black");
  expect(preview.headers()["content-type"]).toBe("image/jpeg"); // link previews use the new photograph
  await page.goto("/products/maison-francis-kurkdjian-baccarat-rouge-540");
  await expect(page.getByText("$260 CAD").first()).toBeVisible();
  await expect(page.getByText("70 ml").first()).toBeVisible();
  await page.goto("/products/xerjoff-naxos");
  await expect(page.getByText("Checked by us. Batch code checked")).toBeVisible();
});

test("checkout opens in test mode", async ({ page }) => {
  const checkout = await settingsCard("Checkout");
  await checkout.getByRole("checkbox", { name: "Checkout is open" }).check();
  await save(checkout, "Save", "Saved.");
  await desk.goto("/admin");
  await expect(desk.getByRole("heading", { name: "Checkout is open in test mode" })).toBeVisible();
  await addToBag(page, "xerjoff-naxos");
  await page.goto("/cart");
  await expect(page.getByText("Test mode. No real payment will be taken")).toBeVisible();
});

test("a customer buys on a phone: totals, payment, confirmation, stock", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addToBag(page, "xerjoff-naxos");
  await page.goto("/cart");
  await page.getByRole("button", { name: /Increase quantity of Naxos/ }).click();
  await expect(page.getByText("$500.00").first()).toBeVisible();
  await page.getByRole("button", { name: /Increase quantity of Naxos/ }).click();
  await expect(page.getByText("$750.00").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Increase quantity of Naxos/ })).toBeDisabled(); // three in stock
  await page.getByRole("button", { name: /Decrease quantity of Naxos/ }).click();
  await expect(page.getByText("$500.00").first()).toBeVisible();
  await addToBag(page, "arcteryx-beanie-black");

  await page.goto("/checkout");
  const terms = page.getByRole("checkbox", { name: /I have checked my order/ });
  const marketing = page.getByRole("checkbox", { name: /Yes, email me/ });
  await expect(terms).not.toBeChecked();
  await expect(marketing).not.toBeChecked();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByText("Enter a valid email address")).toBeVisible();
  await fillAddress(page);
  await expect(page.getByText("Enter a valid email address")).toHaveCount(0); // goes away once it is being fixed
  await page.getByLabel("Province or territory").selectOption("ON");
  await expect(page.getByRole("complementary", { name: "Order summary" }).getByText("HST 13%")).toBeVisible();
  await terms.check();
  await page.getByRole("button", { name: /^Continue to payment, \$/ }).click();
  await expect(page.getByText("This postal code is not in the province you chose")).toBeVisible();
  await page.getByLabel("Province or territory").selectOption("NB");
  const summary = page.getByRole("complementary", { name: "Order summary" });
  // 2 x 250 + 50 = 550, + 15 shipping = 565, + 15% HST 84.75 = 649.75
  for (const amount of ["$550.00", "$15.00", "$84.75", "$649.75"]) await expect(summary.getByText(amount, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Continue to payment, $649.75 CAD" }).click();
  await expect(page.locator("#amount")).toHaveText("64975");
  await page.getByRole("button", { name: "Pay", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Thank you. Your order is confirmed." })).toBeVisible();
  await expect(page.getByText("Test order. No money was charged")).toBeVisible();
  await expect(page.getByText("$649.75")).toBeVisible();
  await expect(page.getByRole("button", { name: "Bag, empty" })).toBeVisible();
  await page.goto("/products/xerjoff-naxos");
  await page.getByRole("button", { name: /^Add to cart/ }).first().click();
  await page.goto("/cart");
  await expect(page.getByRole("button", { name: /Increase quantity of Naxos/ })).toBeDisabled(); // one left
});

test("the payment still lands when Stripe's message is lost", async ({ page }) => {
  await addToBag(page, "maison-francis-kurkdjian-baccarat-rouge-540");
  await reachPayment(page);
  await page.getByRole("button", { name: "Pay, webhook lost" }).click();
  await expect(page.getByRole("heading", { name: "Thank you. Your order is confirmed." })).toBeVisible({ timeout: 15_000 });
  // That was the only bottle, so the whole store now says so.
  await page.goto("/products/maison-francis-kurkdjian-baccarat-rouge-540");
  await expect(page.getByRole("button", { name: "Out of stock" })).toBeDisabled();
  await page.goto("/shop?stock=available");
  await expect(page.locator("main article")).toHaveCount(4);
  await desk.goto("/admin/products");
  await expect(desk.locator("main li").filter({ hasText: "Baccarat Rouge 540 Eau" })).toContainText("Sold out");
});

test("a held item is protected, then returned when its buyer goes back", async ({ page, browser }) => {
  await addToBag(page, "xerjoff-naxos");
  await page.goto("/checkout");
  const rivalContext = await browser.newContext({ baseURL: E2E.site, extraHTTPHeaders: { "x-real-ip": "10.8.8.8" } });
  const rival = await rivalContext.newPage();
  await addToBag(rival, "xerjoff-naxos");
  await rival.goto("/checkout");
  await fillAddress(rival, "rival@example.com");
  await rival.getByRole("checkbox", { name: /I have checked my order/ }).check();
  await expect(rival.getByRole("button", { name: /^Continue to payment, \$/ })).toBeEnabled();

  await reachPayment(page); // the last one is now held
  await rival.getByRole("button", { name: /^Continue to payment, \$/ }).click();
  await expect(rival.getByRole("alert").filter({ hasText: /no longer available/ })).toBeVisible();

  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL("/cart");
  await reachPayment(page); // the first hold is released before a new one starts
  await page.getByRole("button", { name: "Pay", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Thank you. Your order is confirmed." })).toBeVisible();
  await rivalContext.close();
});

test("the server ignores tampered prices, quantities and unavailable items", async ({ request, page }) => {
  const id = async (slug: string) => {
    await page.goto(`/products/${slug}`);
    const html = await page.content();
    return html.match(/"productId\\?":\\?"([0-9a-f-]{36})/)?.[1] ?? html.match(/\{\\"id\\":\\"([0-9a-f-]{36})\\",\\"name/)![1]!;
  };
  const beanie = await id("arcteryx-beanie-black");
  const aventus = await id("creed-aventus");
  const post = (items: object[], expectedTotalCents: number, extra: object = {}) =>
    request.post("/api/checkout", {
      headers: { origin: E2E.site },
      data: { items, expectedTotalCents, acceptTerms: true, address: { email: "x@example.com", fullName: "X", line1: "1 St", city: "Moncton", province: "NB", postalCode: "E1C4Z6" }, ...extra },
    });
  const cheap = await post([{ id: beanie, quantity: 1, unitCents: 1, priceCents: 1 }], 1);
  expect(cheap.status()).toBe(409);
  expect((await cheap.json()).code).toBe("changed");
  expect((await post([{ id: aventus, quantity: 1 }], 100)).status()).toBe(409);
  expect((await post([{ id: beanie, quantity: 99 }], 100)).status()).toBe(409);
  for (const quantity of [0, -1, 1.5]) expect((await post([{ id: beanie, quantity }], 100)).status()).toBe(422);
  expect((await post([{ id: beanie, quantity: 1 }], 7475, { acceptTerms: false })).status()).toBe(422);
  const quote = await request.post("/api/cart", { headers: { origin: E2E.site }, data: { items: [{ id: aventus, quantity: 1 }] } });
  expect(await quote.json()).toMatchObject({ lines: [{ state: "unavailable" }], totals: { subtotalCents: 0 } });
});

test("the owner processes and ships an order, and the customer sees tracking", async ({ page }) => {
  await desk.goto("/admin/orders?show=open");
  const rows = desk.locator("main li").filter({ hasText: "Billie Buyer" });
  await expect(rows).toHaveCount(3);
  await desk.getByRole("link", { name: "1001" }).click();
  await expect(desk.getByText("12 Water St")).toBeVisible();
  await expect(desk.getByText("Payment confirmed by Stripe ($649.75).")).toBeVisible();
  await desk.getByRole("button", { name: "Mark as processing" }).click();
  await expect(desk.getByText("Processing", { exact: true }).first()).toBeVisible();
  const ship = card(desk, "Ship this order");
  await ship.getByLabel("Carrier").fill("Example Ground");
  await ship.getByLabel("Tracking number").fill("TRACK123");
  await ship.getByLabel("Tracking link").fill("javascript:alert(1)");
  await ship.getByRole("button", { name: "Mark as shipped" }).click();
  await expect(ship.getByText("Enter a full https:// link").first()).toBeVisible();
  await ship.getByLabel("Tracking link").fill("https://example.com/t/TRACK123");
  await ship.getByRole("button", { name: "Mark as shipped" }).click();
  await expect(desk.getByText("Shipped: Example Ground TRACK123")).toBeVisible();
  await expect(desk.getByText(/Shipping notice email NOT sent/)).toBeVisible(); // email is not configured here
  const link = await desk.getByRole("link", { name: "See what the customer sees" }).getAttribute("href");
  await page.goto(link!);
  await expect(page.getByRole("heading", { name: "Your order is on its way" })).toBeVisible();
  await expect(page.getByRole("link", { name: "TRACK123" })).toHaveAttribute("href", "https://example.com/t/TRACK123");
});

test("the owner adds and deletes a product, and marks one out of stock", async ({ page }) => {
  await desk.goto("/admin/products/new");
  const form = desk.locator("form", { has: desk.getByRole("button", { name: "Add product" }) });
  await form.getByLabel("Brand").fill("Test House");
  await form.getByLabel("Product name").fill("Évening Scarf <b>");
  await form.getByLabel("Category").selectOption({ label: "Accessories" });
  await form.getByLabel("Description").fill("A scarf.");
  await form.getByLabel("Availability").selectOption("in_stock");
  await form.getByLabel("Price in CAD").fill("80");
  await form.getByLabel("Quantity in stock").fill("2");
  await form.getByRole("button", { name: "Add product" }).click();
  await expect(desk.getByText("Product added. Now add its pictures below.")).toBeVisible();
  await page.goto("/products/test-house-evening-scarf-b");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Évening Scarf <b>");
  await expect(page.getByText("$80 CAD").first()).toBeVisible();
  const edit = await openProduct("Évening Scarf");
  await edit.getByLabel("Availability").selectOption("out_of_stock");
  await save(edit, "Save product", "Saved. The store is up to date.");
  await page.reload();
  await expect(page.getByRole("button", { name: "Out of stock" })).toBeDisabled();
  const remove = card(desk, "Delete product");
  await remove.getByRole("checkbox").check();
  await remove.getByRole("button", { name: "Delete product" }).click();
  await expect(desk).toHaveURL("/admin/products");
  expect((await page.goto("/products/test-house-evening-scarf-b"))!.status()).toBe(404);
});

test("the owner rewrites the homepage, a policy and the brand name", async ({ page, request }) => {
  await desk.goto("/admin/content");
  const home = desk.locator("form", { has: desk.getByRole("button", { name: "Save homepage" }) });
  await home.getByLabel("Headline").fill("A quieter kind of luxury");
  await save(home, "Save homepage", "Saved.");
  await page.goto("/");
  expect((await page.locator("h1").textContent())!.replace(/\s+/g, " ").trim()).toBe("A quieter kind of luxury");
  await desk.goto("/admin/pages/returns");
  const policy = desk.locator("form", { has: desk.getByLabel("Title") });
  const body = policy.locator("textarea").last();
  await body.fill(`${await body.inputValue()}\n\nA line added by the owner. <script>window.hacked = 1</script>\n`);
  await policy.getByRole("button", { name: /^Save/ }).click();
  await expect(desk.getByText("Saved. The page is live.")).toBeVisible();
  await page.goto("/policies/returns");
  await expect(page.getByText("A line added by the owner.")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { hacked?: number }).hacked)).toBeUndefined();
  const brand = await settingsCard("Brand");
  await brand.getByLabel("Store name").fill("NOVELLE");
  await save(brand, "Save", "Saved.");
  const html = await (await request.get("/")).text();
  expect(html).toContain('property="og:title" content="NOVELLE"');
  expect(html).not.toMatch(/northline/i);
});

test("messages and email lists reach the dashboard", async () => {
  await desk.goto("/admin/messages");
  await expect(desk.getByText("Is the Naxos box included?")).toBeVisible();
  await desk.goto("/admin/audience");
  await expect(desk.getByText("reader@example.com").first()).toBeVisible();
  const csv = await desk.evaluate(async () => (await fetch("/admin/audience/export")).text());
  expect(csv).toContain("reader@example.com");
  expect(csv).toContain("Yes, email me about new arrivals"); // the consent wording is the proof
});

test("a fulfilment account sees orders only, even if it forges a request", async ({ browser }) => {
  await desk.goto("/admin/staff");
  const add = card(desk, "Add someone");
  await add.getByLabel("Name").fill(PACKER.name);
  await add.getByLabel("Email").fill(PACKER.email);
  await add.getByLabel("Temporary password").fill(PACKER.password);
  await add.getByRole("button", { name: "Add person" }).click();
  await expect(card(desk, "People").getByText(PACKER.email)).toBeVisible();

  const context = await browser.newContext({ baseURL: E2E.site, extraHTTPHeaders: { "x-real-ip": "10.7.7.7" } });
  const page = await context.newPage();
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(PACKER.email);
  await page.getByLabel("Password").fill(PACKER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Dashboard" });
  await expect(nav.getByRole("link", { name: "Orders" })).toBeVisible();
  for (const name of ["Products", "Settings", "Staff", "Email lists"]) await expect(nav.getByRole("link", { name })).toHaveCount(0);
  for (const path of ["/admin/settings", "/admin/products", "/admin/staff", "/admin/audience", "/admin/content"]) {
    await page.goto(path);
    await expect(page.getByText("Your role does not include that page.")).toBeVisible();
  }

  // Load the settings form as the owner, then submit it with the packer's session.
  const attack = await browser.newContext({ baseURL: E2E.site, extraHTTPHeaders: { "x-real-ip": "10.7.7.8" } });
  await attack.addCookies(await owner.cookies());
  const forged = await attack.newPage();
  await forged.goto("/admin/settings");
  const brand = card(forged, "Brand");
  await brand.getByLabel("Store name").fill("HACKED");
  await attack.clearCookies();
  await attack.addCookies(await context.cookies());
  await brand.getByRole("button", { name: "Save" }).click();
  await forged.waitForURL(/\/admin(\?|\/login|$)/);
  await desk.goto("/admin/settings");
  await expect(card(desk, "Brand").getByLabel("Store name")).toHaveValue("NOVELLE");
  await attack.close();

  // Blocking someone signs them out at once.
  await desk.goto("/admin/staff");
  const row = card(desk, "People").locator("li", { hasText: PACKER.email });
  await row.locator("summary").click();
  await row.getByRole("checkbox", { name: "Block this person" }).check();
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.getByText("Disabled")).toBeVisible();
  await page.goto("/admin/orders");
  await expect(page).toHaveURL("/admin/login");
  await context.close();
});

test("dashboard pages are accessible and fit a phone", async () => {
  test.setTimeout(90_000);
  await desk.goto("/admin/orders");
  const order = (await desk.locator("main li a").first().getAttribute("href"))!;
  await desk.goto("/admin/products");
  const product = (await desk.locator("main a[href^='/admin/products/']:not([href$='/new'])").first().getAttribute("href"))!;
  for (const path of ["/admin", "/admin/orders", order, "/admin/products", product, "/admin/content", "/admin/pages/returns", "/admin/messages", "/admin/audience", "/admin/settings", "/admin/staff", "/admin/account"]) {
    await desk.setViewportSize({ width: 1280, height: 900 });
    await desk.goto(path);
    const { violations } = await new AxeBuilder({ page: desk }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`), path).toEqual([]);
    await desk.setViewportSize({ width: 390, height: 844 });
    expect(await desk.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${path} sideways scroll`).toBeLessThanOrEqual(0);
  }
  await desk.setViewportSize({ width: 1280, height: 900 });
});

test("sessions are locked down, guessing is slowed, and signing out works", async ({ page }) => {
  const [cookie] = (await owner.cookies()).filter((c) => c.name.includes("admin"));
  expect(cookie).toMatchObject({ name: "__Host-admin", httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
  await page.goto("/admin/login");
  for (let i = 0; i < 9; i++) {
    await page.getByLabel("Email").fill(OWNER.email);
    await page.getByLabel("Password").fill(`wrong guess ${i}`);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("status").filter({ hasText: i < 8 ? "do not match" : "Too many attempts" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  }
  await desk.goto("/admin");
  await desk.getByRole("button", { name: "Sign out" }).click();
  await expect(desk).toHaveURL("/admin/login");
  await owner.addCookies([cookie!]); // an old copy of the cookie is worthless
  await desk.goto("/admin");
  await expect(desk).toHaveURL("/admin/login");
});
