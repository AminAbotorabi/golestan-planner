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

const collectAllPages = async () => {
    const htmlParts = [];
    const frames = Array.from(document.querySelectorAll("iframe, frame"));

    // Current document
    htmlParts.push(document.documentElement.outerHTML);

    // Accessible iframes
    frames.forEach((frame) => {
        try {
            const doc = frame.contentDocument;
            if (doc?.documentElement) {
                htmlParts.push(doc.documentElement.outerHTML);
            }
        } catch (e) {
            // cross-origin, skip
        }
    });

    return htmlParts.join("\n");
};
