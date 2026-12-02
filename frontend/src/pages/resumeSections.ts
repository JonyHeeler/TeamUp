import type { OwnProfile } from "../api/client";

export const resumeSite = {
  domain: "teamup.jonywang.xyz",
  url: "https://teamup.jonywang.xyz",
};

export const resumeSections = [
  "college",
  "major",
  "grade",
  "qq",
  "competitionIntent",
  "contribution",
  "skills",
  "experience",
  "projects",
  "evidence",
  "credit",
] as const;
export type ResumeSection = (typeof resumeSections)[number];

/** 按所选字段拼接预览与导出共用的简历抬头。 */
export function resumeMetadata(
  profile: OwnProfile,
  visible: Record<ResumeSection, boolean>,
) {
  const university = "西南财经大学";
  const college = visible.college ? (profile.college?.trim() ?? "") : "";

  return [
    college.startsWith(university) ? college : university + college,
    visible.major && profile.major,
    visible.grade && profile.grade,
    visible.qq && profile.qq && `QQ ${profile.qq}`,
  ]
    .filter(Boolean)
    .join(" · ");
}
