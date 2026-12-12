import React from "react";
import { PageSlideTransition } from "@/components/motion/slide-stage";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <main className="editorial-canvas flex min-h-screen items-center justify-center p-4 md:p-8">
      <PageSlideTransition className="flex w-full justify-center">
        {children}
      </PageSlideTransition>
    </main>
  );
}
