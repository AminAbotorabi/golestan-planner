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
    if (message?.type === "GOLESTAN_PING") {
        sendResponse({ ready: true });
        return;
    }

    if (message?.type === "GOLESTAN_REPORT_212_HTML") {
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

// Normalize Persian/Arabic digits to Latin
const normDigits = (s) =>
    (s || "")
        .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
        .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));

// Get current page info from "صفحه : ۱ از ۲" text
const getPageInfo = () => {
    const bodyText = document.body?.innerText || "";
    const text = normDigits(bodyText);
    const match = text.match(/صفحه\s*:?\s*(\d+)\s*از\s*(\d+)/);
    if (!match) {
        return { current: 1, total: 1 };
    }
    return { current: Number(match[1]), total: Number(match[2]) };
};

// Find the main data table (the one with the most rows and course headers)
const findMainTable = () => {
    const tables = Array.from(document.querySelectorAll("table"));
    if (tables.length === 0) {
        return null;
    }
    const scored = tables.map((table) => {
        const rows = table.querySelectorAll("tr").length;
        const text = table.textContent || "";
        const hasHeader =
            /نام\s*درس/.test(text) || /شماره\s*و\s*گروه\s*درس/.test(text);
        return { table, rows, score: rows + (hasHeader ? 1000 : 0) };
    });
    return scored.sort((a, b) => b.score - a.score)[0].table;
};

// Get a snapshot for change detection — uses full body content signature
const getTableSnapshot = () => {
    // Use multiple signals: table count, body text length, and data rows content
    const tables = document.querySelectorAll("table");
    const tableCount = tables.length;
    const bodyLen = (document.body?.innerHTML || "").length;
    // Also grab text from rows with course data (>5 TDs)
    const dataRows = Array.from(document.querySelectorAll("tr"))
        .filter((r) => r.querySelectorAll("td").length > 5)
        .map((r) => r.textContent?.trim().substring(0, 50) || "")
        .join("|");
    return `${tableCount}:${bodyLen}:${dataRows}`;
};

// Wait until the table content changes (page navigation happened)
const waitForTableChange = async (previousSnapshot, timeoutMs = 15000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        await sleep(500);
        const current = getTableSnapshot();
        if (current && current !== previousSnapshot) return true;
    }
    return false;
};

