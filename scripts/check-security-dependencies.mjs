/* global Bun */
import { readFileSync } from "node:fs";

const ranges = {
  next: [16, 4, 5],
  sharp: [0, 35, 5],
  "source-map-js": [1, 2, 2],
};

export function checkResolvedPackages(packages) {
  if (!packages || typeof packages !== "object" || Array.isArray(packages)) {
    throw new Error("Missing or invalid lockfile packages");
  }
  const found = new Set();
  for (const [path, entry] of Object.entries(packages)) {
    const name = Object.keys(ranges).find(
      (packageName) => path === packageName || path.endsWith("/" + packageName),
    );
    if (!name) continue;
    found.add(name);
    const prefix = name + "@";
    const resolved = Array.isArray(entry) ? entry[0] : undefined;
    if (typeof resolved !== "string" || !resolved.startsWith(prefix)) {
      throw new Error("Invalid resolved entry: " + path);
    }
    const version = resolved.slice(prefix.length);
    if (!/^\d+\.\d+\.\d+$/.test(version)) {
      throw new Error("Unverified release version: " + resolved);
    }
    const actual = version.split(".").map(Number);
    const minimum = ranges[name];
    if (name === "next" && actual[0] !== 16) {
      throw new Error("Unreviewed Next.js major: " + resolved);
    }
    const firstDifference = actual.findIndex((part, i) => part !== minimum[i]);
    if (
      firstDifference !== -1 &&
      actual[firstDifference] < minimum[firstDifference]
    ) {
      throw new Error("Affected dependency: " + resolved + " at " + path);
    }
  }
  for (const name of Object.keys(ranges)) {
    if (!found.has(name))
      throw new Error("Expected dependency missing: " + name);
  }
}

// Bun 1.3.11 supports top-level overrides only. Fail closed if another
// consumer begins using this replacement without its own compatibility proof.
export function checkLintGlobReplacement(packages) {
  let aliases = 0;
  let consumers = 0;
  for (const [path, entry] of Object.entries(packages)) {
    const resolved = Array.isArray(entry) ? entry[0] : undefined;
    if (
      path === "braces" ||
      path.endsWith("/braces") ||
      resolved?.startsWith("braces@")
    ) {
      throw new Error("Unremediated braces dependency at " + path);
    }
    if (path === "fast-glob" || path.endsWith("/fast-glob")) {
      if (resolved !== "tinyglobby@0.2.17") {
        throw new Error("Unreviewed lint glob replacement at " + path);
      }
      aliases++;
    }
    for (const kind of [
      "dependencies",
      "optionalDependencies",
      "peerDependencies",
    ]) {
      if (entry?.[2]?.[kind]?.["fast-glob"] !== undefined) {
        if (
          resolved !== "@next/eslint-plugin-next@16.4.6" ||
          kind !== "dependencies"
        ) {
          throw new Error("Unreviewed fast-glob consumer at " + path);
        }
        consumers++;
      }
    }
  }
  if (aliases !== 1 || consumers !== 1) {
    throw new Error("Missing or duplicated lint glob replacement/consumer");
  }
}

if (import.meta.main) {
  const lock = Bun.JSONC.parse(
    readFileSync(new URL("../bun.lock", import.meta.url), "utf8"),
  );
  checkResolvedPackages(lock.packages);
  checkLintGlobReplacement(lock.packages);
  console.log(
    "All locked security floors and the braces-free lint replacement are verified.",
  );
}
