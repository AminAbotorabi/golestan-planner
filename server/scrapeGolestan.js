/* eslint-disable no-undef */
import puppeteer from "puppeteer";
import { parseReport212 } from "./parseReport212.js";

const GOLESTAN_URL = process.env.GOLESTAN_URL || "https://golestan.example.edu";
const USERNAME = process.env.GOLESTAN_USER || "";
const PASSWORD = process.env.GOLESTAN_PASS || "";
const CAPTCHA_CODE = process.env.GOLESTAN_CAPTCHA || "";

const findFrame = (page, matcher) =>
    page.frames().find((frame) => matcher.test(frame.url()));

const getCaptchaBase64 = async (frame, selector) => {
    const captchaEl = await frame.waitForSelector(selector, { timeout: 15000 });
    return captchaEl.screenshot({ encoding: "base64" });
};

const run = async () => {
    const browser = await puppeteer.launch({
        headless: "new",
        defaultViewport: { width: 1440, height: 900 },
    });
    const page = await browser.newPage();

    await page.goto(GOLESTAN_URL, { waitUntil: "networkidle2" });
    await page.waitForSelector("iframe");

    // 1) ورود به فریم لاگین
    const loginFrame = findFrame(page, /login|default/i) || page.mainFrame();

    // 2) دریافت کپچا و ارسال برای فرانت‌اند
    const captchaBase64 = await getCaptchaBase64(loginFrame, "img#captcha");
    console.log(JSON.stringify({ captchaBase64 }));

    if (!CAPTCHA_CODE) {
        console.log("CAPTCHA_CODE را در env تنظیم کنید و دوباره اجرا کنید.");
        await browser.close();
        return;
    }

    // 3) تکمیل فرم لاگین
    await loginFrame.type("input[name='username']", USERNAME, { delay: 40 });
    await loginFrame.type("input[name='password']", PASSWORD, { delay: 40 });
    await loginFrame.type("input[name='captcha']", CAPTCHA_CODE, { delay: 40 });
    await Promise.all([
        loginFrame.click("button[type='submit']"),
        page.waitForNavigation({ waitUntil: "networkidle2" }),
    ]);

    // 4) ناوبری به گزارش 212 (ممکن است نیاز به فریم‌های تو در تو باشد)
    // TODO: مسیر دقیق منو/iframe را با سِلِکتورهای سیستم گلستان جایگزین کنید.
    const mainFrame = findFrame(page, /main|home/i) || page.mainFrame();
    await mainFrame.waitForSelector("#menuReports");
    await mainFrame.click("#menuReports");
    await mainFrame.click("#report212");

    // 5) استخراج HTML جدول گزارش
    const reportFrame = findFrame(page, /Report\s*212|report212/i) || mainFrame;
    await reportFrame.waitForSelector("table");
    const tableHtml = await reportFrame.$eval("table", (el) => el.outerHTML);

    // 6) تبدیل به JSON
    const data = parseReport212(tableHtml);
    console.log(JSON.stringify({ courses: data }, null, 2));

    await browser.close();
};

run().catch((error) => {
    console.error("Scraper failed:", error);
    process.exit(1);
});
