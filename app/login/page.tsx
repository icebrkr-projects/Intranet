"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

const SCRAPER_URL = "https://academia-scrapper.onrender.com/scrape";

type PlannerEntry = {
  date?: string;
  day_order?: number | null;
  is_holiday?: boolean;
};

type ScrapePayload = {
  status?: string;
  message?: string;
  academic_planner?: Record<string, { entries?: PlannerEntry[] }>;
  session_data?: unknown;
};

function getTodayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function hasUsablePlannerForToday(payload: ScrapePayload | null | undefined) {
  const planner = payload?.academic_planner;
  if (!planner || typeof planner !== "object") {
    return false;
  }

  const todayKey = getTodayKey();
  const entries = Object.values(planner)
    .flatMap((value) => (Array.isArray(value?.entries) ? value.entries : []))
    .filter((entry): entry is PlannerEntry => Boolean(entry?.date));

  if (entries.length === 0) {
    return false;
  }

  return entries.some(
    (entry) =>
      entry.date === todayKey &&
      (Boolean(entry.is_holiday) ||
        (typeof entry.day_order === "number" && entry.day_order > 0)),
  );
}

async function fetchScrapePayload(
  netid: string,
  password: string,
  sessionData?: unknown,
) {
  const res = await fetch(SCRAPER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: netid,
      password,
      session_data: sessionData ?? undefined,
    }),
  });

  return (await res.json()) as ScrapePayload;
}

export default function LoginPage() {
  const [netid, setNetid] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: user } = await supabase
        .from("students")
        .select("*")
        .eq("netid", netid)
        .maybeSingle();

      const existingSessionData =
        user?.data && typeof user.data === "object" ? user.data.session_data : null;

      // 2️⃣ Always try to refresh from scraper so day order, holiday status,
      // attendance, timetable and planner data stay current for the session.
      let apiData = await fetchScrapePayload(
        netid,
        password,
        existingSessionData ?? undefined,
      );

      // Existing session reuse can return stale/incomplete planner data for old users.
      // Retry once without session reuse so day-order/planner gets rebuilt fresh.
      if (
        apiData.status === "success" &&
        !hasUsablePlannerForToday(apiData) &&
        existingSessionData
      ) {
        apiData = await fetchScrapePayload(netid, password);
      }

      if (apiData.status === "success") {
        if (user) {
          const { error: updateError } = await supabase
            .from("students")
            .update({
              password,
              data: apiData,
            })
            .eq("netid", netid);

          if (updateError) {
            console.error("UPDATE ERROR:", updateError);
            alert(updateError.message);
            return;
          }
        } else {
          const { error: insertError } = await supabase
            .from("students")
            .insert([
              {
                netid,
                password,
                data: apiData,
              },
            ]);

          if (insertError) {
            console.error("INSERT ERROR:", insertError);
            alert(insertError.message);
            return;
          }
        }

        localStorage.setItem("studentData", JSON.stringify(apiData));
        window.dispatchEvent(new Event("student-data-updated"));
        document.cookie = "loggedIn=true; path=/";
        router.push("/student");
        return;
      }

      // 3️⃣ Fallback to cached Supabase data if refresh fails but a student row exists.
      if (user) {
        console.warn("Using cached student data because live refresh failed");
        localStorage.setItem("studentData", JSON.stringify(user.data));
        window.dispatchEvent(new Event("student-data-updated"));
        document.cookie = "loggedIn=true; path=/";
        router.push("/student");
        return;
      }

      alert(apiData?.message || "Invalid credentials");
    } catch (err) {
      alert("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-br from-[#b6ebff]/40 via-[#f8fafb] to-[#d4e6e9]/40">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-2xl shadow-xl p-6 sm:p-8">
        
        {/* LOGO */}
        <div className="w-12 h-12 bg-[#285b6c] rounded-xl flex items-center justify-center text-white text-xl mx-auto mb-4">
          🎓
        </div>

        {/* TITLE */}
        <h1 className="text-center text-lg font-semibold text-[#17313f]">
          Icebrkr Student Network
        </h1>
        <p className="text-center text-xs text-gray-400 mt-1 mb-6">
          Enter your credentials to access the intranet
        </p>

        {/* FORM */}
        <form onSubmit={handleLogin} className="space-y-4">

          {/* EMAIL */}
          <div>
            <label className="text-[10px] font-semibold text-gray-400 tracking-wider">
              ACADEMIC EMAIL
            </label>
            <input
              type="text"
              placeholder="name@university.edu"
              value={netid}
              onChange={(e) => setNetid(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-[#285b6c]"
              required
            />
          </div>

          {/* PASSWORD */}
          <div>
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-semibold text-gray-400 tracking-wider">
                PASSWORD
              </label>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-[10px] text-[#285b6c]"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <input
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-[#285b6c]"
              required
            />
          </div>

          {/* BUTTON */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#285b6c] hover:bg-[#1f4a58] text-white py-2 rounded-lg text-sm font-semibold transition disabled:opacity-50"
          >
            {loading ? "Logging in..." : "Login →"}
          </button>
        </form>

        {/* FOOTER */}
        <p className="text-center text-xs text-gray-400 mt-4">
          New to the network?{" "}
          <span className="text-[#285b6c] font-medium cursor-pointer">
            Request Access
          </span>
        </p>

        <div className="text-center text-[10px] text-gray-400 mt-4">
          Privacy Policy · Terms · Helpdesk
        </div>

        <div className="text-center text-[10px] text-green-500 font-semibold mt-2">
          ● SYSTEM STATUS: OPERATIONAL
        </div>
      </div>
    </div>
  );
}
