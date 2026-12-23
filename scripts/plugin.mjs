// Ship exactly the runtime modules allowed in the npm archive.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
const pkg = JSON.parse(readFileSync("package.json", "utf8"))
const dir = "plugins/ruve-lens/skills/lens-report/scripts"
mkdirSync(dir + "/runtime", {recursive:true})
writeFileSync(dir + "/package.json", JSON.stringify({private:true,type:"module",version:pkg.version}, null, 2)+"\n")
for (const path of pkg.files.filter(p => p.startsWith("dist/"))) {
  writeFileSync(dir + "/runtime/" + path.slice(5), readFileSync(path, "utf8").replaceAll("\r\n","\n"))
}
