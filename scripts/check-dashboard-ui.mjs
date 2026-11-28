import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const expression =
  /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|oklch\(|-\[[0-9.]+(px|rem)\]|\b(bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|divide)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/g;

function presentationFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) return presentationFiles(filename);
    return /\.(astro|tsx|ts|jsx|js|css)$/.test(entry.name) ? [filename] : [];
  });
}

function scan(label, source) {
  let count = 0;
  source.split(/\r?\n/).forEach((line, index) => {
    for (const match of line.matchAll(expression)) {
      console.error(`${label}:${index + 1}: use a semantic token instead of ${match[0]}`);
      count++;
    }
  });
  return count;
}

try {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--stdin")) {
    throw new Error("Usage: node scripts/check-dashboard-ui.mjs [--stdin]");
  }
  const files =
    args[0] === "--stdin"
      ? []
      : [
          path.join(root, "src/pages/dashboard.astro"),
          ...presentationFiles(path.join(root, "src/components/dashboard")),
          path.join(root, "src/pages/dev/dashboard-ui.astro"),
        ];
  const count =
    args[0] === "--stdin"
      ? scan("<stdin>", readFileSync(0, "utf8"))
      : files.reduce(
          (total, filename) => total + scan(path.relative(root, filename), readFileSync(filename, "utf8")),
          0,
        );
  if (count) {
    console.error(`Dashboard UI check failed: ${count} hardcoded-value match(es).`);
    process.exitCode = 1;
  } else {
    console.log(
      `Dashboard UI check passed: 0 matches across ${args[0] === "--stdin" ? "stdin" : `${files.length} files`}.`,
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Dashboard UI check could not read its scoped files.");
  process.exitCode = 1;
}
