import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
// Only opened for HTML just created by this process. No shell or log values.
export function openReport(path, quiet = false) {
    const url = pathToFileURL(path).href;
    const windows = process.platform === "win32";
    const command = windows ? "rundll32.exe" : process.platform === "darwin" ? "open" : "xdg-open";
    const child = spawn(command, windows ? ["url.dll,FileProtocolHandler", url] : [url], { stdio: "ignore", detached: true });
    child.on("error", () => {
        if (quiet)
            process.exitCode = 1;
        console.error(quiet ? "Could not open a browser. Run ruve-lens in a private terminal." :
            "Could not open a browser. Open the report path above.");
    });
    child.unref();
}
