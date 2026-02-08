import { Moon, Sun } from "lucide-react";

export default function ThemeToggle({ isDark, onToggle }) {
    return (
        <button
            type="button"
            onClick={onToggle}
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
            {isDark ? (
                <Sun className="h-4 w-4" />
            ) : (
                <Moon className="h-4 w-4" />
            )}
            {isDark ? "حالت روشن" : "حالت تاریک"}
        </button>
    );
}
