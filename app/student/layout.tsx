import type { ReactNode } from "react";

import { RoleShell } from "@/components/shell/role-shell";
import { studentNav } from "@/lib/navigation";

export default function StudentLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <RoleShell
      roleLabel="Student"
      productLabel="Student Network"
      navItems={studentNav}
    >
      {children}
    </RoleShell>
  );
}
