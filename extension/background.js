const APP_URLS = ["http://localhost:*/*", "http://127.0.0.1:*/*"];

const findAppTabs = (callback) => {
    chrome.tabs.query({ url: APP_URLS }, (tabs) => {
        callback(tabs || []);
    });
};

const sendToFirstResponsiveTab = (message, onDone) => {
    findAppTabs((tabs) => {
        if (!tabs || tabs.length === 0) {
            onDone(false);
            return;
        }

        let resolved = false;
        let pending = tabs.length;

        tabs.forEach((tab) => {
            chrome.tabs.sendMessage(tab.id, message, (response) => {
                pending -= 1;
                if (resolved) return;
                if (!chrome.runtime.lastError && response) {
                    resolved = true;
                    onDone(true, response);
                    return;
                }
                if (pending === 0 && !resolved) {
                    onDone(false);
                }
            });
        });
    });
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log(
        "[GolestanPlus BG] 📨 received:",
        message?.type,
        "from tab:",
        sender?.tab?.id,
    );

    if (message?.type === "GOLESTAN_CHECK_APP") {
        sendToFirstResponsiveTab({ type: "GOLESTAN_PING" }, (ok, response) => {
            console.log("[GolestanPlus BG] 🏓 PING result:", ok, response);
            sendResponse({ ok: ok && response?.ready === true });
        });
        return true;
    }

    if (message?.type === "GOLESTAN_SEND_REPORT") {
        console.log(
            "[GolestanPlus BG] 📤 forwarding report, payload length:",
            message.payload?.length,
        );
        sendToFirstResponsiveTab(
            { type: "GOLESTAN_REPORT_212_HTML", payload: message.payload },
            (ok) => {
                console.log("[GolestanPlus BG] 📤 forward result:", ok);
                sendResponse({ ok });
            },
        );
        return true;
    }
});
