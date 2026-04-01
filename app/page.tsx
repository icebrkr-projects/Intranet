import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function Home() {
  const cookieStore = await cookies();
  const isLoggedIn = cookieStore.get("loggedIn");
  const role = cookieStore.get("role")?.value;

  if (!isLoggedIn) {
    redirect("/login");
  }

  redirect(role === "admin" ? "/admin" : "/student");
}
