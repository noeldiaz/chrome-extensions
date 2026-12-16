import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, renameSync, existsSync } from "node:fs";
import { join } from "node:path";

export async function runTools({ dir, run }) {
  const path = (file) => join(dir, file);
  const write = (file, body) => writeFileSync(path(file), body);
  const read = (file) => readFileSync(path(file), "utf8");
  run(["tools/check-shared.mjs"]);
  write("picker/dialog.js", "outdated");
  assert.match(run(["tools/check-shared.mjs"], 1).stderr, /picker\/dialog/);
  run(["tools/sync-shared.mjs"]);
  run(["tools/check-shared.mjs"]);

  // Stub child executables, keeping the actual packager and file operations.
  // The uninstrumented release gate separately runs the actual compiler.
  write(
    "children.cjs",
    `
    const cp=require("node:child_process"), fs=require("node:fs");
    const real=cp.execFileSync;
    cp.execFileSync=function(exe,args,options){
      if(exe==="npm") return Buffer.alloc(0);
      if(exe.endsWith("Google Chrome")){
        const out=args.find(x=>x.startsWith("--screenshot=")).slice(13);
        fs.copyFileSync(args.at(-1).slice(7),out+".html");return;
      }
      return real(exe,args,options);
    };
    require("node:module").syncBuiltinESMExports();`,
  );
  const cli = (file, args = [], status = 0) => run(["--require", "./children.cjs", file, ...args], status);
  const build = (args, status) => cli("build.mjs", args, status);
  build(["invalid"], 1);
  build(["chrome", "unknown"], 1);
  build([]);
  build(["all"]);
  for (const target of ["chrome", "edge", "safari", "firefox"]) {
    const root = "dist/" + target + "/";
    assert.ok(existsSync(path(root + "blocker/schema.json")));
    assert.equal(existsSync(path(root + "timer/offscreen.js")), ["chrome", "edge"].includes(target));
    assert.equal(existsSync(path(root + "blocker/scripts")), false);
    assert.equal(JSON.parse(read(root + "refresher/manifest.json")).manifest_version, 3);
  }
  const file = "refresher/package.json",
    pkg = read(file);
  write(file, JSON.stringify({ ...JSON.parse(pkg), version: "0" }));
  assert.match(build(["chrome", "refresher"], 1).stderr, /Version drift/);
  write(file, pkg);
  const mf = "refresher/manifest.json",
    manifest = read(mf);
  const legacy = JSON.parse(manifest);
  delete legacy.permissions;
  delete legacy.background.type;
  write(mf, JSON.stringify(legacy));
  build(["firefox", "refresher"]);
  assert.deepEqual(JSON.parse(read("dist/firefox/refresher/manifest.json")).background, {
    scripts: ["background.js"],
  });
  write(mf, JSON.stringify({ ...JSON.parse(manifest), icons: { 16: "../out" } }));
  assert.match(build(["chrome", "refresher"], 1).stderr, /Invalid path/);
  write(mf, manifest);
  const popup = "refresher/popup.js",
    source = read(popup);
  write(popup, source + '\nimport "./missing.js";');
  assert.match(build(["chrome", "refresher"], 1).stderr, /Missing runtime dependency/);
  write(popup, source);
  renameSync(path(popup), path(popup + ".saved"));
  mkdirSync(path(popup));
  assert.match(build(["chrome", "refresher"], 1).stderr, /Expected regular file/);
  assert.equal(read("dist/chrome/refresher/popup.js"), source);

  const shoot = (args, status) => cli("tools/shoot-store.mjs", args, status);
  shoot([], 1);
  shoot(["unknown"], 1);
  mkdirSync(path("refresher/screenshots"), { recursive: true });
  shoot(["refresher"], 1);
  for (const stem of ["01", "99"])
    copyFileSync(path("refresher/icons/icon128.png"), path("refresher/screenshots/" + stem + ".png"));
  for (const mode of [[], ["tile"], ["marquee"]]) shoot(["refresher", ...mode]);
  assert.match(read("refresher/store/screenshots/01.png.html"), /Auto-refresh/);
  for (const output of ["marquee", "promo-tile"])
    assert.match(read("refresher/store/" + output + ".png.html"), /Refresher/);
  console.log("packaging, shared drift and asset templates passed");
}

export function generators({ dir, run, includes }) {
  if (includes("blocker")) {
    const input = [
      "private",
      "// ===BEGIN ICANN DOMAINS===",
      "",
      "// comment",
      "com",
      "!city.test",
      "é.test",
      "// ===END ICANN DOMAINS===",
      "skip",
    ];
    run([
      "--input-type=module",
      "-e",
      `globalThis.fetch=async()=>new Response(${JSON.stringify(input.join("\n"))});await import("./blocker/scripts/gen-psl.mjs")`,
    ]);
    const output = readFileSync(join(dir, "blocker/psl-data.js"), "utf8");
    assert.match(output, /city.test/);
    assert.match(output, /xn--/);
    assert.doesNotMatch(output, /private|skip/);
  }
  if (includes("picker")) {
    const dest = join(dir, "picker");
    // Move the temporary symlink itself, never write to the installed package.
    renameSync(join(dest, "node_modules"), join(dest, "original-modules"));
    const tw = join(dest, "node_modules/tailwindcss");
    mkdirSync(tw, { recursive: true });
    writeFileSync(join(tw, "package.json"), '{"version":"fixture"}');
    writeFileSync(
      join(tw, "theme.css"),
      "--color-red:#f00;--color-red:#fff;--color-black:#000000;--color-white:oklch(100% 0 180);--color-grey:oklch(0 0);",
    );
    run(["picker/scripts/gen-palette.mjs"]);
    const output = readFileSync(join(dest, "palette.js"), "utf8");
    assert.match(output, /#ff0000/);
    assert.equal((output.match(/"hex"/g) || []).length, 4);
  }
}
