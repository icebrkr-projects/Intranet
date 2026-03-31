"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

const SCRAPER_URL = "https://academia-scrapper.onrender.com/scrape";

export default function LoginPage() {
  const [netid, setNetid] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // 1️⃣ Check if user exists in DB
      const { data: user } = await supabase
        .from("students")
        .select("*")
        .eq("netid", netid)
        .maybeSingle();

      const existingSessionData =
        user?.data && typeof user.data === "object" ? user.data.session_data : null;

      // 2️⃣ Always try to refresh from scraper so day order, holiday status,
      // attendance, timetable and planner data stay current for the session.
      const res = await fetch(SCRAPER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: netid,
          password,
          session_data: existingSessionData ?? undefined,
        }),
      });

      const apiData = await res.json();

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
      console.error(err);
      alert("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <div className="w-full max-w-md bg-white shadow-lg rounded-2xl p-6">
        
        <h1 className="text-2xl font-bold text-center mb-6">
          Student Login
        </h1>

        <form onSubmit={handleLogin} className="space-y-4">
          
          <input
            type="text"
            placeholder="NetID / Email"
            value={netid}
            onChange={(e) => setNetid(e.target.value)}
            className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white p-3 rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
          >
            {loading ? "Logging in..." : "Login"}
          </button>

        </form>
      </div>
    </div>
  );
}
