"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";

import {
  getDefaultStudentProfileRecord,
  profileMetaToRecord,
  profileRecordToMeta,
  type StudentProfileRecord,
} from "@/lib/student-profile";
import { supabase } from "@/lib/supabase";
import {
  getStoredStudentData,
  getStudentDepartment,
  getStudentName,
  getStudentProfileMeta,
  getStudentProgram,
  getStudentRegistrationNumber,
  getStudentSpecialization,
  getStudentYearLabel,
  type StudentProfileMeta,
} from "@/lib/student-data";

const DOMAIN_OPTIONS = [
  "Artificial Intelligence",
  "Web Development",
  "Data Science",
  "Cybersecurity",
];

const SUGGESTED_SKILLS = [
  "Cloud Computing",
  "Docker",
  "GraphQL",
  "Figma",
  "Agile Methodology",
];

const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024;
const MAX_AVATAR_SIZE_LABEL = "2MB";

type StudentRow = {
  id: string;
  netid?: string;
  data: Record<string, unknown>;
};

export default function StudentProfilePage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [studentData, setStudentData] = useState<Record<string, unknown> | null>(
    null,
  );
  const [studentNetId, setStudentNetId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [skillDraft, setSkillDraft] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [profile, setProfile] = useState<StudentProfileMeta | null>(null);
  const [registrationNumber, setRegistrationNumber] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      const stored = getStoredStudentData();

      if (!stored) {
        if (!cancelled) {
          setLoading(false);
          setStatusMessage("No student session found. Please log in again.");
        }
        return;
      }

      const registrationNumber = getStudentRegistrationNumber(stored);
      if (!cancelled) {
        setRegistrationNumber(registrationNumber);
      }

      if (!cancelled) {
        setStudentData(stored);
        setProfile(getStudentProfileMeta(stored));
      }

      const { data, error } = await supabase
        .from("students")
        .select("id, netid, data");

      if (cancelled) {
        return;
      }

      if (error) {
        setLoading(false);
        setStatusMessage("Unable to load your student record from Supabase.");
        return;
      }

      const matchingRow = (data as StudentRow[]).find(
        (row) =>
          getStudentRegistrationNumber(row.data) === registrationNumber,
      );

      if (matchingRow) {
        setStudentNetId(matchingRow.netid ?? "");
        setStudentData(matchingRow.data);
      }

      const { data: profileRows, error: profileError } = await supabase
        .from("student_profiles")
        .select("*")
        .eq("registration_number", registrationNumber)
        .maybeSingle();

      if (cancelled) {
        return;
      }

      if (profileError) {
        setStatusMessage(
          "Profile table not found yet. Run docs/student_profiles_table.sql in Supabase first.",
        );
      } else {
        const mapped = profileRecordToMeta(
          profileRows as StudentProfileRecord | null,
        );

        if (mapped) {
          setProfile(mapped);
        } else {
          setProfile((current) =>
            current ??
            profileRecordToMeta(
              getDefaultStudentProfileRecord(
                registrationNumber,
                matchingRow?.netid,
              ),
            ),
          );
        }
      }

      setLoading(false);
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  const headerMeta = useMemo(() => {
    if (!studentData) {
      return {
        name: "Student Profile",
        subtitle: "Profile data unavailable",
      };
    }

    const program = getStudentProgram(studentData);
    const department = getStudentDepartment(studentData);
    const yearLabel = getStudentYearLabel(studentData);
    const specialization = getStudentSpecialization(studentData);

    const detailParts = [program];
    if (specialization) {
      detailParts.push(specialization);
    } else {
      detailParts.push(department);
    }
    if (yearLabel) {
      detailParts.push(yearLabel);
    }

    return {
      name: getStudentName(studentData),
      subtitle: detailParts.filter(Boolean).join(" · "),
    };
  }, [studentData]);

  function updateConnectedProfile(
    key: keyof StudentProfileMeta["connectedProfiles"],
    value: string,
  ) {
    setProfile((current) =>
      current
        ? {
            ...current,
            connectedProfiles: {
              ...current.connectedProfiles,
              [key]: value,
            },
          }
        : current,
    );
  }

  function addSkill(rawValue: string) {
    const nextSkill = rawValue.trim();
    if (!nextSkill) {
      return;
    }

    setProfile((current) => {
      if (!current) {
        return current;
      }

      if (
        current.skills.some(
          (skill) => skill.toLowerCase() === nextSkill.toLowerCase(),
        )
      ) {
        return current;
      }

      return {
        ...current,
        skills: [...current.skills, nextSkill],
      };
    });

    setSkillDraft("");
  }

  function removeSkill(target: string) {
    setProfile((current) =>
      current
        ? {
            ...current,
            skills: current.skills.filter((skill) => skill !== target),
          }
        : current,
    );
  }

  async function persistProfile(nextProfile: StudentProfileMeta) {
    if (!studentData || !registrationNumber) {
      return;
    }

    const nextRecord = profileMetaToRecord(
      nextProfile,
      registrationNumber,
      studentNetId || undefined,
    );

    const { error } = await supabase.from("student_profiles").upsert(
      nextRecord,
      {
        onConflict: "registration_number",
      },
    );

    if (error) {
      throw error;
    }

    setProfile(nextProfile);
  }

  async function handleSave() {
    if (!profile) {
      return;
    }

    setSaving(true);
    setStatusMessage("");

    try {
      await persistProfile(profile);
      setStatusMessage("Profile changes saved.");
    } catch {
      setStatusMessage("Unable to save profile changes right now.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAvatarSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !profile || !registrationNumber) {
      return;
    }

    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      setStatusMessage(`Profile image must be ${MAX_AVATAR_SIZE_LABEL} or smaller.`);
      event.target.value = "";
      return;
    }

    setUploadingAvatar(true);
    setStatusMessage("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("registrationNumber", registrationNumber);

      const response = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as
        | { publicUrl?: string; error?: string }
        | undefined;

      if (!response.ok || !payload?.publicUrl) {
        throw new Error(payload?.error || "Avatar upload failed.");
      }

      const nextProfile = {
        ...profile,
        avatarUrl: payload.publicUrl,
      };

      await persistProfile(nextProfile);
      setStatusMessage("Profile image updated.");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to upload profile image right now.";
      setStatusMessage(message);
    } finally {
      setUploadingAvatar(false);
      if (event.target) {
        event.target.value = "";
      }
    }
  }

  async function handleDeactivate() {
    if (!profile) {
      return;
    }

    setSaving(true);
    setStatusMessage("");

    try {
      const nextProfile = {
        ...profile,
        isActive: false,
      };
      await persistProfile(nextProfile);
      setStatusMessage("Profile deactivated.");
    } catch {
      setStatusMessage("Unable to update profile status right now.");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !profile) {
    return (
      <section className="app-panel p-6 sm:p-8">
        <p className="eyebrow">Edit profile</p>
        <h1 className="section-title mt-4">Loading profile...</h1>
      </section>
    );
  }

  const avatarInitial = headerMeta.name.trim().charAt(0).toUpperCase() || "S";

  return (
    <>
      <section className="px-1 py-1 sm:px-2">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex flex-col gap-5 md:flex-row md:items-center">
            <div className="relative h-28 w-28 overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,#111f26_0%,#304956_100%)] shadow-[0_18px_35px_rgba(23,49,63,0.2)]">
              {profile.avatarUrl ? (
                <Image
                  src={profile.avatarUrl}
                  alt={`${headerMeta.name} profile`}
                  fill
                  sizes="112px"
                  className="object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-[linear-gradient(145deg,#173f4e_0%,#2f6170_100%)] text-[2.4rem] font-semibold tracking-[-0.06em] text-white">
                  {avatarInitial}
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleAvatarSelected}
              />

              <button
                type="button"
                className="absolute bottom-4 right-3 flex h-7 w-7 items-center justify-center rounded-full bg-brand-500 text-xs text-white shadow-[0_8px_16px_rgba(40,91,108,0.24)] disabled:opacity-60"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                aria-label="Upload profile image"
              >
                {uploadingAvatar ? "…" : "✎"}
              </button>
            </div>

            <div>
              <h1 className="text-4xl font-semibold tracking-tight text-brand-700">
                {headerMeta.name}
              </h1>
              <p className="section-copy mt-2">{headerMeta.subtitle}</p>
              <p className="mt-3 text-sm text-app-muted">
                Registration No: {registrationNumber}
              </p>
            </div>
          </div>

          <button
            className="btn-primary self-start disabled:opacity-60"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>

        {statusMessage ? (
          <p className="mt-5 text-sm font-medium text-brand-700">
            {statusMessage}
          </p>
        ) : null}
      </section>

      <section className="mt-5 grid gap-6 xl:grid-cols-[1.1fr_0.82fr]">
        <div className="space-y-6">
          <article className="app-card p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                ↗
              </span>
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-brand-700">
                  Connected Profiles
                </h2>
                <p className="section-copy text-sm">
                  Link the public profiles collaborators should see first.
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-5">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-brand-700">
                  GitHub Profile
                </span>
                <div className="flex items-center rounded-[18px] border border-app-border bg-app-surface-strong px-4 py-3">
                  <span className="mr-2 text-sm text-[#9aafb9]">github.com/</span>
                  <input
                    className="w-full bg-transparent text-sm text-app-text outline-none"
                    value={profile.connectedProfiles.github}
                    onChange={(event) =>
                      updateConnectedProfile("github", event.target.value)
                    }
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-brand-700">
                  LinkedIn URL
                </span>
                <div className="flex items-center rounded-[18px] border border-app-border bg-app-surface-strong px-4 py-3">
                  <span className="mr-2 text-sm text-[#9aafb9]">
                    linkedin.com/in/
                  </span>
                  <input
                    className="w-full bg-transparent text-sm text-app-text outline-none"
                    value={profile.connectedProfiles.linkedin}
                    onChange={(event) =>
                      updateConnectedProfile("linkedin", event.target.value)
                    }
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-brand-700">
                  Instagram Handle
                </span>
                <div className="flex items-center rounded-[18px] border border-app-border bg-app-surface-strong px-4 py-3">
                  <span className="mr-2 text-sm text-[#9aafb9]">@</span>
                  <input
                    className="w-full bg-transparent text-sm text-app-text outline-none"
                    value={profile.connectedProfiles.instagram}
                    onChange={(event) =>
                      updateConnectedProfile("instagram", event.target.value)
                    }
                  />
                </div>
              </label>
            </div>
          </article>

          <article className="app-card p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                ⌘
              </span>
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-brand-700">
                  Primary Domain
                </h2>
                <p className="section-copy text-sm">
                  Which area of study or industry best describes your focus?
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {DOMAIN_OPTIONS.map((domain) => (
                <button
                  key={domain}
                  className={`domain-pill ${
                    profile.primaryDomain === domain ? "is-active" : ""
                  }`}
                  onClick={() =>
                    setProfile((current) =>
                      current
                        ? {
                            ...current,
                            primaryDomain: domain,
                          }
                        : current,
                    )
                  }
                >
                  {domain}
                </button>
              ))}
            </div>
          </article>

          <p className="px-2 text-sm text-app-muted">
            Last updated{" "}
            {profile.updatedAt
              ? new Date(profile.updatedAt).toLocaleString()
              : "not yet saved"}
          </p>
        </div>

        <div className="space-y-6">
          <article className="app-card p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                ✦
              </span>
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-brand-700">
                  Technical Skills
                </h2>
                <p className="section-copy text-sm">
                  Add tags to showcase your expertise. These help other students
                  find you for collaborations.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              {profile.skills.map((skill) => (
                <button
                  key={skill}
                  className="skill-tag"
                  onClick={() => removeSkill(skill)}
                >
                  {skill}
                  <span className="text-[0.7rem] text-[#7b919c]">×</span>
                </button>
              ))}
            </div>

            <div className="mt-5">
              <input
                className="input-field"
                placeholder="Type a skill and press enter..."
                value={skillDraft}
                onChange={(event) => setSkillDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addSkill(skillDraft);
                  }
                }}
              />
            </div>

            <div className="mt-8 border-t border-app-border pt-6">
              <p className="muted-label">Suggested</p>
              <div className="mt-3 flex flex-wrap gap-2">
              {SUGGESTED_SKILLS.map((skill) => (
                <button
                  key={skill}
                  className="chip"
                  onClick={() => addSkill(skill)}
                >
                  {skill}
                </button>
              ))}
              </div>
            </div>
          </article>

          <div className="flex justify-end px-1">
            <button
              className="text-sm font-semibold text-[#d35e56]"
              onClick={handleDeactivate}
              disabled={saving || !profile.isActive}
            >
              {profile.isActive ? "Deactivate Profile" : "Profile Deactivated"}
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
