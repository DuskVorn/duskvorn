import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const MIDDLEWARE_FILE = path.resolve(__dirname, "../middleware.ts");
const read = () => fs.readFileSync(MIDDLEWARE_FILE, "utf8");

describe("canonical OAuth host", () => {
  const source = read();

  it("redirects apex-host requests to www before auth cookie handling", () => {
    const redirectIdx = source.indexOf('req.nextUrl.hostname.toLowerCase() === "duskvorn.com"');
    const pathIdx = source.indexOf("const path = req.nextUrl.pathname;");
    expect(redirectIdx).toBeGreaterThan(-1);
    expect(pathIdx).toBeGreaterThan(redirectIdx);
    expect(source.slice(redirectIdx, pathIdx)).toContain('canonicalUrl.hostname = "www.duskvorn.com"');
    expect(source.slice(redirectIdx, pathIdx)).toContain("NextResponse.redirect(canonicalUrl, 308)");
  });

  it("does not rewrite the canonical www host", () => {
    expect(source).toContain('req.nextUrl.hostname.toLowerCase() === "duskvorn.com"');
    expect(source).not.toContain('req.nextUrl.hostname.toLowerCase() === "www.duskvorn.com"');
  });
});
