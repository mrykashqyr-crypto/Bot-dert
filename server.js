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
  if (liveLogs.length > 20000) {
    liveLogs = liveLogs.slice(-20000);
  }
}

// عرض ملف index.html الموجود في الجذر مباشرة
app.get("/", (_, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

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

  liveLogs = "تم استلام الملفات، جاري تثبيت الحزم وتشغيل البوت...\n";

  // تثبيت حزم البوت تلقائياً ثم تشغيله
  const installProc = spawn("npm", ["install"], { cwd: BOT_DIR, env });

  installProc.stdout.on("data", (d) => appendLog(d.toString()));
  installProc.stderr.on("data", (d) => appendLog(d.toString()));

  installProc.on("close", (code) => {
    if (code !== 0) {
      appendLog(`\n❌ فشل تثبيت الحزم برمز: ${code}\n`);
      return;
    }
    appendLog("\n✅ اكتمل التثبيت، جاري تشغيل node index.js...\n");
    botProcess = spawn("node", ["index.js"], { cwd: BOT_DIR, env });

    botProcess.stdout.on("data", (d) => appendLog(d.toString()));
    botProcess.stderr.on("data", (d) => appendLog(d.toString()));
    botProcess.on("close", (botCode) => appendLog(`\nتوقف البوت برمز: ${botCode}\n`));
  });

  res.json({ ok: true, message: "تم استلام الملفات، راقب السجل بالأسفل." });
});

app.get("/api/logs", (_, res) => {
  res.type("text/plain").send(liveLogs);
});

app.listen(PORT, () => console.log(`Hosting panel running on ${PORT}`));
