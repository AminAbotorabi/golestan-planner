import { useEffect } from "react";
import { useCourseStore } from "../store/useCourseStore";

const STORAGE_KEY = "golestan:selectedCourses";

export default function useSelectedCoursesPersistence() {
    const selectedCourses = useCourseStore((state) => state.selectedCourses);
    const setSelectedCourses = useCourseStore(
        (state) => state.setSelectedCourses,
    );

    useEffect(() => {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                setSelectedCourses(parsed);
            }
        } catch (error) {
            console.warn("Failed to read stored courses", error);
        }
    }, [setSelectedCourses]);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedCourses));
        } catch (error) {
            console.warn("Failed to save courses to localStorage:", error);
        }
    }, [selectedCourses]);
}
