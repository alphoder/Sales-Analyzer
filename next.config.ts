import type { NextConfig } from "next";

export default {
  // The demo recordings are read from disk, so hosts that copy only used files need to be told about them.
  outputFileTracingIncludes: { "/api/calls/[id]/audio": ["./demo/*.mp3"] },
} satisfies NextConfig;
