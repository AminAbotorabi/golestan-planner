import { normalizeDay } from "./schedule";

export const buildScheduleItems = (courses) => {
    const items = [];
    courses.forEach((course) => {
        course.schedule.forEach((slot, index) => {
            items.push({
                key: `${course.id}-${index}-${slot.day}-${slot.start}-${slot.end}`,
                course,
                courseId: course.id,
                day: normalizeDay(slot.day),
                start: slot.start,
                end: slot.end,
            });
        });
    });
    return items;
};

export const detectConflicts = (items) => {
    const conflictKeys = new Set();
    const conflictCourseIds = new Set();
    const conflictMap = new Map();
    const byDay = new Map();

    items.forEach((item) => {
        if (!byDay.has(item.day)) {
            byDay.set(item.day, []);
        }
        byDay.get(item.day).push(item);
    });

    byDay.forEach((dayItems) => {
        const sorted = [...dayItems].sort((a, b) => a.start - b.start);
        for (let i = 0; i < sorted.length; i += 1) {
            for (let j = i + 1; j < sorted.length; j += 1) {
                if (sorted[j].start >= sorted[i].end) break;
                if (sorted[j].start < sorted[i].end) {
                    conflictKeys.add(sorted[i].key);
                    conflictKeys.add(sorted[j].key);
                    conflictCourseIds.add(sorted[i].courseId);
                    conflictCourseIds.add(sorted[j].courseId);

                    if (!conflictMap.has(sorted[i].courseId)) {
                        conflictMap.set(sorted[i].courseId, new Set());
                    }
                    if (!conflictMap.has(sorted[j].courseId)) {
                        conflictMap.set(sorted[j].courseId, new Set());
                    }
                    conflictMap.get(sorted[i].courseId).add(sorted[j].courseId);
                    conflictMap.get(sorted[j].courseId).add(sorted[i].courseId);
                }
            }
        }
    });

    return { conflictKeys, conflictMap, conflictCourseIds };
};

export const getConflictsByCourse = (courses) => {
    const items = buildScheduleItems(courses);
    return detectConflicts(items).conflictMap;
};
