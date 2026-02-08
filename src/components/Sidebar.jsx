import { Droppable, Draggable } from "@hello-pangea/dnd";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const useDebounce = (value, delay = 200) => {
    const [debouncedValue, setDebouncedValue] = useState(value);
    useEffect(() => {
        const timer = setTimeout(() => setDebouncedValue(value), delay);
        return () => clearTimeout(timer);
    }, [value, delay]);
    return debouncedValue;
};

const groupByTitle = (courses) => {
    const map = new Map();
    courses.forEach((course) => {
        if (!map.has(course.title)) {
            map.set(course.title, []);
        }
        map.get(course.title).push(course);
    });
    return Array.from(map.entries()).map(([title, items]) => ({
        title,
        items,
    }));
};

export default function Sidebar({ courses, selectedCourses, onAddCourse }) {
    const [query, setQuery] = useState("");
    const debouncedQuery = useDebounce(query, 200);

    const selectedIds = useMemo(
        () => new Set(selectedCourses.map((course) => course.id)),
        [selectedCourses],
    );

    const groupedCourses = useMemo(() => {
        const trimmed = debouncedQuery.trim();
        const filtered = trimmed
            ? courses.filter((course) =>
                  course.title.toLowerCase().includes(trimmed.toLowerCase()),
              )
            : courses;
        const timedCourses = filtered.filter(
            (course) => course.schedule.length > 0,
        );
        let dragIndex = 0;
        return groupByTitle(timedCourses).map((group) => ({
            title: group.title,
            items: group.items.map((item) => ({
                ...item,
                dragIndex: dragIndex++,
            })),
        }));
    }, [courses, debouncedQuery]);

    const noTimeCourses = useMemo(() => {
        const trimmed = debouncedQuery.trim();
        const filtered = trimmed
            ? courses.filter((course) =>
                  course.title.toLowerCase().includes(trimmed.toLowerCase()),
              )
            : courses;
        return filtered.filter((course) => course.schedule.length === 0);
    }, [courses, debouncedQuery]);

    return (
        <div className="flex h-full flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    لیست دروس
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    جستجو بر اساس نام درس
                </p>
            </div>

            <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="مثلاً نظریه گراف"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-10 pl-4 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
            </div>

            <Droppable droppableId="catalog" isDropDisabled>
                {(provided) => (
                    <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className="flex flex-col gap-4 overflow-y-auto"
                        style={{ maxHeight: "70vh" }}
                    >
                        {groupedCourses.map((group) => (
                            <div
                                key={group.title}
                                className="flex flex-col gap-3"
                            >
                                <div className="text-xs font-semibold text-slate-500 dark:text-slate-300">
                                    {group.title}
                                </div>
                                <div className="flex flex-col gap-2">
                                    {group.items.map((course) => {
                                        const isSelected = selectedIds.has(
                                            course.id,
                                        );
                                        return (
                                            <Draggable
                                                key={course.id}
                                                draggableId={course.id}
                                                index={course.dragIndex}
                                            >
                                                {(dragProvided) => (
                                                    <div
                                                        ref={
                                                            dragProvided.innerRef
                                                        }
                                                        {...dragProvided.draggableProps}
                                                        {...dragProvided.dragHandleProps}
                                                        className="rounded-xl border border-slate-200 bg-white p-3 transition hover:border-indigo-200 hover:shadow-sm dark:border-slate-700 dark:bg-slate-900"
                                                    >
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div>
                                                                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                                                    {
                                                                        course.title
                                                                    }
                                                                </h3>
                                                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                                                    {
                                                                        course.teacher
                                                                    }
                                                                </p>
                                                            </div>
                                                            <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-200">
                                                                {course.units
                                                                    ? `${course.units} واحد`
                                                                    : "واحد نامشخص"}
                                                            </span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                onAddCourse(
                                                                    course.id,
                                                                )
                                                            }
                                                            disabled={
                                                                isSelected
                                                            }
                                                            className={`mt-3 w-full rounded-lg px-3 py-2 text-xs font-medium transition ${
                                                                isSelected
                                                                    ? "cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-400"
                                                                    : "bg-indigo-600 text-white hover:bg-indigo-500"
                                                            }`}
                                                        >
                                                            {isSelected
                                                                ? "انتخاب شد"
                                                                : "اضافه به برنامه"}
                                                        </button>
                                                    </div>
                                                )}
                                            </Draggable>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                        {groupedCourses.length === 0 &&
                            noTimeCourses.length === 0 && (
                                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-300">
                                    درسی با این نام پیدا نشد.
                                </div>
                            )}
                        {provided.placeholder}
                    </div>
                )}
            </Droppable>

            {noTimeCourses.length > 0 && (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <div className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-300">
                        دروس بدون زمان
                    </div>
                    <div className="flex flex-col gap-2">
                        {noTimeCourses.map((course) => {
                            const isSelected = selectedIds.has(course.id);
                            return (
                                <div
                                    key={course.id}
                                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                                >
                                    <div>
                                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-100">
                                            {course.title}
                                        </div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                            گروه: {course.id}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => onAddCourse(course.id)}
                                        disabled={isSelected}
                                        className={`rounded-full px-3 py-1 text-[10px] font-medium transition ${
                                            isSelected
                                                ? "cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-400"
                                                : "bg-indigo-600 text-white hover:bg-indigo-500"
                                        }`}
                                    >
                                        {isSelected ? "انتخاب شد" : "افزودن"}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
