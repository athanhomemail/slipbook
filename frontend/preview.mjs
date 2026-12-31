import { build } from "vite";
import { writeFile } from "node:fs/promises";
const { output } = await build({
  root: "frontend",
  mode: "previewfile",
  build: { write: false, assetsInlineLimit: 100000, cssCodeSplit: false },
});
const css = output.find((x) => x.fileName.endsWith(".css")).source;
const js = output.find((x) => x.type === "chunk").code;
await writeFile(
  "SlipBook-demo.html",
  '<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>SlipBook Demo</title><style>' +
    css +
    '</style><div id="root"></div><script type="module">' +
    js.replaceAll("</script", "<\\/script") +
    "</script></html>",
);
