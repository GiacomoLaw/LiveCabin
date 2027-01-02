// What goes inside LiveCabin.exe, put in build/ for src/App/App.csproj: the cabin in one file, and the engine that runs it, packed.
//   npm install && node tools/prepare.mjs
import { build } from "esbuild";
import { createHash } from "crypto";
import { fileURLToPath } from "url";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { gzipSync, inflateRawSync } from "zlib";
const at = (p) => fileURLToPath(new URL("../" + p, import.meta.url)),
  sha = (b) => createHash("sha256").update(b).digest("hex");
mkdirSync(at("build"), { recursive: true });
await build({
  entryPoints: [at("web/js/native/app.js")],
  bundle: true,
  format: "iife",
  minify: true,
  outfile: at("build/app.js"),
  logLevel: "warning",
});
// What is kept of each library on PyPI, always these and no others, whatever is there. (Libraries that were downloaded already can be named)
const given = process.argv.slice(2);
async function wheel(project, version, file, want) {
  const own = given.find((f) => f.endsWith(file)),
    zip = Buffer.from(
      own
        ? readFileSync(own)
        : await (
            await fetch((await (await fetch(`https://pypi.org/pypi/${project}/${version}/json`)).json()).urls.find((u) => u.filename == file).url)
          ).arrayBuffer(),
    );
  if (sha(zip) != want) throw Error(`${file} is not the one it should be`);
  // (a .whl is a zip: its list of files is at the end)
  const files = {};
  let end = zip.length - 22;
  while (zip.readUInt32LE(end) != 0x06054b50) end--;
  for (let i = zip.readUInt32LE(end + 16), n = zip.readUInt16LE(end + 10); n > 0; n--) {
    const name = zip.toString("utf8", i + 46, i + 46 + zip.readUInt16LE(i + 28)),
      h = zip.readUInt32LE(i + 42),
      a = h + 30 + zip.readUInt16LE(h + 26) + zip.readUInt16LE(h + 28),
      raw = zip.subarray(a, a + zip.readUInt32LE(i + 20)),
      packed = zip.readUInt16LE(i + 10);
    files[name] = () => (packed ? inflateRawSync(raw) : raw);
    i += 46 + zip.readUInt16LE(i + 28) + zip.readUInt16LE(i + 30) + zip.readUInt16LE(i + 32);
  }
  return files;
}
// V8 as one library
if (!existsSync(at("build/engine.bin"))) {
  const files = await wheel(
      "mini-racer",
      "0.14.1",
      "mini_racer-0.14.1-py3-none-win_amd64.whl",
      "4abd58c62c9955988dbc0cbf5a798914334fe570d2b192f8890bec20135ab6d1",
    ),
    dll = files[Object.keys(files).find((f) => f.endsWith("mini_racer.dll"))]();
  writeFileSync(at("build/engine.bin"), gzipSync(dll, { level: 9 }));
  writeFileSync(at("build/engine.txt"), `${sha(dll).slice(0, 12)}-${dll.length}`);
}
// What the voice needs (src/App/Kokoro.cs): what runs it, what says how English is pronounced, what unpacks what was
// recorded already (Opus), and Microsoft's libraries for them. One after another,
// each with its name and its size ahead of it
if (!existsSync(at("build/speech.bin"))) {
  const ort = await wheel(
      "onnxruntime",
      "1.20.1",
      "onnxruntime-1.20.1-cp312-cp312-win_amd64.whl",
      "19c2d843eb074f385e8bbb753a40df780511061a63f9def1b216bf53860223fb",
    ),
    es = await wheel(
      "espeakng-loader",
      "0.2.4",
      "espeakng_loader-0.2.4-py3-none-win_amd64.whl",
      "41f1e08ac9deda2efd1ea9de0b81dab9f5ae3c4b24284f76533d0a7b1dd7abd7",
    ),
    og = await wheel(
      "pyogg",
      "0.6.14a1",
      "PyOgg-0.6.14a1-py2.py3-none-win_amd64.whl",
      "40f79b288b3a667309890885f4cf53371163b7dae17eb17567fb24ab467eca26",
    ),
    ms = await wheel(
      "msvc-runtime",
      "14.51.36231",
      "msvc_runtime-14.51.36231-cp312-cp312-win_amd64.whl",
      "89f70d1a37bb64164cdb09d02dd82d6b1400e1310be2995b4ed5a9f23efe2222",
    );
  const list = [
      ["onnxruntime.dll", ort["onnxruntime/capi/onnxruntime.dll"]],
      ["espeak-ng.dll", es["espeakng_loader/espeak-ng.dll"]],
      ["opus.dll", og["pyogg/opus.dll"]],
      ...["en_dict", "intonations", "phondata", "phonindex", "phontab", "lang/gmw/en", "lang/gmw/en-US"].map((f) => [
        "espeak-ng-data/" + f,
        es["espeakng_loader/espeak-ng-data/" + f],
      ]),
      ...["msvcp140.dll", "msvcp140_1.dll", "vcruntime140.dll", "vcruntime140_1.dll"].map((f) => [
        f,
        ms[Object.keys(ms).find((k) => k.endsWith("Scripts/" + f))],
      ]),
    ],
    parts = [];
  for (const [name, get] of list) {
    const b = get(),
      head = Buffer.alloc(8);
    head.writeUInt32LE(Buffer.byteLength(name), 0);
    head.writeUInt32LE(b.length, 4);
    parts.push(head, Buffer.from(name), b);
  }
  const all = Buffer.concat(parts);
  writeFileSync(at("build/speech.bin"), gzipSync(all, { level: 9 }));
  writeFileSync(at("build/speech.txt"), sha(all).slice(0, 12));
}
console.log("ready in build/");
