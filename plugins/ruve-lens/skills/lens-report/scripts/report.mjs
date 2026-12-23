// Fixed entry point. Never forward skill arguments or resolve a project executable.
if (Number(process.versions.node.split(".")[0]) < 22) {
  console.error("Lens requires Node.js 22 or newer.")
  process.exitCode = 1
} else if (process.argv.length !== 2) {
  console.error("Run lens-report without arguments.")
  process.exitCode = 1
} else {
  process.argv.push("--quiet")
  import("./runtime/cli.js").catch(() => {
    console.error("Cannot load bundled Lens. Update or reinstall the plugin.")
    process.exitCode = 1
  })
}
