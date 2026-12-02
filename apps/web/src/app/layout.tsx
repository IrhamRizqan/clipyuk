import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClipYuk - Local Video Clipping Studio",
  description: "Local-first video clipping and viral compositing workstation for paid clipper campaigns.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
