import { DragDropContext } from "@hello-pangea/dnd";
import { useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import Sidebar from "./components/Sidebar";
import ThemeToggle from "./components/ThemeToggle";
import Timetable from "./components/Timetable";
import useSelectedCoursesPersistence from "./hooks/useSelectedCoursesPersistence";
import { useCourseStore } from "./store/useCourseStore";
import { parseReport212Browser } from "./utils/parseReport212Browser";

export default function App() {
    const allCourses = useCourseStore((state) => state.allCourses);
    const selectedCourses = useCourseStore((state) => state.selectedCourses);
    const addCourseById = useCourseStore((state) => state.addCourseById);
    const removeCourse = useCourseStore((state) => state.removeCourse);
    const resolveConflicts = useCourseStore((state) => state.resolveConflicts);
    const setAllCourses = useCourseStore((state) => state.setAllCourses);

    const printRef = useRef(null);
    const [theme, setTheme] = useState("light");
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
        if (storedTheme) {
            setTheme(storedTheme === "dark" ? "dark" : "light");
            return;
        }
        const prefersDark = window.matchMedia?.(
            "(prefers-color-scheme: dark)",
        ).matches;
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
            console.log("[GolestanPlus] 📩 message received:", {
                origin: event.origin,
                type: event.data?.type,
                hasPayload: !!event.data?.payload,
                payloadLength: event.data?.payload?.length || 0,
            });
            // Allow messages from same origin OR from extension content scripts
            const trustedOrigin =
                !event.origin ||
                event.origin === "" ||
                event.origin === window.location.origin;
            if (!trustedOrigin) {
                console.log(
                    "[GolestanPlus] ❌ origin rejected:",
                    event.origin,
                    "expected:",
                    window.location.origin,
                );
                return;
            }
            if (event.data?.type !== "GOLESTAN_REPORT_212_HTML") return;
            console.log("[GolestanPlus] ✅ parsing payload...");
            const courses = parseReport212Browser(event.data.payload || "");
            console.log(
                "[GolestanPlus] 📚 parsed courses:",
                courses.length,
                courses.slice(0, 2),
            );
            if (courses.length > 0) {
                setAllCourses(courses);
                const nextSync = new Date().toLocaleTimeString("fa-IR");
                setLastSync(nextSync);
                localStorage.setItem("lastSync", nextSync);
                console.log(
                    "[GolestanPlus] ✅ allCourses updated!",
                    courses.length,
                    "courses",
                );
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
        setTheme((prev) => (prev === "dark" ? "light" : "dark"));
    };

    return (
        <DragDropContext onDragEnd={handleDragEnd}>
            <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
                <div className="mx-auto flex max-w-screen-2xl flex-col gap-6 px-6 py-6 lg:flex-row">
                    <main className="flex-1">
                        <div className="mb-6 flex flex-col gap-2">
                            <p className="text-sm font-medium text-indigo-600">
                                سامانه انتخاب واحد
                            </p>
                            <h1 className="text-2xl font-semibold text-slate-900 md:text-3xl dark:text-slate-100">
                                برنامه هفتگی هوشمند
                            </h1>
                            <p className="text-sm text-slate-500 dark:text-slate-300">
                                درس‌های انتخاب شده را مدیریت کنید و تداخل زمانی
                                را بلافاصله ببینید.
                            </p>
                        </div>

                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
                            <div className="text-xs text-slate-500 dark:text-slate-300">
                                تعداد واحد انتخابی: {totalUnits} واحد
                                {unknownUnitsCount > 0
                                    ? ` (+${unknownUnitsCount} نامشخص)`
                                    : ""}
                                {lastSync
                                    ? ` • آخرین همگام‌سازی: ${lastSync}`
                                    : ""}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleExportPdf}
                                    className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                                >
                                    خروجی PDF
                                </button>
                                <ThemeToggle
                                    isDark={theme === "dark"}
                                    onToggle={handleToggleTheme}
                                />
                            </div>
                        </div>

                        <div ref={printRef} className="space-y-4">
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
                            <Timetable
                                selectedCourses={selectedCourses}
                                onRemoveCourse={removeCourse}
                                onResolveConflict={resolveConflicts}
                            />
                        </div>
                    </main>

                    <aside className="w-full max-w-sm shrink-0 lg:w-90 print:hidden">
                        <Sidebar
                            courses={allCourses}
                            selectedCourses={selectedCourses}
                            onAddCourse={addCourseById}
                        />
                    </aside>
                </div>
            </div>
        </DragDropContext>
    );
}
