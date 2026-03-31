"use client";

import { useEffect, useMemo, useState } from "react";
import { normalizeAvailabilityRecord } from "@/lib/availability";
import { supabase } from "@/lib/supabase";
import { getStoredStudentData } from "@/lib/student-data";

const GUIDELINES = [
  'Profiles marked as Unavailable will not appear in the "Search for Tutors" directory.',
  "Your status will automatically revert to Available once the end date is reached.",
  "Pending session requests will be paused while you are inactive.",
];

type AvailabilityInputPayload = {
  status: string;
  startDate: string;
  endDate: string;
  reason: string;
  customReason: string;
};

type AvailabilityWriteShape = "json" | "camel" | "snake" | "minimal";

type AvailabilityEntry = Record<string, unknown> & {
  id?: string | number;
  netid?: string;
  status?: string;
  reason?: string;
  startDate?: string;
  endDate?: string;
  start_date?: string;
  end_date?: string;
  customReason?: string;
  custom_reason?: string;
  created_at?: string;
};

function isMissingColumnError(error: { code?: string | null } | null) {
  return error?.code === "PGRST204" || error?.code === "42703";
}

function createColumnPayload(
  columns: {
    status?: string;
    reason?: string;
    startDate?: string;
    endDate?: string;
    customReason?: string;
  },
  payload: AvailabilityInputPayload,
) {
  const shaped: Record<string, string> = {};

  if (columns.status) {
    shaped[columns.status] = payload.status;
  }
  if (columns.reason) {
    shaped[columns.reason] = payload.reason;
  }
  if (columns.startDate && payload.startDate) {
    shaped[columns.startDate] = payload.startDate;
  }
  if (columns.endDate && payload.endDate) {
    shaped[columns.endDate] = payload.endDate;
  }
  if (columns.customReason && payload.customReason.trim()) {
    shaped[columns.customReason] = payload.customReason.trim();
  }

  return shaped;
}

function getAvailabilityWriteCandidates(
  payload: AvailabilityInputPayload,
  existing: Record<string, unknown> | null,
  usesJsonData: boolean | null,
) {
  const candidates: Array<Record<string, unknown>> = [];
  const seen = new Set<string>();

  const pushCandidate = (candidate: Record<string, unknown>) => {
    const key = JSON.stringify(candidate);
    if (!seen.has(key)) {
      seen.add(key);
      candidates.push(candidate);
    }
  };

  const existingKeys = new Set(Object.keys(existing ?? {}));
  const hasJsonDataColumn = existing ? existingKeys.has("data") : usesJsonData === true;

  if (hasJsonDataColumn) {
    pushCandidate({ data: payload });
  }

  pushCandidate(
    createColumnPayload(
      {
        status: "status",
        reason: existingKeys.has("reason") || !existing ? "reason" : undefined,
        startDate: existingKeys.has("startDate") || !existing ? "startDate" : undefined,
        endDate: existingKeys.has("endDate") || !existing ? "endDate" : undefined,
        customReason:
          existingKeys.has("customReason") || !existing ? "customReason" : undefined,
      },
      payload,
    ),
  );

  pushCandidate(
    createColumnPayload(
      {
        status: "status",
        reason: existingKeys.has("reason") || !existing ? "reason" : undefined,
        startDate: existingKeys.has("start_date") || !existing ? "start_date" : undefined,
        endDate: existingKeys.has("end_date") || !existing ? "end_date" : undefined,
        customReason:
          existingKeys.has("custom_reason") || !existing ? "custom_reason" : undefined,
      },
      payload,
    ),
  );

  pushCandidate(
    createColumnPayload(
      {
        status: "status",
        reason: "reason",
      },
      payload,
    ),
  );

  return candidates.filter((candidate) => Object.keys(candidate).length > 0);
}

function inferAvailabilityWriteShape(
  record: Record<string, unknown> | null | undefined,
  usesJsonData: boolean | null,
): AvailabilityWriteShape | null {
  if (record && Object.prototype.hasOwnProperty.call(record, "data")) {
    return "json";
  }

  const keys = new Set(Object.keys(record ?? {}));
  if (keys.has("startDate") || keys.has("endDate") || keys.has("customReason")) {
    return "camel";
  }
  if (keys.has("start_date") || keys.has("end_date") || keys.has("custom_reason")) {
    return "snake";
  }
  if (keys.has("status") || keys.has("reason")) {
    return "minimal";
  }
  if (usesJsonData === true) {
    return "json";
  }

  return null;
}

