import { Trash2, AlertTriangle } from "lucide-react";

export default function CourseCard({
    code,
    title,
    teacher,
    leftPct,
    widthPct,
    topPx,
    heightPx,
    isConflict,
    hasConflicts,
    conflictNames,
    onDelete,
    onResolveConflict,
}) {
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
            className={`group absolute overflow-hidden rounded-lg border text-[11px] leading-tight shadow-sm transition ${
                isConflict
                    ? "border-amber-400 bg-amber-500 text-white"
                    : "border-indigo-400/30 bg-indigo-500 text-white"
            } ${hasConflicts ? "cursor-pointer" : "cursor-default"}`}
            style={{
                right: `${leftPct}%`,
                width: `${widthPct}%`,
                top: topPx + 2,
                height: heightPx - 4,
            }}
        >
            <div className="flex h-full flex-col items-center justify-center gap-0.5 px-1 text-center">
                <span className="line-clamp-1 font-bold">{title}</span>
                <span className="line-clamp-1 text-[10px] opacity-80">
                    {code}
                </span>
                <span className="line-clamp-1 text-[10px] opacity-90">
                    {teacher}
                </span>

                {hasConflicts && (
                    <div className="flex items-center gap-0.5 text-[9px] opacity-90">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        <span>تداخل</span>
                    </div>
                )}
            </div>

            {/* Delete button – shows on hover */}
            <button
                type="button"
                onClick={(event) => {
                    event.stopPropagation();
                    onDelete?.();
                }}
                className="absolute top-0.5 left-0.5 rounded-full bg-black/20 p-0.5 text-white/80 opacity-0 transition hover:bg-black/40 group-hover:opacity-100"
                aria-label="حذف درس"
            >
                <Trash2 className="h-3 w-3" />
            </button>
        </div>
    );
}
