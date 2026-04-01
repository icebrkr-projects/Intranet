import type React from "react";
export type NavItem = {
  label: string;
  href: string;
   icon?: React.ReactNode;  
};

export const studentNav: NavItem[] = [
  { label: "Dashboard", href: "/student" },
  { label: "Profile", href: "/student/profile" },
  { label: "Timetable", href: "/student/timetable" },
  { label: "Availability", href: "/student/availability" },
  { label: "Meetings", href: "/student/meetings" },
  { label: "Search", href: "/student/search" },
];

export const adminNav: NavItem[] = [
  { label: "Dashboard", href: "/admin" },
  { label: "Students", href: "/admin/students" },
  { label: "Availability", href: "/admin/availability" },
  { label: "Analytics", href: "/admin/analytics" },
  { label: "Settings", href: "/admin/settings" },
];
