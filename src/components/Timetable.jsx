import { Droppable } from "@hello-pangea/dnd";
import { useMemo } from "react";
import CourseCard from "./CourseCard";
import { buildScheduleItems, detectConflicts } from "../utils/conflicts";

const DAYS = ["شنبه", "یک شنبه", "دوشنبه", "سه شنبه", "چهارشنبه", "پنجشنبه"];
const START_HOUR = 7;
const END_HOUR = 20;
const TOTAL_HOURS = END_HOUR - START_HOUR;
const BASE_ROW_H = 56; // px – single-lane row height

/** Assign a lane index to each item so overlapping items stack vertically */
const assignLanes = (items) => {
    const sorted = [...items].sort(
        (a, b) => a.start - b.start || a.end - b.end,
    );
    const lanes = []; // each lane = end-time of the last item placed there
    return sorted.map((item) => {
        let placed = -1;
        for (let i = 0; i < lanes.length; i++) {
            if (lanes[i] <= item.start) {
                placed = i;
                break;
            }
        }
        if (placed === -1) {
            placed = lanes.length;
            lanes.push(0);
        }
        lanes[placed] = item.end;
        return { ...item, lane: placed, totalLanes: 0 };
    });
};

const withLaneTotals = (items) => {
    const laned = assignLanes(items);
    const maxLane = laned.reduce((m, it) => Math.max(m, it.lane), 0) + 1;
    return laned.map((it) => ({ ...it, totalLanes: maxLane }));
};

export default function Timetable({
    selectedCourses,
    onRemoveCourse,
    onResolveConflict,
}) {
    const hours = useMemo(
        () =>
            Array.from(
                { length: END_HOUR - START_HOUR },
                (_, i) => START_HOUR + i,
            ),
        [],
    );

    const {
        scheduleItems,
        courseTitleById,
        conflictKeys,
        conflictMap,
        conflictCourseIds,
        noTimeCourses,
    } = useMemo(() => {
        const items = buildScheduleItems(selectedCourses);
        const titleMap = new Map();
        selectedCourses.forEach((course) =>
            titleMap.set(course.id, course.title),
        );
        const conflicts = detectConflicts(items);
        const noTime = selectedCourses.filter(
            (course) => course.schedule.length === 0,
        );
        return {
            scheduleItems: items,
            courseTitleById: titleMap,
            ...conflicts,
            noTimeCourses: noTime,
        };
    }, [selectedCourses]);

    return (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            {/* ── Time header row ── */}
            <div className="flex border-b border-slate-200 dark:border-slate-700">
                <div className="w-20 shrink-0 border-l border-slate-200 py-2 text-center text-xs font-semibold text-slate-500 dark:border-slate-700 dark:text-slate-400" />
                <div className="flex flex-1">
                    {hours.map((hour) => (
                        <div
                            key={hour}
                            className="border-l border-slate-100 py-2 text-center text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400"
                            style={{ width: `${100 / TOTAL_HOURS}%` }}
                        >
                            {`${String(hour).padStart(2, "0")}:۰۰`}
                        </div>
                    ))}
                </div>
            </div>

            {/* ── Day rows ── */}
            {DAYS.map((day) => {
                const itemsForDay = scheduleItems.filter(
                    (item) => item.day === day,
                );
                const lanedItems = withLaneTotals(itemsForDay);
                const maxLanes = lanedItems.length
                    ? lanedItems[0].totalLanes
                    : 1;
                const rowHeight = maxLanes * BASE_ROW_H;

                return (
                    <Droppable droppableId={`day-${day}`} key={day}>
                        {(provided) => (
                            <div className="flex border-b border-slate-100 last:border-b-0 dark:border-slate-800">
                                {/* Day label */}
                                <div className="flex w-20 shrink-0 items-center justify-center border-l border-slate-200 bg-slate-50/50 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200">
                                    {day}
                                </div>

                                {/* Schedule area */}
                                <div className="flex-1">
                                    <div
                                        ref={provided.innerRef}
                                        {...provided.droppableProps}
                                        className="relative"
                                        style={{ height: rowHeight }}
                                    >
                                        {/* Grid lines */}
                                        {hours.map((hour) => (
                                            <div
                                                key={`${day}-${hour}`}
                                                className="absolute top-0 bottom-0 border-r border-slate-50 dark:border-slate-800/50"
                                                style={{
                                                    right: `${((hour - START_HOUR) / TOTAL_HOURS) * 100}%`,
                                                    width: `${100 / TOTAL_HOURS}%`,
                                                }}
                                            />
                                        ))}

                                        {/* Course blocks */}
                                        {lanedItems.map((item) => {
                                            const leftPct =
                                                ((item.start - START_HOUR) /
                                                    TOTAL_HOURS) *
                                                100;
                                            const widthPct =
                                                ((item.end - item.start) /
                                                    TOTAL_HOURS) *
                                                100;
                                            const laneH =
                                                rowHeight / item.totalLanes;
                                            const topPx = item.lane * laneH;
                                            const courseConflicts =
                                                conflictMap.get(
                                                    item.courseId,
                                                ) || new Set();
                                            const conflictNames = Array.from(
                                                courseConflicts,
                                            )
                                                .map((id) =>
                                                    courseTitleById.get(id),
                                                )
                                                .filter(Boolean);
                                            const isConflict =
                                                conflictCourseIds.has(
                                                    item.courseId,
                                                ) || conflictKeys.has(item.key);

                                            return (
                                                <CourseCard
                                                    key={item.key}
                                                    title={item.course.title}
                                                    code={item.course.id}
                                                    teacher={
                                                        item.course.teacher
                                                    }
                                                    leftPct={leftPct}
                                                    widthPct={widthPct}
                                                    topPx={topPx}
                                                    heightPx={laneH}
                                                    isConflict={isConflict}
                                                    onDelete={() =>
                                                        onRemoveCourse(
                                                            item.courseId,
                                                        )
                                                    }
                                                    onResolveConflict={() =>
                                                        onResolveConflict(
                                                            item.courseId,
                                                        )
                                                    }
                                                    hasConflicts={
                                                        courseConflicts.size > 0
                                                    }
                                                    conflictNames={
                                                        conflictNames
                                                    }
                                                />
                                            );
                                        })}
                                        {provided.placeholder}
                                    </div>
                                </div>
                            </div>
                        )}
                    </Droppable>
                );
            })}

            {/* Empty state */}
            {selectedCourses.length === 0 && (
                <div className="p-8 text-center text-sm text-slate-400 dark:text-slate-500">
                    برای مشاهده برنامه هفتگی، ابتدا دروس را از پنل سمت چپ انتخاب
                    کنید.
                </div>
            )}

            {/* No-time courses */}
            {noTimeCourses.length > 0 && (
                <div className="border-t border-slate-200 p-4 dark:border-slate-700">
                    <div className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        دروس بدون زمان
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {noTimeCourses.map((course) => (
                            <div
                                key={course.id}
                                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                            >
                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                    {course.title}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => onRemoveCourse(course.id)}
                                    className="text-slate-400 transition hover:text-red-500"
                                >
                                    ✕
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
