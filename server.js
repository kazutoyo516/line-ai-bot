import express from "express";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();
const app = express();
app.use(express.json());

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const LINE_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;

const dangerWords = ["クレーム", "裁判", "契約", "審査", "怒", "苦情"];

function isDanger(text) {
  return dangerWords.some(word => text.includes(word));
}

async function askAI(userMessage) {
  const res = await axios.post(
    "https://api.openai.com/v1/chat/completions",
    {
      model: "gpt-4.1-mini",
      messages: [
        { role: "system", content: "あなたは不動産会社のLINE営業担当。丁寧で短く返信してください。" },
        { role: "user", content: userMessage }
      ]
    },
    { headers: { Authorization: `Bearer ${OPENAI_API_KEY}` } }
  );

  return res.data.choices[0].message.content;
}

async function replyToLine(replyToken, text) {
  await axios.post(
    "https://api.line.me/v2/bot/message/reply",
    {
      replyToken: replyToken,
      messages: [{ type: "text", text }]
    },
    { headers: { Authorization: `Bearer ${LINE_TOKEN}` } }
  );
}

app.post("/webhook", async (req, res) => {
  const event = req.body.events[0];
  if (!event || event.type !== "message") return res.sendStatus(200);

  const userMessage = event.message.text;
  const replyToken = event.replyToken;

  if (isDanger(userMessage)) {
    await replyToLine(replyToken, "担当者が営業時間内にご連絡いたします。");
    return res.sendStatus(200);
  }

  const aiReply = await askAI(userMessage);
  await replyToLine(replyToken, aiReply);

  res.sendStatus(200);
});

app.listen(3000, () => console.log("Server running"));
