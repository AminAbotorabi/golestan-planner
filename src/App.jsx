import { DragDropContext } from "@hello-pangea/dnd";
import { useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import ExamSchedule from "./components/ExamSchedule";
import Sidebar from "./components/Sidebar";
import ThemeToggle from "./components/ThemeToggle";
import Timetable from "./components/Timetable";
import useSelectedCoursesPersistence from "./hooks/useSelectedCoursesPersistence";
import { useCourseStore } from "./store/useCourseStore";
import { parseReport212Browser } from "./utils/parseReport212Browser";

const TABS = [
    { id: "weekly", label: "برنامه هفتگی" },
    { id: "courses", label: "دروس ارائه شده" },
    { id: "exam", label: "برنامه امتحان" },
];

export default function App() {
    const allCourses = useCourseStore((state) => state.allCourses);
    const selectedCourses = useCourseStore((state) => state.selectedCourses);
    const addCourseById = useCourseStore((state) => state.addCourseById);
    const removeCourse = useCourseStore((state) => state.removeCourse);
    const resolveConflicts = useCourseStore((state) => state.resolveConflicts);
    const setAllCourses = useCourseStore((state) => state.setAllCourses);

    const printRef = useRef(null);
    const [theme, setTheme] = useState("light");
    const [activeTab, setActiveTab] = useState("weekly");
    const [showSidebar, setShowSidebar] = useState(true);
    const [lastSync, setLastSync] = useState(() => {
        try {
            return localStorage.getItem("lastSync") || null;
        } catch {
            return null;
        }
    });
    const { totalUnits, unknownUnitsCount } = useMemo(() => {
        let total = 0;
        let unknown = 0;
        selectedCourses.forEach((course) => {
            if (course.units && course.units > 0) {
                total += course.units;
            } else {
                unknown += 1;
            }
        });
        return { totalUnits: total, unknownUnitsCount: unknown };
    }, [selectedCourses]);

    useSelectedCoursesPersistence();

    useEffect(() => {
        const storedTheme = localStorage.getItem("theme");
        console.log(
            "[THEME-DEBUG] init effect | localStorage.theme =",
            storedTheme,
            "| <html> classes =",
            document.documentElement.classList.toString(),
        );
        if (storedTheme) {
            setTheme(storedTheme === "dark" ? "dark" : "light");
            return;
        }
        const prefersDark = window.matchMedia?.(
            "(prefers-color-scheme: dark)",
        ).matches;
        console.log(
            "[THEME-DEBUG] no stored theme, prefersDark =",
            prefersDark,
        );
        setTheme(prefersDark ? "dark" : "light");
    }, []);

    useEffect(() => {
        const root = window.document.documentElement;
        if (theme === "dark") {
            root.classList.add("dark");
        } else {
            root.classList.remove("dark");
        }
        localStorage.setItem("theme", theme);
    }, [theme]);

    useEffect(() => {
        const handler = (event) => {
            const trustedOrigin =
                !event.origin ||
                event.origin === "" ||
                event.origin === window.location.origin;
            if (!trustedOrigin) return;
            if (event.data?.type !== "GOLESTAN_REPORT_212_HTML") return;
            const courses = parseReport212Browser(event.data.payload || "");
            if (courses.length > 0) {
                setAllCourses(courses);
                const nextSync = new Date().toLocaleTimeString("fa-IR");
                setLastSync(nextSync);
                localStorage.setItem("lastSync", nextSync);
            }
        };
        window.addEventListener("message", handler);
        return () => window.removeEventListener("message", handler);
    }, [setAllCourses]);

    useEffect(() => {
        if (!window.chrome?.storage?.local) return;
        window.chrome.storage.local.get(["golestanReport212Html"], (result) => {
            const html = result?.golestanReport212Html;
            if (!html) return;
            const courses = parseReport212Browser(html);
            if (courses.length > 0) {
                setAllCourses(courses);
            }
        });
    }, [setAllCourses]);

    const handleDragEnd = (result) => {
        if (!result.destination) return;
        if (result.destination.droppableId.startsWith("day-")) {
            addCourseById(result.draggableId);
        }
    };

    const handleExportPdf = useReactToPrint({
        content: () => printRef.current,
        documentTitle: "golestan-schedule",
        pageStyle: "@page { size: A4 landscape; margin: 18mm; }",
    });

    const handleToggleTheme = () => {
        setTheme((prev) => {
            const next = prev === "dark" ? "light" : "dark";
            console.log(
                "[THEME-DEBUG] toggle:",
                prev,
                "->",
                next,
                "| <html> classes BEFORE:",
                document.documentElement.classList.toString(),
            );
            return next;
        });
    };

    // Debug: log every time the theme effect fires
    useEffect(() => {
        const root = window.document.documentElement;
        console.log(
            "[THEME-DEBUG] effect fired, theme state =",
            theme,
            "| <html> classes BEFORE:",
            root.classList.toString(),
        );
        if (theme === "dark") {
            root.classList.add("dark");
        } else {
            root.classList.remove("dark");
        }
        console.log(
            "[THEME-DEBUG] <html> classes AFTER:",
            root.classList.toString(),
        );
        localStorage.setItem("theme", theme);
    }, [theme]);

    // Debug: log on mount to see initial state
    useEffect(() => {
        console.log(
            "[THEME-DEBUG] mount | localStorage.theme =",
            localStorage.getItem("theme"),
            "| <html> classes =",
            document.documentElement.classList.toString(),
            "| prefers-color-scheme dark =",
            window.matchMedia?.("(prefers-color-scheme: dark)").matches,
        );
    }, []);

    return (
        <DragDropContext onDragEnd={handleDragEnd}>
            <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
                {/* ── Navbar ── */}
                <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80 print:hidden">
                    <div className="mx-auto flex max-w-screen-2xl items-center justify-between px-6 py-2">
                        {/* Logo + Tabs */}
                        <div className="flex items-center gap-6">
                            <span className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                                گلستان‌پلاس
                            </span>
                            <nav className="flex gap-1">
                                {TABS.map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                                            activeTab === tab.id
                                                ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300"
                                                : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </nav>
                        </div>

                        {/* Right side */}
                        <div className="flex items-center gap-4">
                            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                                تعداد واحد اخذ شده:{" "}
                                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                    {totalUnits}
                                </span>
                                {unknownUnitsCount > 0 && (
                                    <span className="text-slate-400">
                                        {" "}
                                        (+{unknownUnitsCount} نامشخص)
                                    </span>
                                )}
                            </div>
                            {lastSync && (
                                <div className="text-[11px] text-slate-400">
                                    همگام: {lastSync}
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowSidebar((s) => !s)}
                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                                {showSidebar
                                    ? "▲ مخفی کردن لیست درس‌ها"
                                    : "▼ نمایش لیست درس‌ها"}
                            </button>
                            <button
                                type="button"
                                onClick={handleExportPdf}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                                خروجی PDF
                            </button>
                            <ThemeToggle
                                isDark={theme === "dark"}
                                onToggle={handleToggleTheme}
                            />
                        </div>
                    </div>
                </header>

                {/* ── Sidebar overlay drawer ── */}
                {showSidebar && (
                    <div
                        className="fixed inset-0 z-40 print:hidden"
                        onClick={() => setShowSidebar(false)}
                        onKeyDown={(e) =>
                            e.key === "Escape" && setShowSidebar(false)
                        }
                    >
                        {/* Backdrop */}
                        <div className="absolute inset-0 bg-black/30 transition-opacity" />

                        {/* Drawer panel – slides from right (RTL) */}
                        <aside
                            className="absolute top-0 right-0 bottom-0 w-80 overflow-y-auto border-l border-slate-200 bg-white shadow-xl transition-transform dark:border-slate-700 dark:bg-slate-900 lg:w-96"
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                        >
                            <div className="p-4">
                                <Sidebar
                                    courses={allCourses}
                                    selectedCourses={selectedCourses}
                                    onAddCourse={addCourseById}
                                />
                            </div>
                        </aside>
                    </div>
                )}

                {/* ── Body ── */}
                <div className="mx-auto max-w-screen-2xl px-6 py-6">
                    <main>
                        <div ref={printRef} className="space-y-4">
                            {/* Print header (hidden on screen) */}
                            <div className="hidden print:block">
                                <div className="text-lg font-semibold">
                                    دانشگاه اصفهان - دانشکده ریاضی و کامپیوتر
                                    خوانسار
                                </div>
                                <div className="mt-1 text-sm">
                                    نام دانشجو: امین ابوترابی
                                </div>
                                <div className="text-sm">
                                    شماره دانشجویی: ۴۰۲۶۰۱۳۰۰۲
                                </div>
                            </div>

                            {activeTab === "weekly" && (
                                <Timetable
                                    selectedCourses={selectedCourses}
                                    onRemoveCourse={removeCourse}
                                    onResolveConflict={resolveConflicts}
                                />
                            )}

                            {activeTab === "courses" && (
                                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                                    {allCourses.length === 0 ? (
                                        <div className="py-12 text-center text-sm text-slate-400 dark:text-slate-500">
                                            هنوز درسی بارگذاری نشده است. ابتدا
                                            از گلستان دروس را دریافت کنید.
                                        </div>
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-right text-sm">
                                                <thead>
                                                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-700 dark:text-slate-400">
                                                        <th className="py-2 pl-4">
                                                            ردیف
                                                        </th>
                                                        <th className="py-2 pl-4">
                                                            نام درس
                                                        </th>
                                                        <th className="py-2 pl-4">
                                                            کد-گروه
                                                        </th>
                                                        <th className="py-2 pl-4">
                                                            استاد
                                                        </th>
                                                        <th className="py-2 pl-4">
                                                            واحد
                                                        </th>
                                                        <th className="py-2">
                                                            عملیات
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {allCourses.map(
                                                        (course, index) => {
                                                            const isSelected =
                                                                selectedCourses.some(
                                                                    (sc) =>
                                                                        sc.id ===
                                                                        course.id,
                                                                );
                                                            return (
                                                                <tr
                                                                    key={
                                                                        course.id
                                                                    }
                                                                    className="border-b border-slate-100 last:border-b-0 dark:border-slate-800"
                                                                >
                                                                    <td className="py-2 pl-4 text-xs text-slate-400">
                                                                        {index +
                                                                            1}
                                                                    </td>
                                                                    <td className="py-2 pl-4 font-medium text-slate-800 dark:text-slate-200">
                                                                        {
                                                                            course.title
                                                                        }
                                                                    </td>
                                                                    <td className="py-2 pl-4 text-xs text-slate-500 dark:text-slate-400">
                                                                        {
                                                                            course.id
                                                                        }
                                                                    </td>
                                                                    <td className="py-2 pl-4 text-xs text-slate-600 dark:text-slate-300">
                                                                        {
                                                                            course.teacher
                                                                        }
                                                                    </td>
                                                                    <td className="py-2 pl-4 text-xs text-slate-500 dark:text-slate-400">
                                                                        {course.units ||
                                                                            "—"}
                                                                    </td>
                                                                    <td className="py-2">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                addCourseById(
                                                                                    course.id,
                                                                                )
                                                                            }
                                                                            disabled={
                                                                                isSelected
                                                                            }
                                                                            className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                                                                                isSelected
                                                                                    ? "cursor-not-allowed text-slate-400"
                                                                                    : "bg-indigo-600 text-white hover:bg-indigo-500"
                                                                            }`}
                                                                        >
                                                                            {isSelected
                                                                                ? "انتخاب شده"
                                                                                : "افزودن"}
                                                                        </button>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        },
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            )}

                            {activeTab === "exam" && (
                                <ExamSchedule
                                    selectedCourses={selectedCourses}
                                />
                            )}
                        </div>
                    </main>
                </div>
            </div>
        </DragDropContext>
    );
}