function buildPayloadForShape(
  shape: AvailabilityWriteShape,
  payload: AvailabilityInputPayload,
) {
  if (shape === "json") {
    return { data: payload };
  }

  if (shape === "camel") {
    return createColumnPayload(
      {
        status: "status",
        reason: "reason",
        startDate: "startDate",
        endDate: "endDate",
        customReason: "customReason",
      },
      payload,
    );
  }

  if (shape === "snake") {
    return createColumnPayload(
      {
        status: "status",
        reason: "reason",
        startDate: "start_date",
        endDate: "end_date",
        customReason: "custom_reason",
      },
      payload,
    );
  }

  return createColumnPayload(
    {
      status: "status",
      reason: "reason",
    },
    payload,
  );
}

export default function AvailabilityPage() {
  const [status, setStatus] = useState("available");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("Exams");
  const [customReason, setCustomReason] = useState("");
  const [loadingSavedState, setLoadingSavedState] = useState(true);
  const [saveMessage, setSaveMessage] = useState("");
  const [availabilityUsesJsonData, setAvailabilityUsesJsonData] =
    useState<boolean | null>(null);
  const [availabilityWriteShape, setAvailabilityWriteShape] =
    useState<AvailabilityWriteShape | null>(null);
  const [studentNetId, setStudentNetId] = useState("");
  const [entries, setEntries] = useState<AvailabilityEntry[]>([]);
  const registrationNumber = useMemo(() => {
    const parsed = getStoredStudentData();
    return parsed?.timetable?.student_info?.registration_number
      ? String(parsed.timetable.student_info.registration_number)
      : null;
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadSavedAvailability() {
      if (!registrationNumber) {
        setLoadingSavedState(false);
        return;
      }

      if (!supabase) {
        setLoadingSavedState(false);
        return;
      }

      const { data: studentRows, error: studentError } = await supabase
        .from("students")
        .select("netid, data");

      if (!cancelled && !studentError) {
        const matchingRow = ((studentRows ?? []) as Array<Record<string, unknown>>).find(
          (row) =>
            String(
              (row.data as Record<string, unknown> | undefined)?.timetable?.student_info
                ?.registration_number ??
                (row.data as Record<string, unknown> | undefined)?.attendance?.student_info
                  ?.registration_number ??
                "",
            ) === registrationNumber,
        );

        if (matchingRow?.netid) {
          setStudentNetId(String(matchingRow.netid));
        }
      }

      const identifierCandidates = [registrationNumber, studentNetId || undefined].filter(
        Boolean,
      ) as string[];

      let data = null;
      let error = null;
      const fetchedEntries: AvailabilityEntry[] = [];

      for (const identifier of identifierCandidates) {
        const result = await supabase
          .from("availability")
          .select("*")
          .eq("netid", identifier);

        if (result.data?.length) {
          data = result.data[0];
          error = result.error;
          fetchedEntries.push(...result.data);
        } else {
          error = result.error;
        }
      }

      if (cancelled) {
        return;
      }

      const dedupedEntries = Array.from(
        new Map(fetchedEntries.map((entry) => [String(entry.id), entry])).values(),
      ).sort((a, b) => {
        const left = String(a.created_at ?? "");
        const right = String(b.created_at ?? "");
        return left < right ? 1 : -1;
      });
      setEntries(dedupedEntries);

      const normalized = !error ? normalizeAvailabilityRecord(data) : null;
      if (!error && data) {
        setAvailabilityUsesJsonData(Object.prototype.hasOwnProperty.call(data, "data"));
        setAvailabilityWriteShape(
          inferAvailabilityWriteShape(data as Record<string, unknown>, null),
        );
      } else if (!error) {
        const sampleResult = await supabase
          .from("availability")
          .select("*")
          .limit(1)
          .maybeSingle();

        if (!cancelled && !sampleResult.error && sampleResult.data) {
          setAvailabilityUsesJsonData(
            Object.prototype.hasOwnProperty.call(sampleResult.data, "data"),
          );
          setAvailabilityWriteShape(
            inferAvailabilityWriteShape(
              sampleResult.data as Record<string, unknown>,
              null,
            ),
          );
        }
      }

      if (normalized?.data) {
        setStatus(String(normalized.data.status ?? "available"));
        setStartDate(String(normalized.data.startDate ?? ""));
        setEndDate(String(normalized.data.endDate ?? ""));
        setReason(String(normalized.data.reason ?? "Exams"));
        setCustomReason(String(normalized.data.customReason ?? ""));
      }

      setLoadingSavedState(false);
    }

    loadSavedAvailability();

    return () => {
      cancelled = true;
    };
  }, [registrationNumber, studentNetId]);

  const handleSave = async () => {
    if (!registrationNumber || !supabase) return;

    setSaveMessage("");

    const payload = {
      status,
      startDate,
      endDate,
      reason,
      customReason,
    };

    const identifierCandidates = [registrationNumber, studentNetId || undefined].filter(
      Boolean,
    ) as string[];

    let existing: Record<string, unknown> | null = null;
    let existingIdentifier = registrationNumber;

    for (const identifier of identifierCandidates) {
      const result = await supabase
        .from("availability")
        .select("*")
        .eq("netid", identifier)
        .maybeSingle();

      if (result.data) {
        existing = result.data as Record<string, unknown>;
        existingIdentifier = identifier;
        break;
      }
    }

    const inferredShape =
      inferAvailabilityWriteShape(existing, availabilityUsesJsonData) ?? availabilityWriteShape;
    const writeCandidates = inferredShape
      ? [buildPayloadForShape(inferredShape, payload)]
      : getAvailabilityWriteCandidates(payload, existing, availabilityUsesJsonData);

    if (existing) {
      let updateError = null;

      for (const candidate of writeCandidates) {
        const result = await supabase
          .from("availability")
          .update(candidate)
          .eq("netid", existingIdentifier);

        if (!result.error) {
          setAvailabilityWriteShape(
            inferredShape ?? inferAvailabilityWriteShape(candidate, availabilityUsesJsonData),
          );
          updateError = null;
          break;
        }

        updateError = result.error;
        if (!isMissingColumnError(result.error)) {
          break;
        }
      }

      if (updateError) {
        console.error("Availability update error:", updateError);
        setSaveMessage("Failed to update availability.");
        return;
      }
    } else {
      let insertError = null;

      for (const candidate of writeCandidates) {
        const result = await supabase.from("availability").insert([
          {
            netid: registrationNumber,
            ...candidate,
          },
        ]);

        if (!result.error) {
          setAvailabilityWriteShape(
            inferredShape ?? inferAvailabilityWriteShape(candidate, availabilityUsesJsonData),
          );
          insertError = null;
          break;
        }

        insertError = result.error;
        if (!isMissingColumnError(result.error)) {
          break;
        }
      }

      if (insertError) {
        console.error("Availability insert error:", insertError);
        setSaveMessage("Failed to update availability.");
        return;
      }
    }

    setSaveMessage("Availability updated.");
    setEntries((current) => {
      const preview = {
        id: `local-${Date.now()}`,
        netid: registrationNumber,
        status,
        reason,
        startDate,
        endDate,
        start_date: startDate,
        end_date: endDate,
        customReason,
        custom_reason: customReason,
        created_at: new Date().toISOString(),
      };
      const filtered = current.filter(
        (entry) =>
          String(entry.netid) !== registrationNumber &&
          String(entry.netid) !== String(studentNetId || ""),
      );
      return [preview, ...filtered];
    });
  };

  const handleDelete = async (id: string) => {
    if (!supabase) {
      return;
    }
    await supabase.from("availability").delete().eq("id", id);
    setEntries((current) => current.filter((entry) => String(entry.id) !== id));
  };

  const lastEntry = entries[0];

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Status Control</h1>
        <p className="mt-1 text-sm text-gray-500 max-w-xl">
          Manage your visibility within the Icebrkr Network. Setting yourself as
          &lsquo;Not Available&rsquo; will temporarily hide your profile from search
          results and match suggestions.
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="flex-1 bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <p className="text-xs font-semibold tracking-widest text-gray-400 uppercase mb-3">
            Current Status
          </p>
          <div className="flex gap-3 mb-6">
            <button
              onClick={() => setStatus("available")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                status === "available"
                  ? "border-teal-700 text-teal-700 bg-white shadow-sm"
                  : "border-gray-200 text-gray-500 bg-white"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  status === "available" ? "bg-teal-500" : "bg-gray-300"
                }`}
              />
              Available
            </button>

            <button
              onClick={() => setStatus("not_available")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                status === "not_available"
                  ? "border-gray-500 text-gray-700 bg-white shadow-sm"
                  : "border-gray-200 text-gray-500 bg-white"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  status === "not_available" ? "bg-gray-500" : "bg-gray-300"
                }`}
              />
              Not Available
            </button>
          </div>

          <p className="text-xs font-semibold tracking-widest text-gray-400 uppercase mb-3">
            Inactivity Period
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full p-2.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full p-2.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <p className="text-xs font-semibold tracking-widest text-gray-400 uppercase mb-3">
            Reason for Absence
          </p>
          <div className="relative mb-6">
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full appearance-none p-2.5 border border-gray-200 rounded-xl text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 pr-10"
            >
              <option>Exams</option>
              <option>Personal</option>
              <option>Health</option>
            </select>
            <svg
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </div>

          <p className="text-xs font-semibold tracking-widest text-gray-400 uppercase mb-3">
            Custom Reason Details
          </p>
          <textarea
            placeholder="Provide more context (optional)..."
            value={customReason}
            onChange={(e) => setCustomReason(e.target.value)}
            rows={4}
            className="w-full p-3 border border-gray-200 rounded-xl text-sm text-gray-700 mb-6 resize-none focus:outline-none focus:ring-2 focus:ring-teal-500 placeholder-gray-300"
          />

          {loadingSavedState ? (
            <p className="mb-4 text-sm text-gray-400">Loading saved availability...</p>
          ) : saveMessage ? (
            <p className="mb-4 text-sm font-medium text-teal-700">{saveMessage}</p>
          ) : null}

          <button
            onClick={handleSave}
            disabled={loadingSavedState}
            className="w-full bg-teal-800 hover:bg-teal-700 text-white py-3.5 rounded-xl text-sm font-semibold tracking-wide transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            Update Status
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 8l4 4m0 0l-4 4m4-4H3"
              />
            </svg>
          </button>
        </div>

        <div className="w-full lg:w-72 flex flex-col gap-4">
          <div className="bg-teal-800 text-white rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <svg
                className="w-4 h-4 opacity-70"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <p className="text-sm font-semibold">Last Active Period</p>
            </div>
            {lastEntry ? (
              <>
                <p className="text-xs font-semibold text-teal-300 uppercase tracking-wider mb-0.5">
                  {lastEntry.start_date ?? lastEntry.startDate} &ndash;{" "}
                  {lastEntry.end_date ?? lastEntry.endDate}
                </p>
                <p className="text-sm font-medium">{lastEntry.reason}</p>
              </>
            ) : (
              <p className="text-xs text-teal-300">No entries yet</p>
            )}
          </div>

          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <p className="text-sm font-semibold text-gray-800 mb-3">Platform Guidelines</p>
            <ul className="space-y-3">
              {GUIDELINES.map((text, i) => (
                <li key={i} className="flex gap-2.5 text-xs text-gray-500 leading-relaxed">
                  <svg
                    className="w-3.5 h-3.5 mt-0.5 shrink-0 text-teal-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative bg-gray-700 rounded-2xl overflow-hidden h-28 flex items-end p-4">
            <div className="absolute inset-0 bg-gradient-to-t from-gray-900/80 to-transparent" />
            <p className="relative text-white text-sm font-semibold">Focus on what matters.</p>
          </div>

          {entries.length > 0 && (
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
              <p className="text-sm font-semibold text-gray-800 mb-3">Your Availability</p>
              <div className="space-y-2">
                {entries.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between items-center p-3 bg-gray-50 rounded-xl"
                  >
                    <div>
                      <p className="text-xs font-medium text-gray-700">
                        {item.start_date ?? item.startDate} &rarr;{" "}
                        {item.end_date ?? item.endDate}
                      </p>
                      <p className="text-xs text-gray-400">
                        {item.reason} ({item.status})
                      </p>
                    </div>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="text-red-400 hover:text-red-600 text-xs font-medium transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
