import { Droppable } from "@hello-pangea/dnd";
import { useMemo } from "react";
import CourseCard from "./CourseCard";
import { buildScheduleItems, detectConflicts } from "../utils/conflicts";

const DAYS = ["شنبه", "یک شنبه", "دوشنبه", "سه شنبه", "چهارشنبه", "پنجشنبه"];
const START_HOUR = 7;
const END_HOUR = 20;
const COL_WIDTH = 80; // px per hour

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

    const totalHours = END_HOUR - START_HOUR;

    return (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            {/* Time header row */}
            <div className="flex border-b border-slate-200 dark:border-slate-700">
                <div className="flex-1 overflow-x-auto">
                    <div
                        className="flex"
                        style={{ minWidth: totalHours * COL_WIDTH }}
                    >
                        {hours.map((hour) => (
                            <div
                                key={hour}
                                className="shrink-0 border-l border-slate-100 py-2 text-center text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400"
                                style={{ width: COL_WIDTH }}
                            >
                                {`${String(hour).padStart(2, "0")}:۰۰`}
                            </div>
                        ))}
                    </div>
                </div>
                <div className="w-24 shrink-0 py-2 text-center text-xs font-semibold text-slate-500 dark:text-slate-400" />
            </div>

            {/* Day rows */}
            {DAYS.map((day) => {
                const itemsForDay = scheduleItems.filter(
                    (item) => item.day === day,
                );
                return (
                    <Droppable droppableId={`day-${day}`} key={day}>
                        {(provided) => (
                            <div className="flex border-b border-slate-100 last:border-b-0 dark:border-slate-800">
                                {/* Schedule area */}
                                <div className="flex-1 overflow-x-auto">
                                    <div
                                        ref={provided.innerRef}
                                        {...provided.droppableProps}
                                        className="relative"
                                        style={{
                                            minWidth: totalHours * COL_WIDTH,
                                            height: 72,
                                        }}
                                    >
                                        {/* Grid lines */}
                                        {hours.map((hour) => (
                                            <div
                                                key={`${day}-${hour}`}
                                                className="absolute top-0 bottom-0 border-l border-slate-50 dark:border-slate-800/50"
                                                style={{
                                                    left:
                                                        (hour - START_HOUR) *
                                                        COL_WIDTH,
                                                    width: COL_WIDTH,
                                                }}
                                            />
                                        ))}

                                        {/* Course blocks */}
                                        {itemsForDay.map((item) => {
                                            const left =
                                                (item.start - START_HOUR) *
                                                COL_WIDTH;
                                            const width =
                                                (item.end - item.start) *
                                                COL_WIDTH;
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
                                                ) ||
                                                conflictKeys.has(item.key);

                                            return (
                                                <CourseCard
                                                    key={item.key}
                                                    title={item.course.title}
                                                    code={item.course.id}
                                                    teacher={
                                                        item.course.teacher
                                                    }
                                                    start={item.start}
                                                    end={item.end}
                                                    left={left}
                                                    width={width}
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

                                {/* Day label */}
                                <div className="flex w-24 shrink-0 items-center justify-center border-r border-slate-200 bg-slate-50/50 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200">
                                    {day}
                                </div>
                            </div>
                        )}
                    </Droppable>
                );
            })}

            {/* Empty state */}
            {selectedCourses.length === 0 && (
                <div className="p-8 text-center text-sm text-slate-400 dark:text-slate-500">
                    برای مشاهده برنامه هفتگی، ابتدا دروس را از پنل سمت چپ
                    انتخاب کنید.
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
