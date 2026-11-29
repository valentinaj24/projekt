import { readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = realpathSync(fileURLToPath(new URL("../../", import.meta.url)));
const summaryHeader = "Success. Updated the following files:";
const sourceFile = /^(frontend|backend)\/.+\.(?:[cm]?js|jsx|[cm]?ts|tsx)$/i;
const ignored = /(?:^|\/)(?:node_modules|\.next|generated|coverage|dist|next-env\.d\.ts|\.env(?:\.[^/]*)?)(?:\/|$)|\.generated\.[^/]+$/i;

function report(systemMessage, details) {
  console.log(JSON.stringify({
    systemMessage,
    hookSpecificOutput: {
      hookEventName: "PostToolUse",
      additionalContext: [systemMessage, details].filter(Boolean).join("\n")
    }
  }));
}

function changedFiles(response, cwd) {
  const lines = response.split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => line.trim() === summaryHeader);

  if (headerIndex === -1) {
    throw new Error("V tool_response manjka povzetek sprememb apply_patch.");
  }

  const files = new Set();

  for (const line of lines.slice(headerIndex + 1)) {
    const entry = /^[AMD] (.+)$/.exec(line);
    if (!entry) break;
    if (line.startsWith("D ")) continue;

    const file = resolve(cwd, entry[1]);
    const name = relative(root, file).replaceAll("\\", "/");

    if (!sourceFile.test(name) || ignored.test(name)) continue;
    if (!statSync(file, { throwIfNoEntry: false })?.isFile()) continue;

    const canonicalFile = realpathSync(file);
    if (relative(file, canonicalFile) !== "") continue;

    files.add(canonicalFile);
  }

  return [...files];
}


try {
  const event = JSON.parse(readFileSync(0, "utf8"));

  if (event.hook_event_name === "PostToolUse" && event.tool_name === "apply_patch") {

    if (typeof event.tool_response !== "string") {
      throw new Error("Pričakovan je besedilni tool_response.");
    }
    if (typeof event.cwd !== "string" || !isAbsolute(event.cwd)) {
      throw new Error("Pričakovana je absolutna pot v cwd.");
    }

    const files = changedFiles(event.tool_response, event.cwd);

    if (files.length === 0) {
      report(`ESLint: ni datotek za preverjanje.`);
    } else {
      const { ESLint } = await import("eslint");
      const eslint = new ESLint({
        cwd: root,
        globInputPaths: false,
        warnIgnored: false
      });
      const results = await eslint.lintFiles(files);

      if (results.length === 0) {
        report(`ESLint: vse izbrane datoteke so prezrte.`);
      } else {
        const errors = results.reduce((sum, result) => sum + result.errorCount, 0);
        const warnings = results.reduce((sum, result) => sum + result.warningCount, 0);
        const formatter = await eslint.loadFormatter("stylish");

        report(
          `ESLint – datoteke ${results.length}, napake ${errors}, opozorila ${warnings}.`,
          formatter.format(results).trim()
        );
      }
    }
  }
} catch (error) {
  report(`Preverjanje ESLint ni uspelo. ${error.message}`);
}