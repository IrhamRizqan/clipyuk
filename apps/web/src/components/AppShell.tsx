"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import type { RenderJob } from "../lib/schemas";
import { RenderQueueDrawer } from "./RenderQueueDrawer";

const NAV_ITEMS = [
  { href: "/", label: "Proyek & Ingest" },
  { href: "/campaigns", label: "Campaign Preset" },
  { href: "/assets", label: "Pustaka Meme & Audio" },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [jobs, setJobs] = useState<RenderJob[]>([]);

  const fetchJobs = useCallback(async () => {
    try {
      const res = await fetch("/api/render");
      if (!res.ok) return;
      const data = await res.json();
      setJobs(data.jobs || []);
    } catch {
      // background poll ignore
    }
  }, []);

  useEffect(() => {
    void fetchJobs();
    const timer = window.setInterval(() => {
      void fetchJobs();
    }, 2500);

    const onOpenQueue = () => {
      setDrawerOpen(true);
      void fetchJobs();
    };
    window.addEventListener("clipyuk:open-render-queue", onOpenQueue);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("clipyuk:open-render-queue", onOpenQueue);
    };
  }, [fetchJobs]);

  const activeCount = jobs.filter(
    (j) => j.status === "queued" || j.status === "rendering" || j.status === "concat-outro"
  ).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D11] text-[#F3F5F9]">
      <header className="sticky top-0 z-40 border-b border-[#262D3D] bg-[#131720]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#F3F5F9]"
            >
              <span>ClipYuk</span>
              <span className="rounded border border-[#262D3D] bg-[#1B202D] px-2 py-0.5 font-mono-tabular text-[11px] font-medium text-[#C8F542]">
                LOCAL STUDIO
              </span>
            </Link>

            <nav aria-label="Navigasi Utama" className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/" || pathname.startsWith("/projects")
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`min-h-10 rounded-[6px] px-3.5 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[#1B202D] text-[#C8F542] ring-1 ring-[#C8F542]/40"
                        : "text-[#A2ACBD] hover:bg-[#1B202D] hover:text-[#F3F5F9]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex min-h-11 items-center gap-2 rounded-[6px] border border-[#262D3D] bg-[#1B202D] px-3.5 py-2 text-xs font-semibold text-[#F3F5F9] hover:border-[#C8F542]"
            >
              <span>Antrian Render</span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono-tabular text-[11px] ${
                  activeCount > 0
                    ? "bg-[#C8F542] font-bold text-[#0B0D11]"
                    : "bg-[#0B0D11] text-[#A2ACBD]"
                }`}
              >
                {activeCount > 0 ? `${activeCount} aktif` : jobs.length}
              </span>
            </button>

            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-label="Buka menu navigasi"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="min-h-11 rounded-[6px] border border-[#262D3D] bg-[#1B202D] px-3 text-xs font-semibold md:hidden"
            >
              Menu
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Navigasi Mobile"
            className="flex flex-col gap-1 border-t border-[#262D3D] bg-[#131720] px-4 py-3 md:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/projects")
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`min-h-11 rounded-[6px] px-3 py-2.5 text-sm font-medium ${
                    active ? "bg-[#1B202D] text-[#C8F542]" : "text-[#A2ACBD]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-[#262D3D] bg-[#131720] px-4 py-3 text-xs text-[#A2ACBD] sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
          <span>ClipYuk Studio Lokal: Kurasi Agent via JSON + Render Remotion & FFmpeg.</span>
          <span className="font-mono-tabular">Target: 1080x1920 @ 30fps</span>
        </div>
      </footer>

      <RenderQueueDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        jobs={jobs}
        onRefresh={fetchJobs}
      />
    </div>
  );
};
