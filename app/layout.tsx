import type { Metadata } from "next";
import { Shell } from "@/components/shell";
import "./globals.css";

export const metadata: Metadata = { title: "Sales Analyzer", description: "Call transcripts, lead sorting and coaching for insurance sales teams" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Satoshi is free to use but not to redistribute, so it loads from Fontshare instead of living in this repo. */}
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap" />
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.theme||"light";if(t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme:dark)").matches))document.documentElement.classList.add("dark")}catch{}` }} />
      </head>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
