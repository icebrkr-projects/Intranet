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
      // 🔥 ADMIN LOGIN (BYPASS EVERYTHING)
      if (netid === "admin@icebrkr.com" && password === "12345678") {
        document.cookie = "loggedIn=true; path=/";
        document.cookie = "role=admin; path=/";

        router.push("/admin");
        return;
      }

      if (!supabase) {
        alert("Database connection not available. Please try again later.");
        setLoading(false);
        return;
      }

      // 🔥 STEP 1: TRY API FIRST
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
        console.log("API failed → fallback to DB");
      }

      // 🔥 STEP 2: GET USER FROM DB
      const { data: user } = await supabase
        .from("students")
        .select("*")
        .eq("netid", netid)
        .maybeSingle();

      // 🔥 CASE 1: API SUCCESS
      if (apiSuccess && apiData) {
        console.log("Using API data");

        if (user) {
          await supabase
            .from("students")
            .update({
              data: apiData,
              password,
            })
            .eq("netid", netid);
        } else {
          await supabase.from("students").insert([
            {
              netid,
              password,
              data: apiData,
            },
          ]);
        }

        localStorage.setItem("studentData", JSON.stringify(apiData));

        document.cookie = "loggedIn=true; path=/";
        document.cookie = "role=student; path=/";

        router.push("/student");
        return;
      }

      // 🔥 CASE 2: API FAIL → DB FALLBACK
      if (user) {
        console.log("Using DB fallback");

        localStorage.setItem("studentData", JSON.stringify(user.data));

        document.cookie = "loggedIn=true; path=/";
        document.cookie = "role=student; path=/";

        router.push("/student");
        return;
      }

      // 🔥 CASE 3: FAIL
      alert("Invalid credentials or server issue");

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
