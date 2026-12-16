import { withAui } from "@assistant-ui/next";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/chat": ["./bin/uv", "./bin/uvx"],
  },
};

export default withAui(nextConfig);
