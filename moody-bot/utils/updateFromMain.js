const { spawn } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

function runGit(args, { cwd, input } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn("git", args, { cwd, windowsHide: true });
    const stdout = [];
    const stderr = [];

    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        const message = Buffer.concat(stderr).toString("utf8").trim();
        reject(new Error(message || `git ${args[0]} exited with code ${code}`));
        return;
      }

      resolve(Buffer.concat(stdout));
    });

    child.stdin.end(input);
  });
}

async function updateFromMain(botRoot) {
  const rootOutput = await runGit(["rev-parse", "--show-toplevel"], {
    cwd: botRoot,
  });
  const repositoryRoot = path.resolve(rootOutput.toString("utf8").trim());
  const relativeBotPath = path.relative(repositoryRoot, botRoot);

  if (
    path.isAbsolute(relativeBotPath) ||
    relativeBotPath === ".." ||
    relativeBotPath.startsWith(`..${path.sep}`)
  ) {
    throw new Error("La carpeta del bot está fuera del repositorio Git.");
  }

  const botPathspec = relativeBotPath
    ? relativeBotPath.split(path.sep).join("/")
    : ".";

  await runGit(
    ["fetch", "origin", "+refs/heads/main:refs/remotes/origin/main"],
    { cwd: repositoryRoot },
  );

  const remoteCommit = (
    await runGit(["rev-parse", "origin/main"], { cwd: repositoryRoot })
  )
    .toString("utf8")
    .trim();
  const repositoryId = crypto
    .createHash("sha256")
    .update(repositoryRoot.toLowerCase())
    .digest("hex");
  const markerPath = path.join(os.tmpdir(), `moody-main-${repositoryId}.txt`);
  let lastAppliedCommit = "";

  try {
    const markerValue = fs.readFileSync(markerPath, "utf8").trim();
    if (/^[0-9a-f]{40,64}$/i.test(markerValue)) {
      lastAppliedCommit = markerValue;
    }
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }

  if (lastAppliedCommit === remoteCommit) {
    return { updated: false, fileCount: 0 };
  }

  const remoteFiles = await runGit(
    [
      "ls-tree",
      "-r",
      "-z",
      "--name-only",
      "origin/main",
      "--",
      botPathspec,
    ],
    { cwd: repositoryRoot },
  );
  const remotePaths = remoteFiles.toString("utf8").split("\0").filter(Boolean);

  if (remotePaths.length === 0) {
    throw new Error("No se encontraron archivos del bot en origin/main.");
  }

  const changedFiles = lastAppliedCommit
    ? await runGit(
        [
          "diff",
          "--name-only",
          "-z",
          lastAppliedCommit,
          "origin/main",
          "--",
          botPathspec,
        ],
        { cwd: repositoryRoot },
      )
    : remoteFiles;
  const remotePathSet = new Set(remotePaths);
  const filesToRestore = changedFiles
    .toString("utf8")
    .split("\0")
    .filter((file) => remotePathSet.has(file));

  if (filesToRestore.length === 0) {
    fs.writeFileSync(markerPath, remoteCommit, "utf8");
    return { updated: false, fileCount: 0 };
  }

  const pathspecs = Buffer.from(
    filesToRestore.map((file) => `${file}\0`).join(""),
    "utf8",
  );
  await runGit(
    [
      "restore",
      "--source=origin/main",
      "--worktree",
      "--pathspec-from-file=-",
      "--pathspec-file-nul",
    ],
    { cwd: repositoryRoot, input: pathspecs },
  );
  fs.writeFileSync(markerPath, remoteCommit, "utf8");

  return { updated: true, fileCount: filesToRestore.length };
}

module.exports = updateFromMain;
