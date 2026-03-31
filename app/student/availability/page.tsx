"use client";

import { useEffect, useMemo, useState } from "react";
import { normalizeAvailabilityRecord } from "@/lib/availability";
import { supabase } from "@/lib/supabase";
import { getStoredStudentData } from "@/lib/student-data";

type AvailabilityInputPayload = {
  status: string;
  startDate: string;
  endDate: string;
  reason: string;
  customReason: string;
};

type AvailabilityWriteShape = "json" | "camel" | "snake" | "minimal";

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
  const hasJsonDataColumn = existing
    ? existingKeys.has("data")
    : usesJsonData === true;

  if (hasJsonDataColumn) {
    pushCandidate({ data: payload });
  }

  const camelColumns = {
    status: "status",
    reason: existingKeys.has("reason") || !existing ? "reason" : undefined,
    startDate:
      existingKeys.has("startDate") || !existing ? "startDate" : undefined,
    endDate: existingKeys.has("endDate") || !existing ? "endDate" : undefined,
    customReason:
      existingKeys.has("customReason") || !existing ? "customReason" : undefined,
  };

  const snakeColumns = {
    status: "status",
    reason: existingKeys.has("reason") || !existing ? "reason" : undefined,
    startDate:
      existingKeys.has("start_date") || !existing ? "start_date" : undefined,
    endDate: existingKeys.has("end_date") || !existing ? "end_date" : undefined,
    customReason:
      existingKeys.has("custom_reason") || !existing ? "custom_reason" : undefined,
  };

  pushCandidate(createColumnPayload(camelColumns, payload));
  pushCandidate(createColumnPayload(snakeColumns, payload));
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
  const [availabilityUsesJsonData, setAvailabilityUsesJsonData] = useState<boolean | null>(null);
  const [availabilityWriteShape, setAvailabilityWriteShape] = useState<AvailabilityWriteShape | null>(null);
  const [studentNetId, setStudentNetId] = useState("");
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

      const identifierCandidates = [
        registrationNumber,
        studentNetId || undefined,
      ].filter(Boolean) as string[];

      let data = null;
      let error = null;

      for (const identifier of identifierCandidates) {
        const result = await supabase
          .from("availability")
          .select("*")
          .eq("netid", identifier)
          .maybeSingle();

        if (result.data) {
          data = result.data;
          error = result.error;
          break;
        }

        error = result.error;
      }

      if (cancelled) {
        return;
      }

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

  // 🔥 save
  const handleSave = async () => {
    if (!registrationNumber) return;

    setSaveMessage("");

    const payload = {
      status,
      startDate,
      endDate,
      reason,
      customReason,
    };

    const identifierCandidates = [
      registrationNumber,
      studentNetId || undefined,
    ].filter(Boolean) as string[];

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
      inferAvailabilityWriteShape(
        (existing as Record<string, unknown> | null) ?? null,
        availabilityUsesJsonData,
      ) ?? availabilityWriteShape;
    const writeCandidates = inferredShape
      ? [buildPayloadForShape(inferredShape, payload)]
      : getAvailabilityWriteCandidates(
          payload,
          (existing as Record<string, unknown> | null) ?? null,
          availabilityUsesJsonData,
        );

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
  };

  return (
    <div className="grid grid-cols-12 gap-6">
      
      {/* 🔹 LEFT PANEL */}
      <div className="col-span-8 bg-white rounded-2xl p-6 shadow-sm">
        
        <h1 className="text-2xl font-bold mb-2">Status Control</h1>
        <p className="text-gray-500 text-sm mb-6">
          Manage your visibility. Set yourself as &quot;Not Available&quot; to hide your profile.
        </p>

        {loadingSavedState ? (
          <p className="mb-4 text-sm text-gray-400">Loading saved availability...</p>
        ) : saveMessage ? (
          <p className="mb-4 text-sm font-medium text-teal-700">{saveMessage}</p>
        ) : null}

        {/* Status Toggle */}
        <div className="mb-6">
          <p className="text-xs text-gray-400 mb-2">CURRENT STATUS</p>

          <div className="flex gap-3">
            <button
              onClick={() => setStatus("available")}
              className={`px-4 py-2 rounded-lg border ${
                status === "available"
                  ? "border-teal-600 text-teal-700 bg-teal-50"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              ● Available
            </button>

            <button
              onClick={() => setStatus("not_available")}
              className={`px-4 py-2 rounded-lg ${
                status === "not_available"
                  ? "bg-gray-300"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              ● Not Available
            </button>
          </div>
        </div>

        {/* Date Inputs */}
        <div className="mb-6 grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-gray-400 mb-1">Start Date</p>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full p-2 border rounded-lg"
            />
          </div>

          <div>
            <p className="text-xs text-gray-400 mb-1">End Date</p>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full p-2 border rounded-lg"
            />
          </div>
        </div>

        {/* Reason */}
        <div className="mb-6">
          <p className="text-xs text-gray-400 mb-1">Reason for Absence</p>

          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full p-2 border rounded-lg"
          >
            <option>Exams</option>
            <option>Personal</option>
            <option>Health</option>
          </select>
        </div>

        {/* Custom Reason */}
        <div className="mb-6">
          <p className="text-xs text-gray-400 mb-1">Custom Reason</p>

          <textarea
            placeholder="Provide more context..."
            value={customReason}
            onChange={(e) => setCustomReason(e.target.value)}
            className="w-full p-3 border rounded-lg"
          />
        </div>

        {/* Button */}
        <button
          onClick={handleSave}
          disabled={loadingSavedState}
          className="w-full bg-teal-700 text-white py-3 rounded-xl font-semibold hover:bg-teal-800"
        >
          Update Status →
        </button>
      </div>

      {/* 🔹 RIGHT PANEL */}
      <div className="col-span-4 space-y-4">
        
        {/* Last Active */}
        <div className="bg-teal-800 text-white p-4 rounded-2xl">
          <p className="text-xs opacity-70">Last Active Period</p>
          <h3 className="text-lg font-semibold mt-1">
            Exam Preparation
          </h3>
        </div>

        {/* Guidelines */}
        <div className="bg-white p-4 rounded-2xl shadow-sm">
          <h3 className="font-semibold mb-2">Platform Guidelines</h3>

          <ul className="text-sm text-gray-500 space-y-2">
            <li>• Unavailable users won&apos;t appear in search</li>
            <li>• Status auto resets after end date</li>
            <li>• Requests pause when inactive</li>
          </ul>
        </div>

        {/* Bottom Card */}
        <div className="bg-gray-100 p-4 rounded-2xl text-gray-600">
          Focus on what matters.
        </div>

      </div>
    </div>
  );
}
