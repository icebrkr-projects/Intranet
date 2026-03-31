"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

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

      if (user) {
        localStorage.setItem("studentData", JSON.stringify(user.data));
        document.cookie = "loggedIn=true; path=/";
        router.push("/student");
        return;
      }

      const res = await fetch(
        "https://academia-scrapper.onrender.com/scrape",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: netid, password }),
        }
      );

      const apiData = await res.json();

      if (apiData.status !== "success") {
        alert("Invalid credentials");
        return;
      }

      const { error: insertError } = await supabase
        .from("students")
        .insert([{ netid, password, data: apiData }]);

      if (insertError) {
        alert(insertError.message);
        return;
      }

      localStorage.setItem("studentData", JSON.stringify(apiData));
      document.cookie = "loggedIn=true; path=/";
      router.push("/student");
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