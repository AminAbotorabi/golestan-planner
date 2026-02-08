import { Trash2, AlertTriangle } from "lucide-react";

const formatTime = (value) => {
    const hours = Math.floor(value);
    const minutes = Math.round((value - hours) * 60);
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
};

export default function CourseCard({
    code,
    title,
    teacher,
    start,
    end,
    top,
    height,
    isConflict,
    hasConflicts,
    conflictNames,
    onDelete,
    onResolveConflict,
}) {
    const isLongTitle = title?.length > 22;
    const isVeryLongTitle = title?.length > 30;
    return (
        <div
            role="button"
            tabIndex={0}
            onClick={() => {
                if (hasConflicts) onResolveConflict?.();
            }}
            onKeyDown={(event) => {
                if (event.key === "Enter" && hasConflicts) {
                    onResolveConflict?.();
                }
            }}
            className={`absolute inset-x-2 overflow-hidden rounded-xl border px-3 py-2 text-xs shadow-sm transition ${
                isConflict
                    ? "border-red-900 bg-red-700 text-white ring-2 ring-black/50"
                    : "border-indigo-400/40 bg-indigo-500/90 text-white"
            } ${hasConflicts ? "cursor-pointer" : "cursor-default"}`}
            style={{ top, height }}
        >
            <div className="flex items-start justify-between gap-2">
                <div
                    className={`font-semibold leading-4 wrap-break-word ${
                        isVeryLongTitle
                            ? "text-[10px]"
                            : isLongTitle
                              ? "text-[11px]"
                              : "text-xs"
                    }`}
                >
                    {title}
                </div>
                <button
                    type="button"
                    onClick={(event) => {
                        event.stopPropagation();
                        onDelete?.();
                    }}
                    className="rounded-full bg-white/10 p-1 text-white/90 transition hover:bg-white/20"
                    aria-label="حذف درس"
                >
                    <Trash2 className="h-3.5 w-3.5" />
                </button>
            </div>
            {code && (
                <div className="mt-0.5 text-[10px] opacity-80">{code}</div>
            )}
            <div className="text-[11px] opacity-90">{teacher}</div>
            <div className="mt-1 text-[10px] opacity-80">
                {formatTime(start)} تا {formatTime(end)}
            </div>
            {hasConflicts && (
                <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-white/90">
                    <AlertTriangle className="h-3 w-3" />
                    <span>تداخل با:</span>
                    {conflictNames?.length ? (
                        <span className="line-clamp-1">
                            {conflictNames.join("، ")}
                        </span>
                    ) : (
                        <span>درس دیگر</span>
                    )}
                    <span>(کلیک برای رفع)</span>
                </div>
            )}
        </div>
    );
}
