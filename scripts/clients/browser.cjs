// Test-only preload in the isolated client environment. Intercept only the
// bundled launcher's browser handoff, never client tools or report creation.
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
if (process.argv[1] && path.basename(process.argv[1]) === 'report.mjs') {
  const assert = require('node:assert/strict')
  const home = process.env.LENS_TEST_HOME
  const expected = path.join(home,'local marketplace','plugins','ruve-lens','skills','lens-report','scripts','report.mjs')
  assert.equal(fs.realpathSync(process.argv[1]),fs.realpathSync(expected))
  assert.equal(process.argv.length, 2)
  const child = require('node:child_process')
  child.spawn = (command, args) => {
    const windows = process.platform === 'win32'
    assert.equal(command, windows ? 'rundll32.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open')
    if (windows) assert.equal(args[0], 'url.dll,FileProtocolHandler')
    const url = args.at(-1)
    assert.ok(url.startsWith(pathToFileURL(home).href + '/'))
    fs.writeFileSync(path.join(home,'opened'),url,{flag:'wx'})
    return { on(){}, unref(){} }
  }
  require('node:module').syncBuiltinESMExports()
}
