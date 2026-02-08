export const normalizeDay = (value = "") =>
    value
        .replace(/ي/g, "ی")
        .replace(/ك/g, "ک")
        .replace(/یک\s+شنبه/g, "یک شنبه")
        .replace(/سه\s+شنبه/g, "سه شنبه")
        .replace(/چهار\s*شنبه/g, "چهارشنبه")
        .replace(/پنج\s*شنبه/g, "پنجشنبه")
        .trim();

export const normalizeDigits = (value = "") =>
    value
        .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
        .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));

export const toDecimal = (timeStr) => {
    if (typeof timeStr === "number") return timeStr;
    if (!timeStr) return 0;
    const [h, m] = normalizeDigits(timeStr).split(":").map(Number);
    return h + m / 60;
};
