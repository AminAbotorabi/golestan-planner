const APP_URL = "http://localhost:5173/";

const isExtensionAlive = () => Boolean(chrome?.runtime?.id);

const safeSendMessage = (message) =>
    new Promise((resolve) => {
        if (!isExtensionAlive()) {
            resolve({ ok: false });
            return;
        }
        try {
            chrome.runtime.sendMessage(message, (response) => {
                if (chrome.runtime.lastError) {
                    resolve({ ok: false });
                    return;
                }
                resolve(response || { ok: false });
            });
        } catch (error) {
            resolve({ ok: false });
        }
    });

const isReport212Page = () => {
    const text = document.body?.innerText || "";
    return (
        text.includes("گزارش ۲۱۲") ||
        text.includes("گزارش 212") ||
        text.includes("Report 212") ||
        text.includes("۴۰۲۶۰۱۳۰۰۲")
    );
};

const ensureStyles = () => {
    const existing = document.getElementById("golestan-bridge-style");
    if (existing) return;
    const link = document.createElement("link");
    link.id = "golestan-bridge-style";
    link.rel = "stylesheet";
    link.href = chrome.runtime.getURL("styles.css");
    document.head?.appendChild(link);
};

const setStatus = (message) => {
    let badge = document.getElementById("golestan-bridge-status");
    if (!badge) {
        badge = document.createElement("div");
        badge.id = "golestan-bridge-status";
        badge.style.position = "fixed";
        badge.style.bottom = "70px";
        badge.style.right = "24px";
        badge.style.zIndex = "9999";
        badge.style.background = "rgba(15, 23, 42, 0.9)";
        badge.style.color = "#fff";
        badge.style.padding = "6px 10px";
        badge.style.borderRadius = "10px";
        badge.style.fontFamily = "Tahoma, sans-serif";
        badge.style.fontSize = "11px";
        document.body?.appendChild(badge);
    }
    badge.textContent = message;
};

const createButton = () => {
    if (!document.body) return;
    if (document.getElementById("golestan-bridge-btn")) return;
    ensureStyles();

    const btn = document.createElement("button");
    btn.id = "golestan-bridge-btn";
    btn.textContent = "ارسال گزارش ۲۱۲ به برنامه";
    btn.classList.add("golestan-bridge-btn");

    btn.addEventListener("click", async () => {
        if (!isExtensionAlive()) {
            alert("اکستنشن غیرفعال شده است. لطفاً Reload کنید.");
            return;
        }

        setStatus("در حال بررسی اتصال به اپ...");

        const readyResponse = await safeSendMessage({
            type: "GOLESTAN_CHECK_APP",
        });
        const ready = readyResponse?.ok === true;

        if (!ready) {
            setStatus("اپ باز نیست.");
            if (confirm("اپلیکیشن باز نیست. آن را باز کنم؟")) {
                window.open(APP_URL, "_blank");
            }
            return;
        }

        if (!isExtensionAlive()) {
            alert("اکستنشن غیرفعال شده است. لطفاً Reload کنید.");
            return;
        }

        btn.disabled = true;
        btn.textContent = "در حال دریافت همه صفحات...";
        setStatus("در حال جمع‌آوری صفحات...");

        try {
            const combinedHtml = await collectAllPages();
            chrome.storage.local.set({ golestanReport212Html: combinedHtml });
            const response = await safeSendMessage({
                type: "GOLESTAN_SEND_REPORT",
                payload: combinedHtml,
            });
            if (response?.ok) {
                setStatus("ارسال شد. اپ را بررسی کنید.");
            } else {
                setStatus("ارسال ناموفق (اپ پاسخ نداد)");
            }
        } catch (error) {
            setStatus("ارسال ناموفق بود.");
            alert("ارسال گزارش ناموفق بود. لطفاً اکستنشن را Reload کنید.");
        } finally {
            btn.disabled = false;
            btn.textContent = "ارسال گزارش ۲۱۲ به برنامه";
        }
    });

    document.body.appendChild(btn);
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log(
        "[GolestanPlus CS] 📨 got message from background:",
        message?.type,
        "payload length:",
        message?.payload?.length || 0,
    );

    if (message?.type === "GOLESTAN_PING") {
        console.log("[GolestanPlus CS] 🏓 responding to PING");
        sendResponse({ ready: true });
        return;
    }

    if (message?.type === "GOLESTAN_REPORT_212_HTML") {
        console.log(
            "[GolestanPlus CS] 📤 posting to window, origin:",
            window.location.origin,
        );
        window.postMessage(
            { type: "GOLESTAN_REPORT_212_HTML", payload: message.payload },
            window.location.origin,
        );
        sendResponse({ ok: true });
    }
});

const tryInject = () => {
    if (!document.body) return false;
    if (!isReport212Page()) return false;
    createButton();
    return true;
};

