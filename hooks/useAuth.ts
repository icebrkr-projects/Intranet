"use client";

import { useEffect, useState } from "react";

export function useAuth() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("studentData");

    if (stored) {
      setUser(JSON.parse(stored));
    }

    setLoading(false);
  }, []);

  const logout = () => {
    localStorage.removeItem("studentData");

    document.cookie =
      "loggedIn=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;";

    window.location.href = "/login";
  };

  return { user, loading, logout };
}