import { build } from "esbuild";
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
const out = "out";
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
await cp("public",out,{recursive:true});
await cp("standalone/index.html",out + "/index.html");
await cp("app/globals.css",out + "/studio.css");
await build({entryPoints:["standalone/main.tsx"],bundle:true,minify:true,outfile:out+"/studio.js",platform:"browser",format:"esm",jsx:"automatic",define:{
  "process.env.NODE_ENV":'"production"', "__HAS_STUDIO__":JSON.stringify(!!process.env.NUMBERSENSE_API_ORIGIN)
}});
await writeFile(out+"/_redirects","/login /index.html 200\n/guest /index.html 200\n");