if (!tryInject()) {
    const observer = new MutationObserver(() => {
        if (tryInject()) observer.disconnect();
    });

    const startObserver = () => {
        if (!document.body) return;
        observer.observe(document.body, { childList: true, subtree: true });
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", startObserver, {
            once: true,
        });
    } else {
        startObserver();
    }

    const interval = setInterval(() => {
        if (tryInject()) clearInterval(interval);
    }, 1500);
    setTimeout(() => clearInterval(interval), 30000);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const findMainTable = () => {
    const tables = Array.from(document.querySelectorAll("table"));
    if (tables.length === 0) return null;
    const scored = tables.map((table) => {
        const rows = table.querySelectorAll("tr").length;
        const text = table.textContent || "";
        const hasHeader =
            /نام\s*درس/.test(text) || /شماره\s*و\s*گروه\s*درس/.test(text);
        return { table, rows, score: rows + (hasHeader ? 1000 : 0) };
    });
    return scored.sort((a, b) => b.score - a.score)[0].table;
};

const isHeaderRow = (row) =>
    /نام\s*درس/.test(row.textContent || "") ||
    /شماره\s*و\s*گروه\s*درس/.test(row.textContent || "");

const extractTableRows = (table) => {
    if (!table) return { header: null, bodyRows: [] };
    const rows = Array.from(table.querySelectorAll("tr"));
    const header = rows.find(isHeaderRow) || null;
    const bodyRows = rows.filter((row) => !isHeaderRow(row));
    return { header, bodyRows };
};

const findNextButton = () => {
    const candidates = Array.from(
        document.querySelectorAll(
            "a, button, input[type='button'], input[type='submit']",
        ),
    );
    const match = candidates.find((el) => {
        const text = (el.textContent || el.value || "").trim();
        return /بعدی|صفحه\s*بعد|>>|»|›|>/.test(text);
    });
    if (!match) return null;
    if (match.disabled || match.getAttribute("aria-disabled") === "true") {
        return null;
    }
    return match;
};

const waitForTableChange = async (previousHtml) => {
    for (let i = 0; i < 20; i += 1) {
        await sleep(500);
        const table = findMainTable();
        if (!table) continue;
        const html = table.innerHTML;
        if (html !== previousHtml) return true;
    }
    return false;
};

const collectAllPages = async () => {
    const collected = [];
    let headerRow = null;
    const seenPageHtml = new Set();

    const findPageInput = () =>
        Array.from(document.querySelectorAll("input[type='text']")).find(
            (input) =>
                /^\d+$/.test((input.value || "").trim()) && input.size <= 3,
        );

    const findPagerContainer = () => {
        const input = findPageInput();
        if (!input) return null;
        return input.closest("td, div, span, form") || input.parentElement;
    };

    const gotoPage = (page) => {
        const input = findPageInput();
        if (!input) return false;
        input.value = String(page);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        input.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
        input.dispatchEvent(
            new KeyboardEvent("keyup", { key: "Enter", bubbles: true }),
        );
        return true;
    };

    const clickNextControl = () => {
        const container = findPagerContainer();
        if (!container) return false;
        const controls = Array.from(
            container.querySelectorAll(
                "a, button, input[type='button'], input[type='submit'], input[type='image']",
            ),
        );
        const input = findPageInput();
        if (!input || controls.length === 0) return false;
        const inputIndex = controls.findIndex((el) => el === input);
        const candidates =
            inputIndex >= 0 ? controls.slice(inputIndex + 1) : controls;
        const next = candidates.find((el) => {
            const text = (el.textContent || el.value || "").trim();
            const title = (el.title || "").trim();
            const alt = (el.alt || "").trim();
            const onclick = (el.getAttribute("onclick") || "").trim();
            return /بعدی|صفحه\s*بعد|next|»|›|>/.test(
                `${text} ${title} ${alt} ${onclick}`,
            );
        });
        const target = next || candidates.find((el) => !el.disabled);
        if (!target) return false;
        target.click();
        return true;
    };

    const collectCurrentPage = () => {
        const table = findMainTable();
        if (!table) return null;
        const tableHtml = table.innerHTML;
        if (seenPageHtml.has(tableHtml)) return null;
        seenPageHtml.add(tableHtml);
        const { header, bodyRows } = extractTableRows(table);
        if (!headerRow && header) headerRow = header;
        collected.push(...bodyRows);
        return tableHtml;
    };

    const firstHtml = collectCurrentPage();
    if (!firstHtml) {
        const table = findMainTable();
        return table ? table.outerHTML : document.documentElement.outerHTML;
    }

    const pageText = document.body?.innerText || "";
    const pageMatch = pageText.match(/صفحه\s*:?\s*(\d+)\s*از\s*(\d+)/);
    const totalPages = pageMatch ? Number(pageMatch[2]) : 2;

    for (let page = 2; page <= Math.min(totalPages, 5); page += 1) {
        const prevHtml = findMainTable()?.innerHTML || "";
        if (!gotoPage(page)) {
            const clicked =
                clickNextControl() || Boolean(findNextButton()?.click());
            if (!clicked) break;
        }
        const changed = await waitForTableChange(prevHtml);
        if (!changed) break;
        collectCurrentPage();
    }

    if (!headerRow) {
        const table = findMainTable();
        return table ? table.outerHTML : document.documentElement.outerHTML;
    }

    const table = document.createElement("table");
    table.appendChild(headerRow.cloneNode(true));
    collected.forEach((row) => table.appendChild(row.cloneNode(true)));
    return table.outerHTML;
};