// Try navigating to the next page via pager controls
const goToNextPage = () => {
    // ===== Strategy 0: Golestan-specific direct access =====
    // Golestan structure: self -> parent -> parent.parent -> parent.parent.parent
    // Commander frame has TextPage, MoveLeft, MoveRight, etc.
    // Try all possible paths to reach Commander
    const commanderPaths = [
        () => window.parent?.parent?.parent?.Commander,
        () => window.parent?.parent?.Commander,
        () => window.parent?.Commander,
        () => window.Commander,
    ];

    for (const getCommander of commanderPaths) {
        try {
            const commander = getCommander();
            if (!commander?.document) continue;

            // Look for MoveLeft button (= "صفحه بعد" in RTL)
            const moveLeft = commander.document.getElementById("MoveLeft");
            if (moveLeft) {
                moveLeft.click();
                return true;
            }

            // Alternative: Look for TextPage and set value
            const textPage = commander.document.getElementById("TextPage");
            if (textPage) {
                const currentVal = Number(normDigits(textPage.value.trim()));
                const nextVal = currentVal + 1;
                textPage.value = String(nextVal);
                // Trigger Golestan's onchange handler
                if (textPage.onchange) textPage.onchange();
                textPage.dispatchEvent(new Event("change", { bubbles: true }));
                // Also try pressing Enter via onkeypress
                if (textPage.onkeypress) {
                    textPage.onkeypress(
                        new KeyboardEvent("keypress", {
                            key: "Enter",
                            keyCode: 13,
                        }),
                    );
                }
                textPage.dispatchEvent(
                    new KeyboardEvent("keypress", {
                        key: "Enter",
                        keyCode: 13,
                        bubbles: true,
                    }),
                );
                return true;
            }
        } catch (e) {
            // cross-origin or not accessible
        }
    }

    // ===== Strategy 1: Scan all accessible frames =====
    const docs = [];
    const seenDocs = new Set();

    const addDoc = (label, doc) => {
        if (!doc || seenDocs.has(doc)) return;
        seenDocs.add(doc);
        docs.push({ label, doc });
    };

    // Walk up the full parent chain
    let win = window;
    let depth = 0;
    const ancestors = [];
    while (win && depth < 10) {
        try {
            const label = depth === 0 ? "self" : `ancestor[${depth}]`;
            addDoc(label, win.document);
            ancestors.push({ label, win });
        } catch (e) {
            break;
        }
        try {
            if (!win.parent || win.parent === win) break;
            win = win.parent;
            depth++;
        } catch (e) {
            break;
        }
    }

    // Scan all sub-frames recursively
    const scanFrames = (parentWin, parentLabel, maxDepth = 4) => {
        if (maxDepth <= 0) return;
        const namedFrames = [
            "Commander",
            "Data",
            "Form_Body",
            "Fm_Action",
            "pagetitle",
        ];
        for (const name of namedFrames) {
            try {
                const namedWin = parentWin[name] || parentWin.frames?.[name];
                if (namedWin?.document) {
                    addDoc(`${parentLabel}.${name}`, namedWin.document);
                    scanFrames(
                        namedWin,
                        `${parentLabel}.${name}`,
                        maxDepth - 1,
                    );
                }
            } catch (e) {
                /* cross-origin */
            }
        }
        try {
            for (let i = 0; i < (parentWin.frames?.length || 0); i++) {
                try {
                    const frameWin = parentWin.frames[i];
                    if (frameWin?.document) {
                        addDoc(`${parentLabel}>frame[${i}]`, frameWin.document);
                        scanFrames(
                            frameWin,
                            `${parentLabel}>frame[${i}]`,
                            maxDepth - 1,
                        );
                    }
                } catch (e) {
                    /* cross-origin */
                }
            }
        } catch (e) {
            /* cross-origin */
        }
    };

    for (const { label, win: ancestorWin } of ancestors) {
        scanFrames(ancestorWin, label);
    }

    // First pass: look specifically for TextPage or MoveLeft in any document
    for (const { label, doc: searchDoc } of docs) {
        try {
            const moveLeft = searchDoc.getElementById("MoveLeft");
            if (moveLeft) {
                moveLeft.click();
                return true;
            }
            const textPage = searchDoc.getElementById("TextPage");
            if (textPage) {
                const currentVal = Number(normDigits(textPage.value.trim()));
                const nextVal = currentVal + 1;
                textPage.value = String(nextVal);
                if (textPage.onchange) textPage.onchange();
                textPage.dispatchEvent(new Event("change", { bubbles: true }));
                if (textPage.onkeypress) {
                    textPage.onkeypress(
                        new KeyboardEvent("keypress", {
                            key: "Enter",
                            keyCode: 13,
                        }),
                    );
                }
                textPage.dispatchEvent(
                    new KeyboardEvent("keypress", {
                        key: "Enter",
                        keyCode: 13,
                        bubbles: true,
                    }),
                );
                return true;
            }
        } catch (e) {
            /* cross-origin */
        }
    }

    // Second pass: look for any "next page" button across all documents
    for (const { label, doc: searchDoc } of docs) {
        try {
            const candidates = Array.from(
                searchDoc.querySelectorAll(
                    "a, button, input[type='button'], input[type='submit'], input[type='image']",
                ),
            );
            const nextBtn = candidates.find((el) => {
                const hint =
                    `${el.title || ""} ${el.alt || ""} ${el.id || ""} ${el.name || ""} ${el.getAttribute("onclick") || ""}`.toLowerCase();
                return /صفحه\s*بعد|moveleft|بعدی/.test(hint);
            });
            if (nextBtn && !nextBtn.disabled) {
                nextBtn.click();
                return true;
            }
        } catch (e) {
            /* cross-origin */
        }
    }

    return false;
};

// Collect full HTML from this document and its accessible iframes
const collectFrameHtml = () => {
    const parts = [document.documentElement.outerHTML];
    const frames = Array.from(document.querySelectorAll("iframe, frame"));
    frames.forEach((frame) => {
        try {
            const doc = frame.contentDocument;
            if (doc?.documentElement) {
                parts.push(doc.documentElement.outerHTML);
            }
        } catch (e) {
            /* cross-origin */
        }
    });
    return parts.join("\n");
};

const collectAllPages = async () => {
    const pageInfo = getPageInfo();
    const { total } = pageInfo;
    const allHtmlChunks = [];

    // Collect current (first) page
    const firstHtml = collectFrameHtml();
    allHtmlChunks.push(firstHtml);

    if (total <= 1) {
        return allHtmlChunks.join("\n<!-- PAGE_BREAK -->\n");
    }

    // Navigate through remaining pages
    for (let page = 2; page <= Math.min(total, 10); page++) {
        const prevSnapshot = getTableSnapshot();

        setStatus(`در حال دریافت صفحه ${page} از ${total}...`);

        const navigated = goToNextPage();
        if (!navigated) break;

        const changed = await waitForTableChange(prevSnapshot);
        if (!changed) break;

        // Small delay for DOM to stabilize
        await sleep(300);

        const pageHtml = collectFrameHtml();
        allHtmlChunks.push(pageHtml);
    }

    return allHtmlChunks.join("\n<!-- PAGE_BREAK -->\n");
};
