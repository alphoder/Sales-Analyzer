import type { NextConfig } from "next";

export default {
  redirects: async () => [{ source: "/", destination: "/dashboard", permanent: false }],
  // The demo recording is read from disk, so hosts that copy only used files need to be told about it.
  outputFileTracingIncludes: { "/api/calls/[id]/audio": ["./demo/demo_call.mp3"] },
} satisfies NextConfig;
