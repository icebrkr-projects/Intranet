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
      // 1️⃣ Check if user exists in DB
      const { data: user } = await supabase
        .from("students")
        .select("*")
        .eq("netid", netid)
        .maybeSingle();

      if (user) {
        console.log("User found in DB");

        // ✅ Save data locally
        localStorage.setItem("studentData", JSON.stringify(user.data));

        // ✅ SET COOKIE (IMPORTANT FOR MIDDLEWARE)
        document.cookie = "loggedIn=true; path=/";

        // ✅ Redirect
        router.push("/student");
        return;
      }

      // 2️⃣ Call API if not found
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

      const apiData = await res.json();

      if (apiData.status !== "success") {
        alert("Invalid credentials");
        return;
      }

      // 3️⃣ Store in Supabase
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

      // 4️⃣ Save locally
      localStorage.setItem("studentData", JSON.stringify(apiData));

      // ✅ SET COOKIE (IMPORTANT)
      document.cookie = "loggedIn=true; path=/";

      // ✅ Redirect
      router.push("/student");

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