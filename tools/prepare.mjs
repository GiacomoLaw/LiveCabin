// What goes inside LiveCabin.exe, put in build/ for src/App/App.csproj: the cabin in one file, and the engine that runs it, packed.
//   npm install && node tools/prepare.mjs
import { build } from "esbuild"; import { createHash } from "crypto"; import { fileURLToPath } from "url"; import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs"; import { gzipSync, inflateRawSync } from "zlib";
const at = (p) => fileURLToPath(new URL("../" + p, import.meta.url)), sha = (b) => createHash("sha256").update(b).digest("hex");
mkdirSync(at("build"), { recursive: true });
await build({ entryPoints: [at("web/js/native/app.js")], bundle: true, format: "iife", minify: true, outfile: at("build/app.js"), logLevel: "warning" });
// V8 as one library, from https://pypi.org/project/mini-racer. Always this one, whatever is there
const NAME = "mini_racer-0.14.1-py3-none-win_amd64.whl", SHA = "4abd58c62c9955988dbc0cbf5a798914334fe570d2b192f8890bec20135ab6d1";
if (!existsSync(at("build/engine.bin"))) {
  const from = process.argv[2], list = from ? null : await (await fetch("https://pypi.org/pypi/mini-racer/0.14.1/json")).json(), zip = Buffer.from(from ? readFileSync(from) : await (await fetch(list.urls.find((u) => u.filename == NAME).url)).arrayBuffer());
  if (sha(zip) != SHA) throw Error("The engine is not the one it should be");
  // (a .whl is a zip: its list of files is at the end)
  let end = zip.length - 22; while (zip.readUInt32LE(end) != 0x06054b50) end--;
  for (let i = zip.readUInt32LE(end + 16), n = zip.readUInt16LE(end + 10); n > 0; n--) {
    const name = zip.toString("utf8", i + 46, i + 46 + zip.readUInt16LE(i + 28));
    if (name.endsWith("mini_racer.dll")) { const h = zip.readUInt32LE(i + 42), a = h + 30 + zip.readUInt16LE(h + 26) + zip.readUInt16LE(h + 28), raw = zip.subarray(a, a + zip.readUInt32LE(i + 20)), dll = zip.readUInt16LE(i + 10) ? inflateRawSync(raw) : raw; writeFileSync(at("build/engine.bin"), gzipSync(dll, { level: 9 })); writeFileSync(at("build/engine.txt"), `${sha(dll).slice(0, 12)}-${dll.length}`); }
    i += 46 + zip.readUInt16LE(i + 28) + zip.readUInt16LE(i + 30) + zip.readUInt16LE(i + 32);
  }
}
console.log("ready in build/");
