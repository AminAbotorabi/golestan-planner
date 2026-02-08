import { normalizeDay, normalizeDigits, toDecimal } from "./schedule";

const stripHtml = (value = "") => value.replace(/<[^>]*>/g, " ").trim();

const cleanId = (value = "") =>
    normalizeDigits(stripHtml(value))
        .replace(/[^0-9_]/g, "")
        .trim();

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
    const normalized = normalizeDigits(text);
    const regex =
        /(شنبه|یک\s?شنبه|يك\s?شنبه|یکشنبه|يكشنبه|دوشنبه|سه\s?شنبه|سهشنبه|چهارشنبه|پنجشنبه)\s*[:：]?\s*([0-9]{1,2}:[0-9]{2})\s*-\s*([0-9]{1,2}:[0-9]{2})/g;
    let match;
    while ((match = regex.exec(normalized)) !== null) {
        schedule.push({
            day: normalizeDay(match[1]),
            start: toDecimal(match[2]),
            end: toDecimal(match[3]),
        });
    }
    return schedule;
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

const extractExamDate = (text) => {
    const normalized = normalizeDigits(text);
    const results = [];

    // Pattern 1: امتحان(۱۴۰۵/۳/۲۱) ساعت : ۱۱:۰۰ - ۱۳:۰۰
    const p1 =
        /امتحان\s*\(([^)]+)\)\s*ساعت\s*:?\s*(\d{1,2}:\d{2})\s*(?:-\s*(\d{1,2}:\d{2}))?/g;
    let m;
    while ((m = p1.exec(normalized)) !== null) {
        const time = m[3] ? `${m[2]}-${m[3]}` : m[2];
        results.push(`${m[1].trim()} ساعت ${time}`);
    }

    // Pattern 2: امتحان : یک شنبه ۱۴۰۵/۳/۲۹ ساعت ۱۴:۰۰
    if (results.length === 0) {
        const p2 =
            /امتحان\s*:?\s*(?:[^\d]*?)(\d{4}\/\d{1,2}\/\d{1,2})\s*ساعت\s*:?\s*(\d{1,2}:\d{2})\s*(?:-\s*(\d{1,2}:\d{2}))?/g;
        while ((m = p2.exec(normalized)) !== null) {
            const time = m[3] ? `${m[2]}-${m[3]}` : m[2];
            results.push(`${m[1]} ساعت ${time}`);
        }
    }

    // Pattern 3: امتحان(۱۴۰۵/۳/۲۱)  (date only, no time)
    if (results.length === 0) {
        const p3 = /امتحان\s*\(([^)]+)\)/g;
        while ((m = p3.exec(normalized)) !== null) {
            results.push(m[1].trim());
        }
    }

    return results.join(" | ");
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

const getCells = (row) =>
    Array.from(row.querySelectorAll(":scope > td, :scope > th"));

const findHeaderIndexes = (rows) => {
    const indexMap = new Map();
    const headerRow = rows.find((row) =>
        getCells(row).some((cell) => /نام\s*درس/.test(cell.textContent || "")),
    );

    if (!headerRow) return indexMap;

    getCells(headerRow).forEach((cell, index) => {
        const text = stripHtml(cell.textContent || "");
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

export const parseReport212Browser = (html) => {
    if (!html) return [];
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const allRows = Array.from(doc.querySelectorAll("tr"));
    const headerIndexes = findHeaderIndexes(allRows);
    let rows = allRows.filter(
        (row) =>
            getCells(row).filter((cell) => cell.tagName === "TD").length > 8,
    );
    rows = rows.filter((row) => {
        const text = row.textContent || "";
        return !/نام\s*درس/.test(text) && !/شماره\s*و\s*گروه\s*درس/.test(text);
    });
    if (rows.length === 0) {
        rows = allRows.filter((row) => {
            const tds = getCells(row).filter((cell) => cell.tagName === "TD");
            if (tds.length < 5) return false;
            const text = row.textContent || "";
            // Must have a course ID pattern (digits with underscore)
            if (!/\d{5,8}/.test(text)) return false;
            // Must NOT be a header row
            if (/نام\s*درس/.test(text) || /شماره\s*و\s*گروه\s*درس/.test(text))
                return false;
            return true;
        });
    }

    const parsed = rows
        .map((row) => {
            const cells = getCells(row)
                .filter((cell) => cell.tagName === "TD")
                .map((cell) => stripHtml(cell.textContent || ""));

            const idIndex = headerIndexes.get("id");
            const titleIndex = headerIndexes.get("title");
            const teacherIndex = headerIndexes.get("teacher");
            const scheduleIndex = headerIndexes.get("schedule");

            const id = cleanId(cells[idIndex ?? 3] || "");
            const rawTitle = cells[titleIndex ?? 4] || "";
            const cleanedTitle = cleanTitle(rawTitle);
            const title =
                titleIndex !== undefined && cleanedTitle
                    ? cleanedTitle
                    : pickTitle(cells);
            const units = parseUnits(cells, headerIndexes, titleIndex);
            const teacher = stripHtml(cells[teacherIndex ?? 9] || "");
            const scheduleText = stripHtml(
                scheduleIndex !== undefined
                    ? cells[scheduleIndex] || ""
                    : cells.join(" "),
            );
            const schedule = extractSchedule(scheduleText);

            if (!id || !title) return null;

            return {
                id,
                title,
                teacher,
                units,
                examDate: extractExamDate(scheduleText),
                schedule,
            };
        })
        .filter(Boolean);

    // Deduplicate courses by ID (multi-page HTML may contain repeats)
    const seen = new Map();
    for (const course of parsed) {
        if (!seen.has(course.id)) {
            seen.set(course.id, course);
        }
    }
    return Array.from(seen.values());
};
