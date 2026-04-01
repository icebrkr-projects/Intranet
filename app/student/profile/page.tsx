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
  "Tech and Dev Team",
  "Design Team",
  "AI and Data Team",
  "Marketing and Outreach Team",
  "Core Team",
  "Hardware Team",
  "ICEBRKR HRs",
];

const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024;
const MAX_AVATAR_SIZE_LABEL = "2MB";

import type { StudentRow } from "@/lib/availability";

type StudentProfileRow = StudentRow;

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
  const [isEditing, setIsEditing] = useState(false);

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

      if (!supabase) {
        if (!cancelled) {
          setLoading(false);
          setStatusMessage("Database connection not available.");
        }
        return;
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
          setIsEditing(!mapped.updatedAt);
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
          setIsEditing(true);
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

    if (!supabase) {
      setStatusMessage("Database connection not available. Please try again later.");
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
      setIsEditing(false);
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

  if (loading || !profile) {
    return (
      <section className="app-panel p-6 sm:p-8">
        <p className="eyebrow">Edit profile</p>
        <h1 className="section-title mt-4">Loading profile...</h1>
      </section>
    );
  }

  const avatarInitial = headerMeta.name.trim().charAt(0).toUpperCase() || "S";
  const hasSavedProfile = Boolean(profile.updatedAt);

  function renderConnectedProfileValue(
    value: string,
    prefix?: string,
    emptyLabel = "Not added",
  ) {
    if (!value.trim()) {
      return <p className="text-sm text-app-muted">{emptyLabel}</p>;
    }

    return (
      <p className="text-sm font-medium text-brand-700">
        {prefix}
        {value}
      </p>
    );
  }

  return (
    <>
      <section className="px-1 py-1 sm:px-2">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex flex-col gap-5 md:flex-row md:items-center">
            <div className="relative h-28 w-28 overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,#111f26_0%,#304956_100%)] shadow-[0_18px_35px_rgba(43,43,43,0.2)]">
              {profile.avatarUrl ? (
                <Image
                  src={profile.avatarUrl}
                  alt={`${headerMeta.name} profile`}
                  fill
                  sizes="112px"
                  className="object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-[linear-gradient(145deg,#8B4200_0%,#2f6170_100%)] text-[2.4rem] font-semibold tracking-[-0.06em] text-white">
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

              {isEditing ? (
                <button
                  type="button"
                  className="absolute bottom-4 right-3 flex h-7 w-7 items-center justify-center rounded-full bg-brand-500 text-xs text-white shadow-[0_8px_16px_rgba(125,125,125,0.24)] disabled:opacity-60"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  aria-label="Upload profile image"
                >
                  {uploadingAvatar ? "…" : "✎"}
                </button>
              ) : null}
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

          {isEditing ? (
            <button
              className="btn-primary self-start disabled:opacity-60"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          ) : (
            <button
              className="btn-secondary self-start"
              onClick={() => {
                setIsEditing(true);
                setStatusMessage("");
              }}
            >
              Edit Details
            </button>
          )}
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
                  <span className="mr-2 text-sm text-[#aaaaaa]">github.com/</span>
                  {isEditing ? (
                    <input
                      className="w-full bg-transparent text-sm text-app-text outline-none"
                      value={profile.connectedProfiles.github}
                      onChange={(event) =>
                        updateConnectedProfile("github", event.target.value)
                      }
                    />
                  ) : (
                    <div className="w-full">
                      {renderConnectedProfileValue(profile.connectedProfiles.github)}
                    </div>
                  )}
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-brand-700">
                  LinkedIn URL
                </span>
                <div className="flex items-center rounded-[18px] border border-app-border bg-app-surface-strong px-4 py-3">
                  <span className="mr-2 text-sm text-[#aaaaaa]">
                    linkedin.com/in/
                  </span>
                  {isEditing ? (
                    <input
                      className="w-full bg-transparent text-sm text-app-text outline-none"
                      value={profile.connectedProfiles.linkedin}
                      onChange={(event) =>
                        updateConnectedProfile("linkedin", event.target.value)
                      }
                    />
                  ) : (
                    <div className="w-full">
                      {renderConnectedProfileValue(profile.connectedProfiles.linkedin)}
                    </div>
                  )}
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-brand-700">
                  Instagram Handle
                </span>
                <div className="flex items-center rounded-[18px] border border-app-border bg-app-surface-strong px-4 py-3">
                  <span className="mr-2 text-sm text-[#aaaaaa]">@</span>
                  {isEditing ? (
                    <input
                      className="w-full bg-transparent text-sm text-app-text outline-none"
                      value={profile.connectedProfiles.instagram}
                      onChange={(event) =>
                        updateConnectedProfile("instagram", event.target.value)
                      }
                    />
                  ) : (
                    <div className="w-full">
                      {renderConnectedProfileValue(profile.connectedProfiles.instagram)}
                    </div>
                  )}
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
                  Select the Icebreaker community or team that best matches your role.
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {DOMAIN_OPTIONS.map((domain) =>
                isEditing ? (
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
                ) : (
                  <div
                    key={domain}
                    className={`domain-pill ${
                      profile.primaryDomain === domain ? "is-active" : ""
                    } ${profile.primaryDomain !== domain ? "opacity-50" : ""}`}
                  >
                    {domain}
                  </div>
                ),
              )}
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
                  Skills
                </h2>
                <p className="section-copy text-sm">
                  Add tags to showcase your expertise. These help other students
                  find you for collaborations.
                </p>
              </div>
            </div>

            {profile.skills.length > 0 ? (
              <div className="mt-6 flex flex-wrap gap-2.5">
                {profile.skills.map((skill) =>
                  isEditing ? (
                    <button
                      key={skill}
                      className="skill-tag"
                      onClick={() => removeSkill(skill)}
                    >
                      {skill}
                      <span className="text-[0.7rem] text-[#8c8c8c]">×</span>
                    </button>
                  ) : (
                    <div key={skill} className="skill-tag">
                      {skill}
                    </div>
                  ),
                )}
              </div>
            ) : (
              <p className="mt-6 text-sm text-app-muted">
                {hasSavedProfile ? "No skills added yet." : "Add your skills to complete the profile."}
              </p>
            )}

            {isEditing ? (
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
            ) : null}
          </article>
        </div>
      </section>
    </>
  );
}
