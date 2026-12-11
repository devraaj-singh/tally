"use client";

import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

function fallbackFor(pathname: string): string {
  if (pathname.startsWith("/groups/")) return "/groups";
  return "/";
}

export default function BackButton() {
  const pathname = usePathname();
  const router = useRouter();

  if (pathname === "/") return null;

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackFor(pathname));
    }
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label="Go back"
      title="Back"
      className="-ml-1.5 inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-white/70 hover:text-accent-600 active:scale-95 dark:text-slate-300 dark:hover:bg-slate-800"
    >
      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
