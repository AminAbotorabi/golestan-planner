import { Droppable } from "@hello-pangea/dnd";
import { useMemo } from "react";
import CourseCard from "./CourseCard";
import { buildScheduleItems, detectConflicts } from "../utils/conflicts";

const DAYS = ["شنبه", "یک شنبه", "دوشنبه", "سه شنبه", "چهارشنبه", "پنجشنبه"];
const START_HOUR = 8;
const END_HOUR = 19;
const ROW_HEIGHT = 56;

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
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="grid grid-cols-[repeat(6,minmax(0,1fr))_80px] border-b border-slate-200">
                {DAYS.map((day) => (
                    <div
                        key={day}
                        className="px-2 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                        {day}
                    </div>
                ))}
                <div className="px-2 py-3 text-xs font-medium text-slate-400">
                    ساعت
                </div>
            </div>

            <div className="grid grid-cols-[repeat(6,minmax(0,1fr))_80px]">
                {DAYS.map((day) => {
                    const itemsForDay = scheduleItems.filter(
                        (item) => item.day === day,
                    );
                    return (
                        <Droppable droppableId={`day-${day}`} key={day}>
                            {(provided) => (
                                <div
                                    ref={provided.innerRef}
                                    {...provided.droppableProps}
                                    className="relative border-l border-slate-200 dark:border-slate-700"
                                >
                                    {hours.map((hour) => (
                                        <div
                                            key={`${day}-${hour}`}
                                            className="border-b border-slate-100 dark:border-slate-800"
                                            style={{ height: ROW_HEIGHT }}
                                        />
                                    ))}

                                    {itemsForDay.map((item) => {
                                        const top =
                                            (item.start - START_HOUR) *
                                            ROW_HEIGHT;
                                        const height =
                                            (item.end - item.start) *
                                            ROW_HEIGHT;
                                        const courseConflicts =
                                            conflictMap.get(item.courseId) ||
                                            new Set();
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
                                                teacher={item.course.teacher}
                                                start={item.start}
                                                end={item.end}
                                                top={top}
                                                height={height}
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
                                                conflictNames={conflictNames}
                                            />
                                        );
                                    })}
                                    {provided.placeholder}
                                </div>
                            )}
                        </Droppable>
                    );
                })}

                <div className="flex flex-col border-r border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                    {hours.map((hour) => (
                        <div
                            key={hour}
                            className="flex items-start justify-center border-b border-slate-200 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-300"
                            style={{ height: ROW_HEIGHT }}
                        >
                            <span className="mt-2">{`${hour}:00`}</span>
                        </div>
                    ))}
                </div>
            </div>

            {selectedCourses.length === 0 && (
                <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    هنوز درسی انتخاب نشده است. از لیست سمت راست شروع کنید.
                </div>
            )}

            {noTimeCourses.length > 0 && (
                <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <div className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-300">
                        دروس بدون زمان
                    </div>
                    <div className="flex flex-col gap-2">
                        {noTimeCourses.map((course) => (
                            <div
                                key={course.id}
                                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                            >
                                <span>{course.title}</span>
                                <button
                                    type="button"
                                    onClick={() => onRemoveCourse(course.id)}
                                    className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-500 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                >
                                    حذف
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
