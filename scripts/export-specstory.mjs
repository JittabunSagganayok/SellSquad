import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir, platform } from "node:os";
import { dirname, resolve } from "node:path";

const root = process.cwd();
const historyDir = resolve(root, ".specstory/history");
mkdirSync(historyDir, { recursive: true });

const home = homedir();
const homeForward = home.replace(/\\/g, "/");
const homeEncodedLower = encodeURIComponent(homeForward)
  .replace(/%2F/gi, "/")
  .toLowerCase();

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Scrub API keys, secrets, tokens, and personal OS home paths before committing to Git.
 */
function sanitizeMarkdown(input) {
  if (!input) return "";
  let out = input;

  // Neutralize local machine username / home directory paths (Windows + macOS + Linux + file:// URLs)
  const homePatterns = [
    new RegExp(escapeRegExp(home), "gi"),
    new RegExp(escapeRegExp(homeForward), "gi"),
    new RegExp(
      `file:///${escapeRegExp(homeForward.replace(/^([A-Za-z]):/, "$1%3A"))}`,
      "gi",
    ),
    new RegExp(`file:///${escapeRegExp(homeEncodedLower)}`, "gi"),
  ];
  out = out.replace(homePatterns[0], "~");
  out = out.replace(homePatterns[1], "~");
  out = out.replace(homePatterns[2], "file:///~");
  out = out.replace(homePatterns[3], "file:///~");

  // Redact common secret / API key formats (mirrors SpecStory secret redaction)
  const secretPatterns = [
    /\bsk_(?:live|test)_[0-9a-zA-Z]{16,}\b/g,
    /\brk_(?:live|test)_[0-9a-zA-Z]{16,}\b/g,
    /\bwhsec_[0-9a-zA-Z]{16,}\b/g,
    /\bsk-proj-[0-9a-zA-Z_-]{20,}\b/g,
    /\bAIza[0-9A-Za-z_-]{30,}\b/g,
    /\bgh[pousr]_[0-9A-Za-z]{30,}\b/g,
    /\bgithub_pat_[0-9A-Za-z_]{30,}\b/g,
    /\bxox[baprs]-[0-9A-Za-z-]{16,}\b/g,
    /\bDOTENV_PRIVATE_KEY(?:_[A-Z0-9]+)?\s*=\s*["']?[0-9a-fA-F]{32,}["']?/g,
    /\bpostgres(?:ql)?:\/\/[^\s"'`<>]+/gi,
    /\beyJ[0-9A-Za-z_-]{20,}\.[0-9A-Za-z_-]{20,}\.[0-9A-Za-z_-]{20,}\b/g,
  ];
  for (const re of secretPatterns) {
    out = out.replace(re, "[REDACTED_SECRET]");
  }
  return out;
}

function formatLocalTimestamp(isoStr) {
  const d = isoStr ? new Date(isoStr) : new Date();
  if (Number.isNaN(d.getTime())) {
    return { filePrefix: "unknown-date", display: String(isoStr || "") };
  }
  // Convert to Thailand / local machine offset (+07:00 or local timezone)
  const pad = (n) => String(n).padStart(2, "0");
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const mins = pad(d.getMinutes());
  const secs = pad(d.getSeconds());
  const tzMin = -d.getTimezoneOffset();
  const tzSign = tzMin >= 0 ? "+" : "-";
  const tzH = pad(Math.floor(Math.abs(tzMin) / 60));
  const tzM = pad(Math.abs(tzMin) % 60);

  return {
    filePrefix: `${year}-${month}-${day}_${hours}-${mins}-${secs}`,
    display: `${year}-${month}-${day} ${hours}:${mins}:${secs} (${tzSign}${tzH}:${tzM})`,
  };
}

function extractUserRequest(rawContent) {
  if (!rawContent) return "";
  const match = rawContent.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/i);
  if (match) return match[1].trim();
  // Ignore pure system context checkpoint summaries
  if (rawContent.includes("<CONTEXT_SUMMARY>")) return "";
  return rawContent
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, "")
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/gi, "")
    .trim();
}

