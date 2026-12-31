import { test, expect } from "@playwright/test";
import fs from "node:fs";

const books = [
  ["book01", "B0GP2RW63T", "waiting"],
  ["book02", "B0GSCR1XJW", "festival"],
  ["book03", "B0H8QLJLMX", "compass"],
  ["little-heroes-1", "B0GHZRLFMV", "heroes1"],
  ["little-heroes-2", "B0GLF1N7SL", "heroes2"],
  ["little-heroes-3", "B0GNDSP77R", "heroes3"],
];
for (const [slug, asin, scene] of books) {
  for (const es of [false, true]) {
    test(`${es ? "ES" : "EN"} ${slug}: sample, language and purchase journey`, async ({
      page,
    }) => {
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.route("https://fonts.googleapis.com/**", (route) =>
        route.abort(),
      );
      await page.goto(`/${es ? "es/" : ""}${slug}.html#inside`);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator("[data-preview]")).toHaveCount(3);
      await expect(page.locator(".sample-next a")).toHaveAttribute(
        "href",
        `https://www.amazon.com/dp/${asin}`,
      );
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      }
      const trigger = page.locator("[data-preview]").nth(1);
      await trigger.click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect
        .poll(() =>
          dialog
            .locator("img")
            .evaluate((im) => im.complete && im.naturalWidth > 0),
        )
        .toBe(true);
      await expect(dialog.locator("img")).toHaveAttribute(
        "src",
        new RegExp(`${scene}-2-1440.webp$`),
      );
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
      if (slug.startsWith("book")) {
        await page.locator(".sample-reading summary").click();
        await expect(
          page.locator(".sample-reading blockquote"),
        ).toHaveAttribute("lang", "en");
        await expect
          .poll(() =>
            page.evaluate(() =>
              window.dataLayer.some(
                (x) =>
                  x[0] === "event" &&
                  x[1] === "sample_read" &&
                  x[2].scene ===
                    document.querySelector(".sample-reading").dataset.scene,
              ),
            ),
          )
          .toBe(true);
        await expect(page.locator("form [name=book]")).toHaveValue(slug);
      } else await expect(page.locator("form")).toHaveCount(0);
      await page.locator("a.language").click();
      await expect(page).toHaveURL(
        new RegExp(`/${es ? "" : "es/"}${slug}.html#inside$`),
      );
      expect(errors).toEqual([]);
    });
  }
}
test("home catalogs expose a sample for every book and preserve Amazon links", async ({
  page,
}) => {
  for (const home of ["/", "/es/"]) {
    await page.goto(home);
    for (const [slug, asin] of books) {
      const card = page.locator(".product").filter({
        has: page.locator(`a[href="https://www.amazon.com/dp/${asin}"]`),
      });
      await expect(card.locator(".preview-entry")).toHaveAttribute(
        "href",
        `${home}${slug}.html#inside`,
      );
    }
  }
});
test("review catalog sample layouts", async ({ page }) => {
  fs.mkdirSync("test-results/catalog-review", { recursive: true });
  for (const [slug] of books) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/${slug}.html#inside`);
    await expect
      .poll(() =>
        page
          .locator("#inside img")
          .evaluateAll((images) =>
            images.every((im) => im.complete && im.naturalWidth > 0),
          ),
      )
      .toBe(true);
    await page
      .locator("#inside")
      .screenshot({ path: `test-results/catalog-review/${slug}-desktop.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/es/${slug}.html`);
    await expect
      .poll(() =>
        page
          .locator(".cover img")
          .evaluate((im) => im.complete && im.naturalWidth > 0),
      )
      .toBe(true);
    await page.screenshot({
      path: `test-results/catalog-review/${slug}-mobile.png`,
    });
  }
});
