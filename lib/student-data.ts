export type StudentDataBlob = Record<string, unknown>;

export type StudentProfileMeta = {
  avatarUrl: string;
  connectedProfiles: {
    github: string;
    linkedin: string;
    instagram: string;
  };
  skills: string[];
  primaryDomain: string;
  isActive: boolean;
  updatedAt?: string;
};

const DEFAULT_PROFILE_META: StudentProfileMeta = {
  avatarUrl: "",
  connectedProfiles: {
    github: "",
    linkedin: "",
    instagram: "",
  },
  skills: ["Python", "TensorFlow", "React", "Node.js"],
  primaryDomain: "Artificial Intelligence",
  isActive: true,
};

function dig(obj: Record<string, unknown> | null | undefined, path: string) {
  return path
    .split(".")
    .reduce<unknown>((acc, key) => {
      if (acc && typeof acc === "object") {
        return (acc as Record<string, unknown>)[key];
      }

      return undefined;
    }, obj);
}

export function getStudentName(data: StudentDataBlob | null | undefined) {
  return (
    dig(data, "timetable.student_info.name") ??
    dig(data, "attendance.student_info.name") ??
    "Student"
  );
}

export function getStudentDepartment(data: StudentDataBlob | null | undefined) {
  return (
    dig(data, "timetable.student_info.department") ??
    dig(data, "attendance.student_info.department") ??
    "Department unavailable"
  );
}

export function getStudentProgram(data: StudentDataBlob | null | undefined) {
  return (
    dig(data, "timetable.student_info.program") ??
    dig(data, "attendance.student_info.program") ??
    "Program unavailable"
  );
}

export function getStudentSemester(data: StudentDataBlob | null | undefined) {
  const semester =
    dig(data, "timetable.student_info.semester") ??
    dig(data, "attendance.student_info.semester");

  return semester ? String(semester) : "";
}

export function getStudentRegistrationNumber(
  data: StudentDataBlob | null | undefined,
) {
  return (
    dig(data, "timetable.student_info.registration_number") ??
    dig(data, "attendance.student_info.registration_number") ??
    ""
  );
}

export function getStudentSpecialization(
  data: StudentDataBlob | null | undefined,
) {
  return dig(data, "attendance.student_info.specialization") ?? "";
}

export function getStudentYearLabel(data: StudentDataBlob | null | undefined) {
  const semester = Number(getStudentSemester(data));
  if (!Number.isFinite(semester) || semester <= 0) {
    return "";
  }

  return `Year ${Math.ceil(semester / 2)}`;
}

export function getStoredStudentData(): StudentDataBlob | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem("studentData");

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setStoredStudentData(data: StudentDataBlob) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem("studentData", JSON.stringify(data));
}

export function getStudentProfileMeta(
  data: StudentDataBlob | null | undefined,
): StudentProfileMeta {
  const stored = dig(data, "profile");

  return {
    avatarUrl:
      typeof stored?.avatarUrl === "string" ? stored.avatarUrl : DEFAULT_PROFILE_META.avatarUrl,
    connectedProfiles: {
      github: stored?.connectedProfiles?.github ?? DEFAULT_PROFILE_META.connectedProfiles.github,
      linkedin:
        stored?.connectedProfiles?.linkedin ?? DEFAULT_PROFILE_META.connectedProfiles.linkedin,
      instagram:
        stored?.connectedProfiles?.instagram ??
        DEFAULT_PROFILE_META.connectedProfiles.instagram,
    },
    skills:
      Array.isArray(stored?.skills) && stored.skills.length > 0
        ? stored.skills
        : DEFAULT_PROFILE_META.skills,
    primaryDomain: stored?.primaryDomain ?? DEFAULT_PROFILE_META.primaryDomain,
    isActive: stored?.isActive ?? DEFAULT_PROFILE_META.isActive,
    updatedAt: stored?.updatedAt,
  };
}

export function withUpdatedProfileMeta(
  data: StudentDataBlob,
  profile: StudentProfileMeta,
) {
  return {
    ...data,
    profile: {
      ...profile,
      updatedAt: new Date().toISOString(),
    },
  };
}
