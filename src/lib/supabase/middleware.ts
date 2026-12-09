import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database, UserRole } from "@/types/database";

type CookieToSet = {
  name: string;
  value: string;
  options: CookieOptions;
};

const TEACHER_ALLOWED_ROLES: ReadonlyArray<UserRole> = ["teacher", "admin"];

function getDashboardPath(role: UserRole): string {
  return TEACHER_ALLOWED_ROLES.includes(role)
    ? "/teacher/dashboard"
    : "/student/dashboard";
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isAdminRoute = pathname.startsWith("/admin");
  const isTeacherRoute = pathname.startsWith("/teacher");
  const isStudentRoute = pathname.startsWith("/student");
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const isHomePage = pathname === "/";

  if (!user) {
    if (isAdminRoute || isTeacherRoute || isStudentRoute) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirectTo", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    if (isAdminRoute || isTeacherRoute || isStudentRoute) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("error", "profile_missing");
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  const role = profile.role;
  const targetDashboard = getDashboardPath(role);
  const canAccessTeacher = TEACHER_ALLOWED_ROLES.includes(role);

  if (isHomePage || isAuthPage) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = targetDashboard;
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  if (isAdminRoute && role !== "admin") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = targetDashboard;
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  if (isTeacherRoute && !canAccessTeacher) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/student/dashboard";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  if (isStudentRoute && role !== "student") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/teacher/dashboard";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}
