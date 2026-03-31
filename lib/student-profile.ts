import type { StudentProfileMeta } from "@/lib/student-data";

export type StudentProfileRecord = {
  id?: string;
  student_netid?: string;
  registration_number: string;
  avatar_url?: string;
  github_url: string;
  linkedin_url: string;
  instagram_handle: string;
  skills: string[];
  primary_domain: string;
  is_active: boolean;
  updated_at?: string;
};

export function getDefaultStudentProfileRecord(
  registrationNumber: string,
  studentNetId?: string,
): StudentProfileRecord {
  return {
    registration_number: registrationNumber,
    student_netid: studentNetId,
    avatar_url: "",
    github_url: "",
    linkedin_url: "",
    instagram_handle: "",
    skills: ["Python", "TensorFlow", "React", "Node.js"],
    primary_domain: "Artificial Intelligence",
    is_active: true,
  };
}

export function profileRecordToMeta(
  record: StudentProfileRecord | null | undefined,
): StudentProfileMeta | null {
  if (!record) {
    return null;
  }

  return {
    avatarUrl: record.avatar_url ?? "",
    connectedProfiles: {
      github: record.github_url ?? "",
      linkedin: record.linkedin_url ?? "",
      instagram: record.instagram_handle ?? "",
    },
    skills:
      Array.isArray(record.skills) && record.skills.length > 0
        ? record.skills
        : ["Python", "TensorFlow", "React", "Node.js"],
    primaryDomain: record.primary_domain ?? "Artificial Intelligence",
    isActive: record.is_active ?? true,
    updatedAt: record.updated_at,
  };
}

export function profileMetaToRecord(
  meta: StudentProfileMeta,
  registrationNumber: string,
  studentNetId?: string,
): StudentProfileRecord {
  return {
    registration_number: registrationNumber,
    student_netid: studentNetId,
    avatar_url: meta.avatarUrl,
    github_url: meta.connectedProfiles.github,
    linkedin_url: meta.connectedProfiles.linkedin,
    instagram_handle: meta.connectedProfiles.instagram,
    skills: meta.skills,
    primary_domain: meta.primaryDomain,
    is_active: meta.isActive,
  };
}
