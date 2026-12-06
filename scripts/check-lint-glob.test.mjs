/* global Bun */
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { test } from "node:test";
import { ESLint } from "eslint";
import { checkLintGlobReplacement } from "./check-security-dependencies.mjs";

const require = createRequire(import.meta.url);
const {
  getRootDirs,
} = require("@next/eslint-plugin-next/dist/utils/get-root-dirs.js");

function fixture(run) {
  const root = mkdtempSync(join(tmpdir(), "quirk-lint-glob-"));
  try {
    for (const dir of [
      "alpha/pages",
      "beta/pages",
      ".hidden/pages",
      "space app/pages",
    ]) {
      mkdirSync(join(root, dir), { recursive: true });
    }
    writeFileSync(
      join(root, "alpha/pages/index.tsx"),
      "export default function Page() { return null; }",
    );
    writeFileSync(join(root, "not-a-directory"), "fixture");
    return run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("the installed alias is the actual reviewed replacement package", () => {
  const installed = require("fast-glob/package.json");
  assert.equal(installed.name, "tinyglobby");
  assert.equal(installed.version, "0.2.17");
});

test("the current application does not configure unreviewed custom lint roots", async () => {
  const config = await new ESLint().calculateConfigForFile("src/app/page.tsx");
  assert.equal(
    config.settings?.next?.rootDir,
    undefined,
    "Custom Next lint roots require replacement compatibility review",
  );
});

test("the installed Next helper preserves default and literal directory roots", () => {
  assert.deepEqual(getRootDirs({ cwd: "/default", settings: {} }), [
    "/default",
  ]);
  fixture((root) => {
    const roots = (rootDir) =>
      getRootDirs({ cwd: root, settings: { next: { rootDir } } });
    assert.deepEqual(roots(join(root, "alpha")), [join(root, "alpha")]);
    assert.deepEqual(roots(join(root, "space app")), [join(root, "space app")]);
    assert.deepEqual(roots(join(root, "not-a-directory")), []);
    assert.deepEqual(roots(join(root, "absent")), []);
  });
});

test("glob and array roots preserve directory filtering, braces and hidden defaults", () => {
  fixture((root) => {
    const roots = (rootDir) =>
      getRootDirs({ cwd: root, settings: { next: { rootDir } } });
    assert.deepEqual(
      roots(join(root, "*")).sort(),
      ["alpha", "beta", "space app"].map((p) => join(root, p)).sort(),
    );
    assert.deepEqual(
      roots(join(root, "{alpha,beta}")).sort(),
      ["alpha", "beta"].map((p) => join(root, p)),
    );
    assert.deepEqual(roots([join(root, "beta"), join(root, "alpha"), null]), [
      join(root, "beta"),
      join(root, "alpha"),
    ]);
  });
});

test("relative roots keep their original spelling without recursive expansion", () => {
  const root = mkdtempSync(join(process.cwd(), ".lint-glob-"));
  try {
    mkdirSync(join(root, "alpha/pages"), { recursive: true });
    const rootDir = relative(process.cwd(), join(root, "alpha"));
    assert.deepEqual(
      getRootDirs({ cwd: process.cwd(), settings: { next: { rootDir } } }),
      [rootDir],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("deeply nested patterns complete without the advisory's stack overflow", () => {
  const root = mkdtempSync(join(tmpdir(), "quirk-nested-glob-"));
  try {
    const child = spawnSync(
      "node",
      [
        "-e",
        `
      const { globSync } = require(process.argv[1]);
      const pattern = "{".repeat(4500) + "missing" + "}".repeat(4500);
      globSync(pattern, { onlyDirectories: true, expandDirectories: false });
    `,
        require.resolve("fast-glob"),
      ],
      { cwd: root, timeout: 5000, encoding: "utf8" },
    );
    assert.ifError(child.error);
    assert.equal(child.status, 0, child.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("Next still rejects HTML anchors for routes discovered through custom rootDir", async () => {
  const root = mkdtempSync(join(tmpdir(), "quirk-next-rule-"));
  try {
    mkdirSync(join(root, "pages"));
    writeFileSync(
      join(root, "pages/index.tsx"),
      "export default function Page() { return null; }",
    );
    const eslint = new ESLint({
      overrideConfig: { settings: { next: { rootDir: root } } },
    });
    const [result] = await eslint.lintText(
      'export default function Example() { return <a href="/">Home</a>; }',
      { filePath: "src/lint-glob-fixture.tsx" },
    );
    assert.equal(result.fatalErrorCount, 0);
    assert.ok(
      result.messages.some(
        (m) => m.ruleId === "@next/next/no-html-link-for-pages",
      ),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the committed graph excludes braces and binds the reviewed alias and consumer", async () => {
  const lock = Bun.JSONC.parse(
    await Bun.file(new URL("../bun.lock", import.meta.url)).text(),
  );
  checkLintGlobReplacement(lock.packages);
  for (const change of [
    { braces: ["braces@3.0.3"] },
    { "nested/braces": ["braces@3.0.3"] },
    { disguise: ["braces@3.0.3"] },
    { "fast-glob": ["fast-glob@3.3.1"] },
    {
      "unexpected-consumer": [
        "unexpected-consumer@1.0.0",
        "",
        { dependencies: { "fast-glob": "*" } },
      ],
    },
    {
      "@next/eslint-plugin-next": [
        "@next/eslint-plugin-next@99.0.0",
        "",
        { dependencies: { "fast-glob": "3.3.1" } },
      ],
    },
  ]) {
    assert.throws(() =>
      checkLintGlobReplacement({ ...lock.packages, ...change }),
    );
  }
  const withoutAlias = { ...lock.packages };
  delete withoutAlias["fast-glob"];
  assert.throws(() => checkLintGlobReplacement(withoutAlias));
});
