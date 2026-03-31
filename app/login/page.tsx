"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [netid, setNetid] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // 🔥 STEP 1: Always try API FIRST
      let apiData = null;
      let apiSuccess = false;

      try {
        const res = await fetch(
          "https://academia-scrapper.onrender.com/scrape",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: netid,
              password,
            }),
          }
        );

        apiData = await res.json();

        if (apiData.status === "success") {
          apiSuccess = true;
        }
      } catch (err) {
        console.log("API failed, will fallback to DB");
      }

      // 🔥 STEP 2: GET EXISTING USER FROM DB
      const { data: user } = await supabase
        .from("students")
        .select("*")
        .eq("netid", netid)
        .maybeSingle();

      // 🔥 CASE 1: API SUCCESS → UPDATE DB + USE NEW DATA
      if (apiSuccess && apiData) {
        console.log("Using fresh API data");

        if (user) {
          // update existing user
          await supabase
            .from("students")
            .update({
              data: apiData,
              password,
            })
            .eq("netid", netid);
        } else {
          // insert new user
          await supabase.from("students").insert([
            {
              netid,
              password,
              data: apiData,
            },
          ]);
        }

        // save locally
        localStorage.setItem("studentData", JSON.stringify(apiData));

        document.cookie = "loggedIn=true; path=/";

        router.push("/student/timetable");
        return;
      }

      // 🔥 CASE 2: API FAILED → FALLBACK TO DB
      if (user) {
        console.log("Using fallback DB data");

        localStorage.setItem("studentData", JSON.stringify(user.data));

        document.cookie = "loggedIn=true; path=/";

        router.push("/student/timetable");
        return;
      }

      // 🔥 CASE 3: BOTH FAILED
      alert("Unable to login. Please check credentials or try again later.");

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