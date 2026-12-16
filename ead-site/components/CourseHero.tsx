import { CourseArt } from "@/components/CourseArt";
import type { ArtName } from "@/lib/hotsite";

export type BrandedCourse = {
  id: number;
  title: string;
  imageId: number | null;
  color: string | null;
  hotsite: { summary: string | null; art: ArtName | null; imageName: string | null; imageFlip: boolean; logoName: string | null } | null;
};

export const courseLogo = (course: BrandedCourse) =>
  course.hotsite?.logoName ? `/hotsite-img/${course.id}/logo?v=${course.hotsite.logoName}` : null;

/** Imagem da hero enviada no painel; sem ela, a ilustração; sem ilustração, a foto do curso. */
export function CourseHero({ course }: { course: BrandedCourse }) {
  const { hotsite } = course;
  if (hotsite?.imageName) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={`is-cutout${hotsite.imageFlip ? " is-flipped" : ""}`} src={`/hotsite-img/${course.id}/image?v=${hotsite.imageName}`} alt="" />;
  }
  if (hotsite?.art) return <CourseArt name={hotsite.art} />;
  // eslint-disable-next-line @next/next/no-img-element
  return course.imageId ? <img src={`/img/${course.imageId}`} alt="" /> : null;
}
