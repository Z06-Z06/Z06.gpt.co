import { Router, type IRouter } from "express";
import { db, conversations, messages } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import {
  CreateConversationBody,
  RenameConversationBody,
  SendOpenaiMessageBody,
  GetConversationParams,
  DeleteConversationParams,
  RenameConversationParams,
  ListMessagesParams,
  SendOpenaiMessageParams,
} from "@workspace/api-zod";
import { suggestions } from "./suggestions";
import { fetchUrlsForContext } from "../../lib/url-fetch";
import { z } from "zod/v4";
import { Buffer } from "node:buffer";
import { writeFileSync, unlinkSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { toFile } from "openai";

const router: IRouter = Router();

router.get("/conversations", async (_req, res) => {
  const rows = await db
    .select()
    .from(conversations)
    .orderBy(desc(conversations.createdAt));
  res.json(rows);
});

router.post("/conversations", async (req, res) => {
  const body = CreateConversationBody.parse(req.body);
  const [created] = await db
    .insert(conversations)
    .values({ title: body.title })
    .returning();
  res.status(201).json(created);
});

router.get("/conversations/:id", async (req, res) => {
  const { id } = GetConversationParams.parse(req.params);
  const conv = await db.query.conversations.findFirst({
    where: eq(conversations.id, id),
  });
  if (!conv) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const msgs = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.createdAt));
  res.json({ ...conv, messages: msgs });
});

router.delete("/conversations/:id", async (req, res) => {
  const { id } = DeleteConversationParams.parse(req.params);
  await db.delete(conversations).where(eq(conversations.id, id));
  res.status(204).send();
});

router.patch("/conversations/:id", async (req, res) => {
  const { id } = RenameConversationParams.parse(req.params);
  const body = RenameConversationBody.parse(req.body);
  const [updated] = await db
    .update(conversations)
    .set({ title: body.title })
    .where(eq(conversations.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(updated);
});

router.get("/conversations/:id/messages", async (req, res) => {
  const { id } = ListMessagesParams.parse(req.params);
  const rows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.createdAt));
  res.json(rows);
});

const SYSTEM_PROMPT = `You are Z06.co, a thoughtful AI assistant. Be helpful, concise, and direct. When appropriate, use short paragraphs and clear structure. Avoid unnecessary preamble.

You can:
- Read web pages: when the user pastes a link, the page contents are automatically fetched and given to you as context. Cite or quote from them when relevant.
- See and discuss images the user attaches.
- Help draft, summarize, and edit text the user can paste back into Google Docs, Slides, or any editor.
If the user asks for an image or to edit one, tell them they can type "/image <description>" to create one, or attach an image and type "/edit <change>" to modify it.`;

router.post("/conversations/:id/messages", async (req, res) => {
  const { id } = SendOpenaiMessageParams.parse(req.params);
  const body = SendOpenaiMessageBody.parse(req.body);

  const conv = await db.query.conversations.findFirst({
    where: eq(conversations.id, id),
  });
  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  // Persist the user message immediately (with optional image attachment)
  await db.insert(messages).values({
    conversationId: id,
    role: "user",
    content: body.content,
    imageUrl: body.imageUrl ?? null,
  });

  // Build the chat history for the model
  const priorMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.createdAt));

  type ChatPart =
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } };

  // If the user's message includes links, fetch their content so the model can read them.
  let webContext: string | null = null;
  try {
    webContext = await fetchUrlsForContext(body.content);
  } catch (err) {
    req.log.warn({ err }, "Failed to fetch URL context");
  }

  const chatMessages: Array<{
    role: "system" | "user" | "assistant";
    content: string | ChatPart[];
  }> = [
    { role: "system", content: SYSTEM_PROMPT },
    ...(webContext ? [{ role: "system" as const, content: webContext }] : []),
    ...priorMessages.map((m) => {
      if (m.role === "user" && m.imageUrl) {
        const parts: ChatPart[] = [
          { type: "image_url", image_url: { url: m.imageUrl } },
        ];
        if (m.content && m.content.trim().length > 0) {
          parts.unshift({ type: "text", text: m.content });
        }
        return {
          role: "user" as const,
          content: parts,
        };
      }
      return {
        role: m.role as "user" | "assistant" | "system",
        content: m.content,
      };
    }),
  ];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let fullResponse = "";

  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 8192,
      messages: chatMessages as any,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    if (fullResponse.length > 0) {
      await db.insert(messages).values({
        conversationId: id,
        role: "assistant",
        content: fullResponse,
      });
    }

    // If the conversation is still using the default placeholder title,
    // generate a short summary title from the first user message.
    if (conv.title === "New chat" || conv.title.trim().length === 0) {
      try {
        const titleRes = await openai.chat.completions.create({
          model: "gpt-5-nano",
          max_completion_tokens: 64,
          messages: [
            {
              role: "system",
              content:
                "Create a very short, descriptive title (3 to 6 words, no quotes, no trailing punctuation) summarizing the user's request.",
            },
            { role: "user", content: body.content },
          ],
        });
        const newTitle =
          titleRes.choices[0]?.message?.content?.trim().replace(/^"|"$/g, "") ||
          "";
        if (newTitle.length > 0 && newTitle.length <= 200) {
          await db
            .update(conversations)
            .set({ title: newTitle })
            .where(eq(conversations.id, id));
        }
      } catch (err) {
        req.log.warn({ err }, "Failed to auto-title conversation");
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "Streaming chat failed");
    res.write(
      `data: ${JSON.stringify({
        error:
          err instanceof Error ? err.message : "Failed to generate a response",
      })}\n\n`,
    );
    res.end();
  }
});

