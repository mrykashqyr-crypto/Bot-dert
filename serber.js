const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const app = express();
const PORT = process.env.PORT || 3000;

const BOT_DIR = path.join(__dirname, "hosted_bot");
fs.mkdirSync(BOT_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, BOT_DIR),
  filename: (_, file, cb) => cb(null, file.originalname)
});
const upload = multer({ storage });

let botProcess = null;
let liveLogs = "";

function appendLog(line) {
  liveLogs += line;
  if (liveLogs.length > 15000) {
    liveLogs = liveLogs.slice(-15000);
  }
}

app.use(express.static(path.join(__dirname, "public")));

app.post("/api/deploy", upload.array("botFiles", 10), (req, res) => {
  if (botProcess) {
    botProcess.kill();
    botProcess = null;
  }

  const env = {
    ...process.env,
    OWNER_NUMBER: req.body.ownerNumber || "",
    PAIRING_PHONE: req.body.pairingPhone || ""
  };

  liveLogs = "تم استلام الملفات، جاري تشغيل node index.js...\n";
  botProcess = spawn("node", ["index.js"], { cwd: BOT_DIR, env });

  botProcess.stdout.on("data", (d) => appendLog(d.toString()));
  botProcess.stderr.on("data", (d) => appendLog(d.toString()));
  botProcess.on("close", (code) => appendLog(`\nتوقف البوت برمز: ${code}\n`));

  res.json({ ok: true, message: "تم بدء تشغيل البوت، راقب السجل للربط." });
});

app.get("/api/logs", (_, res) => {
  res.type("text/plain").send(liveLogs);
});

app.listen(PORT, () => console.log(`Hosting panel running on ${PORT}`));
