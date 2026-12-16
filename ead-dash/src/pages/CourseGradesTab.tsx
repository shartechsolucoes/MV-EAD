import { CourseGrades } from "./CourseGrades";

// Notas do curso: o acompanhamento por aluno.
export function CourseGradesTab({ courseId }: { courseId: number }) {
  return <CourseGrades courseId={courseId} />;
}
