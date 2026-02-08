/* eslint-disable no-undef */
import fs from "node:fs/promises";
import { load } from "cheerio";

const normalizeDay = (value = "") =>
    value.replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/يك/g, "یک").trim();

const toDecimal = (timeStr) => {
    const [h, m] = timeStr.split(":").map(Number);
    return h + m / 60;
};

const stripHtml = (value = "") => value.replace(/<[^>]*>/g, " ").trim();

const cleanId = (value = "") =>
    normalizeDigits(stripHtml(value))
        .replace(/[^0-9_]/g, "")
        .trim();

const normalizeDigits = (value = "") =>
    value
        .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
        .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));

const cleanTitle = (value = "") => {
    const normalized = stripHtml(value).replace(/\s+/g, " ").trim();
    return normalized
        .replace(/[\(\{\[].*?[\)\}\]]/g, "")
        .split(/پیش\s*نیاز|پيش\s*نياز|هم\s*نیاز|هم\s*نياز|معادل|محدودیت/)[0]
        .replace(/[_\-]+/g, " ")
        .replace(/\s{2,}/g, " ")
        .trim();
};

const extractSchedule = (text) => {
    const schedule = [];
    const regex =
        /(شنبه|یک\s?شنبه|يك\s?شنبه|یکشنبه|يكشنبه|دوشنبه|سه\s?شنبه|سهشنبه|چهارشنبه|پنجشنبه)\s*[:：]?\s*([0-9]{1,2}:[0-9]{2})\s*-\s*([0-9]{1,2}:[0-9]{2})/g;
    let match;
    const normalized = normalizeDigits(text);
    while ((match = regex.exec(normalized)) !== null) {
        const day = normalizeDay(match[1]);
        schedule.push({
            day,
            start: toDecimal(match[2]),
            end: toDecimal(match[3]),
        });
    }
    return schedule;
};

const extractExamDate = (text) => {
    const examRegex =
        /امتحان\(([^)]+)\)\s*ساعت\s*:?\s*(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})/;
    const match = text.match(examRegex);
    if (!match) return "";
    return `${match[1]} ${match[2]}-${match[3]}`.trim();
};

const pickTitle = (cells) => {
    const isNumberLike = (value) =>
        /^\d+$/.test(normalizeDigits(value)) ||
        /^\d{5,8}_\d{2}$/.test(normalizeDigits(value));
    const banned =
        /(پیش\s*نیاز|پيش\s*نياز|هم\s*نیاز|هم\s*نياز|معادل|محدودیت|ظرفیت|جنسیت|امتحان|ساعت|تاریخ|تاريخ|کلاس|سالن|دانشکده|محل)/i;
    const isGender = (value) => /^(زن|مرد)$/i.test(value.trim());

    const candidates = cells
        .map((cell) => stripHtml(cell || ""))
        .map((cell) => cell.replace(/\s+/g, " ").trim())
        .filter(
            (cell) =>
                cell &&
                !isNumberLike(cell) &&
                !banned.test(cell) &&
                !isGender(cell) &&
                /[آ-ی]/.test(cell),
        )
        .map((cell) => cleanTitle(cell))
        .filter(Boolean);

    if (candidates.length === 0) return cleanTitle(cells[4] || "");
    return candidates.sort((a, b) => b.length - a.length)[0];
};

const parseUnits = (cells, headerIndexes, titleIndex) => {
    const rawUnit =
        headerIndexes.get("units") !== undefined
            ? cells[headerIndexes.get("units")]
            : undefined;
    const parsedUnit = Number(normalizeDigits(stripHtml(rawUnit || "")));
    if (Number.isFinite(parsedUnit) && parsedUnit > 0) return parsedUnit;

    const startIndex = (titleIndex ?? 4) + 1;
    const nearby = cells.slice(startIndex, startIndex + 3);
    for (const cell of nearby) {
        const value = Number(normalizeDigits(stripHtml(cell || "")));
        if (Number.isFinite(value) && value > 0 && value <= 6) return value;
    }

    const candidates = cells
        .map((cell) => Number(normalizeDigits(stripHtml(cell || ""))))
        .filter((value) => Number.isFinite(value) && value > 0 && value <= 6);
    return candidates.length ? candidates[0] : 0;
};

const findHeaderIndexes = ($, rows) => {
    const indexMap = new Map();
    const headerRow = rows.find((row) =>
        $(row)
            .find("td,th")
            .toArray()
            .some((cell) => /نام\s*درس/.test($(cell).text() || "")),
    );

    if (!headerRow) return indexMap;

    $(headerRow)
        .find("td,th")
        .each((index, cell) => {
            const text = stripHtml($(cell).text() || "");
            if (/شماره\s*و\s*گروه\s*درس/.test(text)) {
                indexMap.set("id", index);
            } else if (/نام\s*درس/.test(text)) {
                indexMap.set("title", index);
            } else if (/نام\s*استاد/.test(text)) {
                indexMap.set("teacher", index);
            } else if (/ساعات\s*ارائه\s*و\s*امتحان/.test(text)) {
                indexMap.set("schedule", index);
            } else if (/کل/.test(text)) {
                indexMap.set("units", index);
            } else if (/واحد/.test(text) && !indexMap.has("units")) {
                indexMap.set("units", index);
            }
        });

    return indexMap;
};

export const parseReport212 = (html) => {
    const $ = load(html);
    const rows = $("tr").filter((_, row) => $(row).find("td").length > 8);
    const courses = [];
    const headerIndexes = findHeaderIndexes($, rows.toArray());

    rows.each((_, row) => {
        const cells = $(row)
            .find("td")
            .map((__, cell) => $(cell).text().trim())
            .get();
        if (cells.length < 10) return;

        const idIndex = headerIndexes.get("id");
        const titleIndex = headerIndexes.get("title");
        const unitsIndex = headerIndexes.get("units");
        const teacherIndex = headerIndexes.get("teacher");
        const scheduleIndex = headerIndexes.get("schedule");

        const id = cleanId(cells[idIndex ?? 3] || "");
        const rawTitle = cells[titleIndex ?? 4] || "";
        const title =
            titleIndex !== undefined ? cleanTitle(rawTitle) : pickTitle(cells);
        const units = parseUnits(cells, headerIndexes, titleIndex);
        const teacher = stripHtml(cells[teacherIndex ?? 9] || "");
        const scheduleText = stripHtml(
            scheduleIndex !== undefined
                ? cells[scheduleIndex] || ""
                : cells.join(" "),
        );

        const schedule = extractSchedule(scheduleText);
        if (!id || !title) return;

        courses.push({
            id,
            title,
            teacher,
            units,
            examDate: extractExamDate(scheduleText),
            schedule,
        });
    });

    return courses;
};
if (process.argv[2]) {
    const htmlPath = process.argv[2];
    const html = await fs.readFile(htmlPath, "utf8");
    const data = parseReport212(html);
    console.log(JSON.stringify(data, null, 2));
}
