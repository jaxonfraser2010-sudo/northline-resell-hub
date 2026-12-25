import { test as base, expect } from "@playwright/test";

/** Each test acts as its own visitor, and fails on any browser error it did not expect. */
export const test = base.extend<{ problems: string[] }>({
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ "x-real-ip": `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join(".")}` });
  },
  problems: [
    async ({ page }, provide) => {
      const problems: string[] = [];
      page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
      page.on("console", (m) => {
        // A refused form shows up here as "Failed to load resource"; the tests assert those directly.
        if (m.type() === "error" && !/status of (4\d\d|503)/.test(m.text())) problems.push(`console: ${m.text()}`);
      });
      await provide(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };
