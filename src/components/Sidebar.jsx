import { Droppable, Draggable } from "@hello-pangea/dnd";
import {
    Search,
    MonitorSmartphone,
    Download,
    MousePointerClick,
    GripVertical,
    Clock,
} from "lucide-react";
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

const GUIDE_STEPS = [
    {
        icon: Download,
        title: "نصب افزونه مرورگر",
        desc: "افزونه گلستان‌پلاس را از فولدر extension به صورت unpacked در Chrome نصب کنید.",
    },
    {
        icon: MonitorSmartphone,
        title: "ورود به گزارش ۲۱۲ گلستان",
        desc: 'در سامانه گلستان به بخش "گزارش ۲۱۲ - برنامه کلاسی ارائه شده" بروید.',
    },
    {
        icon: MousePointerClick,
        title: 'کلیک روی "ارسال به گلستان‌پلاس"',
        desc: "دکمه‌ای که افزونه روی صفحه اضافه کرده را بزنید. دروس به‌صورت خودکار وارد می‌شوند.",
    },
    {
        icon: GripVertical,
        title: "انتخاب و چیدمان دروس",
        desc: "دروس را از این پنل به جدول هفتگی اضافه کنید یا بکشید. تداخل‌ها خودکار نمایش داده می‌شوند.",
    },
];

function UsageGuide() {
    return (
        <div className="flex flex-col gap-4">
            <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    راهنمای استفاده
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    برای شروع، مراحل زیر را دنبال کنید
                </p>
            </div>

            <div className="flex flex-col gap-3">
                {GUIDE_STEPS.map((step, index) => (
                    <div
                        key={step.title}
                        className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/60"
                    >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-400">
                            <step.icon className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                                <span className="ml-1 text-indigo-500">
                                    {index + 1}.
                                </span>
                                {step.title}
                            </div>
                            <p className="mt-0.5 text-xs leading-5 text-slate-500 dark:text-slate-400">
                                {step.desc}
                            </p>
                        </div>
                    </div>
                ))}
            </div>

            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-3 text-xs leading-5 text-amber-800 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
                💡 پس از دریافت دروس از گلستان، لیست دروس در همین پنل نمایش داده
                خواهد شد.
            </div>
        </div>
    );
}

export default function Sidebar({ courses, selectedCourses, onAddCourse }) {
    const hasCourses = courses.length > 0;

    if (!hasCourses) {
        return (
            <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <UsageGuide />
            </div>
        );
    }

    return (
        <CourseList
            courses={courses}
            selectedCourses={selectedCourses}
            onAddCourse={onAddCourse}
        />
    );
}

/** Format decimal hour (e.g. 8.5) to "۸:۳۰" */
const formatTime = (decimal) => {
    const h = Math.floor(decimal);
    const m = Math.round((decimal - h) * 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

/** Short day name */
const shortDay = (day) => {
    const map = {
        شنبه: "ش",
        "یک شنبه": "۱ش",
        دوشنبه: "۲ش",
        "سه شنبه": "۳ش",
        چهارشنبه: "۴ش",
        پنجشنبه: "۵ش",
    };
    return map[day] || day;
};

function CourseList({ courses, selectedCourses, onAddCourse }) {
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
        let dragIndex = 0;
        return groupByTitle(filtered).map((group) => ({
            title: group.title,
            items: group.items.map((item) => ({
                ...item,
                dragIndex: dragIndex++,
            })),
        }));
    }, [courses, debouncedQuery]);

    return (
        <div className="flex h-full flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    لیست دروس
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                    درس مورد نظر را انتخاب کنید
                </p>
            </div>

            <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="جستجوی درس..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-10 pl-4 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
            </div>

            <Droppable droppableId="catalog" isDropDisabled>
                {(provided) => (
                    <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className="flex flex-col gap-3 overflow-y-auto"
                        style={{ maxHeight: "75vh" }}
                    >
                        {groupedCourses.map((group) => (
                            <div key={group.title}>
                                {/* Course title heading */}
                                <div className="mb-1.5 flex items-center justify-between">
                                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                                        {group.title}
                                    </span>
                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                        {group.items.length} گروه
                                    </span>
                                </div>

                                {/* Groups under this title */}
                                <div className="flex flex-col gap-1.5">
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
                                                        className={`rounded-lg border px-3 py-2 transition hover:shadow-sm ${
                                                            isSelected
                                                                ? "border-indigo-200 bg-indigo-50/50 dark:border-indigo-900/50 dark:bg-indigo-950/30"
                                                                : "border-slate-200 bg-white hover:border-indigo-200 dark:border-slate-700 dark:bg-slate-900"
                                                        }`}
                                                    >
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div className="min-w-0 flex-1">
                                                                {/* Teacher + code */}
                                                                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                                                                    {
                                                                        course.teacher
                                                                    }
                                                                </div>
                                                                <div className="mt-0.5 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                                                                    {course.id}
                                                                    {course.units
                                                                        ? ` · ${course.units} واحد`
                                                                        : ""}
                                                                </div>

                                                                {/* Schedule info */}
                                                                {course.schedule
                                                                    .length >
                                                                    0 && (
                                                                    <div className="mt-1.5 flex flex-wrap gap-1">
                                                                        {course.schedule.map(
                                                                            (
                                                                                s,
                                                                                i,
                                                                            ) => (
                                                                                <span
                                                                                    key={`${course.id}-${i}`}
                                                                                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                                                >
                                                                                    <Clock className="h-3 w-3 shrink-0 text-slate-400" />
                                                                                    {shortDay(
                                                                                        s.day,
                                                                                    )}{" "}
                                                                                    {formatTime(
                                                                                        s.start,
                                                                                    )}

                                                                                    -
                                                                                    {formatTime(
                                                                                        s.end,
                                                                                    )}
                                                                                </span>
                                                                            ),
                                                                        )}
                                                                    </div>
                                                                )}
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
                                                                className={`mt-1 shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                                                    isSelected
                                                                        ? "cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                                                                        : "bg-indigo-600 text-white hover:bg-indigo-500"
                                                                }`}
                                                            >
                                                                {isSelected
                                                                    ? "✓"
                                                                    : "افزودن"}
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </Draggable>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                        {groupedCourses.length === 0 && (
                            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-300">
                                درسی با این نام پیدا نشد.
                            </div>
                        )}
                        {provided.placeholder}
                    </div>
                )}
            </Droppable>
        </div>
    );
}