const GenerateImageBody = z.object({
  prompt: z.string().min(1).max(4000),
  baseImageUrl: z.string().optional(),
});

router.post("/conversations/:id/image", async (req, res) => {
  const { id } = SendOpenaiMessageParams.parse(req.params);
  const body = GenerateImageBody.parse(req.body);

  const conv = await db.query.conversations.findFirst({
    where: eq(conversations.id, id),
  });
  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const isEdit = !!body.baseImageUrl;
  const userContent = isEdit
    ? `/edit ${body.prompt}`
    : `/image ${body.prompt}`;

  // Persist the user message (with the source image if editing).
  await db.insert(messages).values({
    conversationId: id,
    role: "user",
    content: userContent,
    imageUrl: body.baseImageUrl ?? null,
  });

  let tempPath: string | null = null;
  try {
    let resultB64: string;
    if (isEdit && body.baseImageUrl) {
      // Decode data URL to a temp PNG file for the edits API.
      const match = body.baseImageUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: "baseImageUrl must be a data: URL" });
        return;
      }
      const mime = match[1];
      const ext = mime.split("/")[1].split("+")[0];
      const dir = mkdtempSync(join(tmpdir(), "z06-img-"));
      tempPath = join(dir, `src-${randomUUID()}.${ext}`);
      writeFileSync(tempPath, Buffer.from(match[2], "base64"));
      const file = await toFile(
        new Blob([Buffer.from(match[2], "base64")], { type: mime }),
        `image.${ext}`,
        { type: mime },
      );
      const editRes = await openai.images.edit({
        model: "gpt-image-1",
        image: file,
        prompt: body.prompt,
      });
      resultB64 = editRes.data?.[0]?.b64_json ?? "";
    } else {
      const genRes = await openai.images.generate({
        model: "gpt-image-1",
        prompt: body.prompt,
        size: "1024x1024",
      });
      resultB64 = genRes.data?.[0]?.b64_json ?? "";
    }

    if (!resultB64) {
      res.status(502).json({ error: "Image service returned no image" });
      return;
    }

    const dataUrl = `data:image/png;base64,${resultB64}`;
    const [assistantMsg] = await db
      .insert(messages)
      .values({
        conversationId: id,
        role: "assistant",
        content: isEdit
          ? "Here's the edited image."
          : "Here's the image you asked for.",
        imageUrl: dataUrl,
      })
      .returning();

    if (conv.title === "New chat" || conv.title.trim().length === 0) {
      const fallbackTitle = body.prompt.slice(0, 60);
      await db
        .update(conversations)
        .set({ title: fallbackTitle })
        .where(eq(conversations.id, id));
    }

    res.status(201).json(assistantMsg);
  } catch (err) {
    req.log.error({ err }, "Image generation failed");
    res.status(500).json({
      error: err instanceof Error ? err.message : "Image generation failed",
    });
  } finally {
    if (tempPath) {
      try {
        unlinkSync(tempPath);
      } catch {
        // ignore
      }
    }
  }
});

router.get("/suggestions", (_req, res) => {
  res.json(suggestions);
});

router.get("/stats", async (_req, res) => {
  const [convCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(conversations);
  const totalConversations = Number(convCountRow?.count ?? 0);

  const [totalMessagesRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(messages);
  const totalMessages = Number(totalMessagesRow?.count ?? 0);

  const [userRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(messages)
    .where(eq(messages.role, "user"));
  const totalUserMessages = Number(userRow?.count ?? 0);

  const [assistantRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(messages)
    .where(eq(messages.role, "assistant"));
  const totalAssistantMessages = Number(assistantRow?.count ?? 0);

  res.json({
    totalConversations,
    totalMessages,
    totalUserMessages,
    totalAssistantMessages,
  });
});

// Keep `and` import used for tree-shaking parity (no-op).
void and;

export default router;
