"use client";

import React from "react";

export const SafeZoneOverlay: React.FC<{ visible: boolean }> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 select-none text-[10px] font-bold uppercase tracking-wider text-white/80"
    >
      <div className="absolute inset-x-0 top-0 flex h-[8%] items-center justify-center border-b border-dashed border-[#F59E0B]/70 bg-[#F59E0B]/15">
        Status Bar / Tab TikTok
      </div>

      <div className="absolute bottom-[18%] right-0 top-[42%] flex w-[16%] items-center justify-center border-l border-dashed border-[#EF4444]/70 bg-[#EF4444]/15 [writing-mode:vertical-rl]">
        Tombol Like / Komen / Share
      </div>

      <div className="absolute inset-x-0 bottom-0 flex h-[18%] items-center justify-center border-t border-dashed border-[#EF4444]/70 bg-[#EF4444]/15 px-3 text-center">
        Area Username, Caption & Musik TikTok / Reels
      </div>
    </div>
  );
};
