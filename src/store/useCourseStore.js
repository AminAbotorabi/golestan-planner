import { create } from "zustand";
import { initialCourses } from "../data/courses";
import { getConflictsByCourse } from "../utils/conflicts";

export const useCourseStore = create((set, get) => ({
    allCourses: initialCourses,
    selectedCourses: [],
    setAllCourses: (courses) => set({ allCourses: courses || [] }),
    setSelectedCourses: (courses) => set({ selectedCourses: courses || [] }),
    addCourseById: (courseId) => {
        const { allCourses, selectedCourses } = get();
        if (selectedCourses.some((course) => course.id === courseId)) return;
        const course = allCourses.find((item) => item.id === courseId);
        if (!course) return;
        set({ selectedCourses: [...selectedCourses, course] });
    },
    addCourse: (course) => {
        const { selectedCourses } = get();
        if (selectedCourses.some((item) => item.id === course.id)) return;
        set({ selectedCourses: [...selectedCourses, course] });
    },
    removeCourse: (courseId) => {
        const { selectedCourses } = get();
        set({
            selectedCourses: selectedCourses.filter(
                (course) => course.id !== courseId,
            ),
        });
    },
    resolveConflicts: (courseId) => {
        const { selectedCourses } = get();
        const conflictMap = getConflictsByCourse(selectedCourses);
        const conflicts = conflictMap.get(courseId);
        if (!conflicts || conflicts.size === 0) return;
        set({
            selectedCourses: selectedCourses.filter(
                (course) => course.id === courseId || !conflicts.has(course.id),
            ),
        });
    },
}));
