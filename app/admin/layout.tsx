import type { ReactNode } from "react";

import { RoleShell } from "@/components/shell/role-shell";
import { adminNav } from "@/lib/navigation";

export default function AdminLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <RoleShell
      roleLabel="Admin"
      productLabel="Admin Network"
      navItems={adminNav}
    >
      {children}
    </RoleShell>
  );
}