function parseQuestionsArg(rawQuestions) {
  if (!rawQuestions) return [];
  try {
    const parsed =
      typeof rawQuestions === "string" ? JSON.parse(rawQuestions) : rawQuestions;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function summarizeToolCall(tc) {
  const name = tc?.name || "tool";
  const args = tc?.args || {};
  const cleanStr = (v) =>
    typeof v === "string" ? v.replace(/^"|"$/g, "") : "";

  if (name === "read_file" || name === "write_file" || name === "edit_file") {
    const p = cleanStr(args.Path).split(/[\\/]/).slice(-2).join("/");
    return `\`${name}\` → \`${p || "file"}\``;
  }
  if (name === "run_command") {
    const summary = cleanStr(args.toolSummary) || cleanStr(args.CommandLine).slice(0, 60);
    return `\`run_command\` — ${summary}`;
  }
  if (name === "invoke_subagent") {
    return `\`invoke_subagent\` (${cleanStr(args.TypeName)}: ${cleanStr(args.Role)})`;
  }
  if (name === "search_web") {
    return `\`search_web\` — "${cleanStr(args.query)}"`;
  }
  if (name === "update_focus" || name === "update_steps") {
    return null; // UI status updates — omit noise
  }
  return `\`${name}\``;
}

// ---------------------------------------------------------------------------
// Phase 1: Run official SpecStory CLI (`specstory sync`) for CLI/IDE providers
// (Claude Code, Cursor, Antigravity CLI, Gemini CLI, Copilot, Codex)
// ---------------------------------------------------------------------------
const specstoryBin = resolve(
  root,
  "references/bin/specstory",
  platform() === "win32" ? "specstory.exe" : "specstory",
);

if (existsSync(specstoryBin)) {
  console.log("📝 Running SpecStory CLI sync for terminal/IDE coding agents...");
  const candidateDirs = [root, dirname(root)];
  for (const cwdDir of candidateDirs) {
    spawnSync(
      specstoryBin,
      [
        "sync",
        "--no-cloud-sync",
        "--no-usage-analytics",
        "--no-version-check",
        "--local-time-zone",
        "--output-dir",
        historyDir,
      ],
      { cwd: cwdDir, stdio: "pipe" },
    );
  }
} else {
  console.log(
    "ℹ️ SpecStory CLI binary not found yet (run `npx pnpm@10 setup:machine` to download).",
  );
}

// ---------------------------------------------------------------------------
// Phase 2: Export Antigravity Desktop (`~/.gemini/antigravity/brain/*`) chats
// associated with SellSquad into SpecStory Markdown (`.specstory/history/*.md`)
// ---------------------------------------------------------------------------
const brainRoot = resolve(home, ".gemini/antigravity/brain");
const cliArgs = process.argv.slice(2);
const explicitConvIdx = cliArgs.indexOf("--conv");
const explicitConvId =
  explicitConvIdx !== -1 && cliArgs[explicitConvIdx + 1]
    ? cliArgs[explicitConvIdx + 1]
    : null;

let exportedCount = 0;

if (existsSync(brainRoot)) {
  const entries = readdirSync(brainRoot, { withFileTypes: true }).filter((d) =>
    d.isDirectory(),
  );

  for (const dirEntry of entries) {
    const convId = dirEntry.name;
    if (explicitConvId && convId !== explicitConvId) continue;

    const fullLog = resolve(
      brainRoot,
      convId,
      ".system_generated/logs/transcript_full.jsonl",
    );
    const compactLog = resolve(
      brainRoot,
      convId,
      ".system_generated/logs/transcript.jsonl",
    );
    const logPath = existsSync(fullLog)
      ? fullLog
      : existsSync(compactLog)
        ? compactLog
        : null;
    if (!logPath) continue;

    const rawText = readFileSync(logPath, "utf8");

    // Only export genuine user conversations relevant to SellSquad (skip subagent internal logs & unrelated projects)
    const isMainUserChat = rawText.includes('"source":"USER_EXPLICIT"');
    const isSellSquadProject =
      explicitConvId === convId ||
      rawText.includes("SellSquad") ||
      rawText.includes("SellSquadAi");

    if (!isMainUserChat || !isSellSquadProject) continue;

    const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const events = [];
    for (const line of lines) {
      try {
        events.push(JSON.parse(line));
      } catch {
        // Ignore malformed partial trailing line if written mid-stream
      }
    }
    if (events.length === 0) continue;

    const firstTs = formatLocalTimestamp(events[0]?.created_at);
    const lastTs = formatLocalTimestamp(events[events.length - 1]?.created_at);
    const shortId = convId.slice(0, 8);

    const mdSections = [];
    mdSections.push("<!-- Generated by SpecStory + Antigravity Sync -->\n");
    mdSections.push(
      `# SellSquad — Antigravity Session (\`${shortId}\`)\n`,
    );
    mdSections.push(
      `_**Session ID:** \`${convId}\`_  \n_**Agent:** Antigravity Desktop_  \n_**Started:** ${firstTs.display} · **Last Synced:** ${lastTs.display}_\n`,
    );
    mdSections.push("---\n");

    let pendingToolSummaries = [];
    let lastPlannerAskedQuestion = false;

    const flushPendingTools = () => {
      if (pendingToolSummaries.length === 0) return "";
      const unique = [...new Set(pendingToolSummaries)];
      pendingToolSummaries = [];
      const items = unique.map((s) => `- ${s}`).join("\n");
      return `<details>\n<summary>🛠️ Tool actions (${unique.length})</summary>\n\n${items}\n\n</details>\n\n`;
    };

    for (const ev of events) {
      if (ev.type === "USER_INPUT" && ev.source === "USER_EXPLICIT") {
        const userText = extractUserRequest(ev.content);
        if (!userText) continue;

        // If tools ran without a visible planner text before next user input, flush them
        if (pendingToolSummaries.length > 0) {
          mdSections.push(`_**Agent (Antigravity)**_\n\n${flushPendingTools()}---\n`);
        }

        const ts = formatLocalTimestamp(ev.created_at).display;
        mdSections.push(
          `_**User**_ _(${ts})_\n\n${sanitizeMarkdown(userText)}\n\n---\n`,
        );
        lastPlannerAskedQuestion = false;
      } else if (ev.type === "PLANNER_RESPONSE") {
        const toolCalls = Array.isArray(ev.tool_calls) ? ev.tool_calls : [];
        let askedQuestionsMd = "";
        lastPlannerAskedQuestion = false;

        for (const tc of toolCalls) {
          if (tc.name === "ask_question") {
            lastPlannerAskedQuestion = true;
            const qs = parseQuestionsArg(tc.args?.questions);
            if (qs.length > 0) {
              const formattedQs = qs
                .map((q, idx) => {
                  const opts = Array.isArray(q.options)
                    ? q.options.map((o) => `  - ${o}`).join("\n")
                    : "";
                  return `${idx + 1}. **${q.question}**\n${opts}`;
                })
                .join("\n");
              askedQuestionsMd = `\n\n**Questions asked:**\n${formattedQs}`;
            }
          } else {
            const summary = summarizeToolCall(tc);
            if (summary) pendingToolSummaries.push(summary);
          }
        }

        const visibleContent = (ev.content || "").trim();
        if (visibleContent || askedQuestionsMd) {
          const ts = formatLocalTimestamp(ev.created_at).display;
          const modelLabel = ev.model ? ` · \`${ev.model}\`` : "";
          const toolsBlock = flushPendingTools();
          const body = sanitizeMarkdown(`${visibleContent}${askedQuestionsMd}`.trim());
          mdSections.push(
            `_**Agent (Antigravity${modelLabel})**_ _(${ts})_\n\n${toolsBlock}${body}\n\n---\n`,
          );
        }
      } else if (ev.type === "GENERIC" && lastPlannerAskedQuestion) {
        // Capture user's multiple-choice answers from ask_question tool output (A1: ..., A2: ...)
        const raw = ev.content || "";
        const answerLines = raw
          .split(/\r?\n/)
          .filter((line) => /^A\d+:\s*.+/.test(line.trim()));
        if (answerLines.length > 0) {
          const ts = formatLocalTimestamp(ev.created_at).display;
          const formattedAnswers = answerLines
            .map((a) => `- ${sanitizeMarkdown(a.trim())}`)
            .join("\n");
          mdSections.push(
            `_**User (Selected Options)**_ _(${ts})_\n\n${formattedAnswers}\n\n---\n`,
          );
          lastPlannerAskedQuestion = false;
        }
      }
    }

    if (pendingToolSummaries.length > 0) {
      mdSections.push(`_**Agent (Antigravity)**_\n\n${flushPendingTools()}---\n`);
    }

    const outFilename = `${firstTs.filePrefix}-antigravity-${shortId}.md`;
    const outPath = resolve(historyDir, outFilename);
    writeFileSync(outPath, mdSections.join("\n"), "utf8");
    exportedCount++;
    console.log(`✓ Exported Antigravity session -> .specstory/history/${outFilename}`);
  }
}

// Write a concise README inside .specstory/history/ so Machine 2 knows how to resume seamlessly
const readmePath = resolve(historyDir, "README.md");
const readmeContent = `# 📜 SpecStory Chat History (Cross-Machine AI Sync)

โฟลเดอร์นี้เก็บประวัติแชทการออกแบบและพัฒนา **SellSquad** ในรูปแบบ Markdown มาตรฐานของ **SpecStory** (ผ่านการกรอง API Keys / Secrets และตัดชื่อ User เครื่องออกอัตโนมัติแล้ว) เพื่อซิงค์ผ่าน Git ข้ามเครื่อง

## วิธีใช้งานเมื่อสลับไปทำอีกเครื่อง (Machine 2)

1. ดึงโค้ดและประวัติแชทล่าสุดลงเครื่อง:
   \`\`\`bash
   npx --yes pnpm@10 sync:load
   \`\`\`
2. เปิดแชทใหม่บน **Antigravity** (หรือ Claude Code / Cursor) แล้วพิมพ์สั่ง AI สั้นๆ ว่า:
   > *"อ่าน \`AGENTS.md\` และไฟล์ล่าสุดใน \`.specstory/history/\` เพื่อเข้าใจบริบทโปรเจกต์ล่าสุด แล้วลุยงานต่อได้เลย"*
3. เมื่อทำงานบนเครื่องนั้นเสร็จ ก่อนสลับกลับ ให้รัน:
   \`\`\`bash
   npx --yes pnpm@10 sync:save "สรุปสิ่งที่ทำเพิ่ม"
   \`\`\`
   *(คำสั่ง \`sync:save\` จะรัน \`export-specstory.mjs\` แปลงแชทล่าสุดเป็น Markdown ลงโฟลเดอร์นี้อัตโนมัติก่อน Push ขึ้น GitHub)*
`;
writeFileSync(readmePath, readmeContent, "utf8");

console.log(
  `✅ SpecStory Markdown export complete (${exportedCount} Antigravity session(s) synced to .specstory/history/).`,
);
