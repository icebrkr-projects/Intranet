"use client";

import { useMemo, useSyncExternalStore } from "react";

import type { StudentDataBlob } from "@/lib/student-data";

function subscribe(callback: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener("student-data-updated", handler as EventListener);

  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener("student-data-updated", handler as EventListener);
  };
}

function getSnapshot() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem("studentData");
}

export function useAuth() {
  const rawUser = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => null as string | null,
  );
  const user = useMemo<StudentDataBlob | null>(() => {
    if (!rawUser) {
      return null;
    }

    try {
      return JSON.parse(rawUser) as StudentDataBlob;
    } catch {
      return null;
    }
  }, [rawUser]);
  const loading = false;

  const logout = () => {
    localStorage.removeItem("studentData");
    localStorage.removeItem("netid");
    window.dispatchEvent(new Event("student-data-updated"));

    document.cookie =
      "loggedIn=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;";
    document.cookie =
      "role=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;";

    window.location.href = "/login";
  };

  return { user, loading, logout };
}
