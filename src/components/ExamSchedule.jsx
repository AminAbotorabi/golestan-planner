import { Calendar } from "lucide-react";

export default function ExamSchedule({ selectedCourses }) {
    const coursesWithExam = selectedCourses.filter(
        (course) => course.examDate && course.examDate.trim() !== "",
    );

    if (coursesWithExam.length === 0 && selectedCourses.length === 0) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <Calendar className="mx-auto mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
                <p className="text-sm text-slate-500 dark:text-slate-400">
                    هنوز درسی انتخاب نشده. پس از انتخاب دروس، برنامه امتحانی
                    اینجا نمایش داده می‌شود.
                </p>
            </div>
        );
    }

    const sorted = [...coursesWithExam].sort((a, b) =>
        (a.examDate || "").localeCompare(b.examDate || ""),
    );

    return (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                    <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                            <th className="whitespace-nowrap px-4 py-3 font-semibold text-slate-700 dark:text-slate-200">
                                ردیف
                            </th>
                            <th className="whitespace-nowrap px-4 py-3 font-semibold text-slate-700 dark:text-slate-200">
                                نام درس
                            </th>
                            <th className="whitespace-nowrap px-4 py-3 font-semibold text-slate-700 dark:text-slate-200">
                                کد و گروه
                            </th>
                            <th className="whitespace-nowrap px-4 py-3 font-semibold text-slate-700 dark:text-slate-200">
                                استاد
                            </th>
                            <th className="whitespace-nowrap px-4 py-3 font-semibold text-slate-700 dark:text-slate-200">
                                تاریخ و ساعت امتحان
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {sorted.map((course, index) => (
                            <tr
                                key={course.id}
                                className="border-b border-slate-100 transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                            >
                                <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                                    {index + 1}
                                </td>
                                <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-100">
                                    {course.title}
                                </td>
                                <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                                    {course.id}
                                </td>
                                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                                    {course.teacher}
                                </td>
                                <td className="px-4 py-3">
                                    <span className="rounded-lg bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                                        {course.examDate}
                                    </span>
                                </td>
                            </tr>
                        ))}
                        {selectedCourses.length > 0 &&
                            coursesWithExam.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={5}
                                        className="px-4 py-8 text-center text-slate-400 dark:text-slate-500"
                                    >
                                        هیچ‌کدام از دروس انتخاب‌شده تاریخ
                                        امتحان ندارند.
                                    </td>
                                </tr>
                            )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
