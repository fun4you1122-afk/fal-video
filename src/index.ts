#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { fal } from "@fal-ai/client";

const FAL_KEY = process.env.FAL_KEY;
if (!FAL_KEY) {
  console.error("FAL_KEY environment variable is required");
  process.exit(1);
}

fal.config({ credentials: FAL_KEY });

const server = new Server(
  { name: "fal-ai-mcp-server", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "generate_image",
      description:
        "Generate an image using fal.ai. Supports models like flux, stable-diffusion, and more.",
      inputSchema: {
        type: "object",
        properties: {
          model: {
            type: "string",
            description:
              "fal.ai model ID (e.g. 'fal-ai/flux/schnell', 'fal-ai/stable-diffusion-xl')",
            default: "fal-ai/flux/schnell",
          },
          prompt: {
            type: "string",
            description: "Text description of the image to generate",
          },
          negative_prompt: {
            type: "string",
            description: "Things to avoid in the generated image",
          },
          image_size: {
            type: "string",
            enum: [
              "square_hd",
              "square",
              "portrait_4_3",
              "portrait_16_9",
              "landscape_4_3",
              "landscape_16_9",
            ],
            description: "Size/aspect ratio of the output image",
            default: "landscape_16_9",
          },
          num_images: {
            type: "number",
            description: "Number of images to generate (1-4)",
            default: 1,
          },
          num_inference_steps: {
            type: "number",
            description: "Number of denoising steps (higher = better quality but slower)",
          },
          guidance_scale: {
            type: "number",
            description: "How closely to follow the prompt (1-20)",
          },
          seed: {
            type: "number",
            description: "Random seed for reproducible results",
          },
        },
        required: ["prompt"],
      },
    },
    {
      name: "generate_video",
      description:
        "Generate a video using fal.ai. Supports text-to-video and image-to-video models.",
      inputSchema: {
        type: "object",
        properties: {
          model: {
            type: "string",
            description:
              "fal.ai model ID (e.g. 'fal-ai/kling-video/v1.6/standard/text-to-video', 'fal-ai/minimax-video/image-to-video')",
            default: "fal-ai/kling-video/v1.6/standard/text-to-video",
          },
          prompt: {
            type: "string",
            description: "Text description of the video to generate",
          },
          image_url: {
            type: "string",
            description:
              "URL of a reference image for image-to-video generation",
          },
          duration: {
            type: "string",
            enum: ["5", "10"],
            description: "Duration of the generated video in seconds",
            default: "5",
          },
          aspect_ratio: {
            type: "string",
            enum: ["16:9", "9:16", "1:1"],
            description: "Aspect ratio of the output video",
            default: "16:9",
          },
          negative_prompt: {
            type: "string",
            description: "Things to avoid in the generated video",
          },
          seed: {
            type: "number",
            description: "Random seed for reproducible results",
          },
        },
        required: ["prompt"],
      },
    },
    {
      name: "list_models",
      description: "List popular fal.ai models for image and video generation",
      inputSchema: {
        type: "object",
        properties: {
          category: {
            type: "string",
            enum: ["image", "video", "all"],
            description: "Filter models by category",
            default: "all",
          },
        },
      },
    },
    {
      name: "get_job_status",
      description: "Check the status of a fal.ai generation job by request ID",
      inputSchema: {
        type: "object",
        properties: {
          model: {
            type: "string",
            description: "The fal.ai model ID used for the job",
          },
          request_id: {
            type: "string",
            description: "The request ID returned from a generation call",
          },
        },
        required: ["model", "request_id"],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "generate_image":
        return await handleGenerateImage(args as unknown as GenerateImageArgs);
      case "generate_video":
        return await handleGenerateVideo(args as unknown as GenerateVideoArgs);
      case "list_models":
        return handleListModels((args as { category?: string })?.category ?? "all");
      case "get_job_status":
        return await handleGetJobStatus(args as unknown as JobStatusArgs);
      default:
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
  }
});

interface GenerateImageArgs {
  model?: string;
  prompt: string;
  negative_prompt?: string;
  image_size?: string;
  num_images?: number;
  num_inference_steps?: number;
  guidance_scale?: number;
  seed?: number;
}

async function handleGenerateImage(args: GenerateImageArgs) {
  const model = args.model ?? "fal-ai/flux/schnell";

  const input: Record<string, unknown> = { prompt: args.prompt };
  if (args.negative_prompt) input.negative_prompt = args.negative_prompt;
  if (args.image_size) input.image_size = args.image_size;
  if (args.num_images) input.num_images = args.num_images;
  if (args.num_inference_steps) input.num_inference_steps = args.num_inference_steps;
  if (args.guidance_scale) input.guidance_scale = args.guidance_scale;
  if (args.seed !== undefined) input.seed = args.seed;

  const result = await fal.subscribe(model, { input, logs: false });
  const data = result.data as {
    images?: Array<{ url: string; width: number; height: number }>;
    seed?: number;
  };

  const images = data.images ?? [];
  const lines = [`Generated ${images.length} image(s) with model \`${model}\``];
  if (data.seed !== undefined) lines.push(`Seed: ${data.seed}`);
  lines.push("");
  for (const img of images) {
    lines.push(`- ${img.url} (${img.width}x${img.height})`);
  }

  return { content: [{ type: "text", text: lines.join("\n") }] };
}

interface GenerateVideoArgs {
  model?: string;
  prompt: string;
  image_url?: string;
  duration?: string;
  aspect_ratio?: string;
  negative_prompt?: string;
  seed?: number;
}

async function handleGenerateVideo(args: GenerateVideoArgs) {
  const model = args.model ?? "fal-ai/kling-video/v1.6/standard/text-to-video";

  const input: Record<string, unknown> = { prompt: args.prompt };
  if (args.image_url) input.image_url = args.image_url;
  if (args.duration) input.duration = args.duration;
  if (args.aspect_ratio) input.aspect_ratio = args.aspect_ratio;
  if (args.negative_prompt) input.negative_prompt = args.negative_prompt;
  if (args.seed !== undefined) input.seed = args.seed;

  const result = await fal.subscribe(model, { input, logs: false });
  const data = result.data as {
    video?: { url: string };
    seed?: number;
  };

  const lines = [`Generated video with model \`${model}\``];
  if (data.seed !== undefined) lines.push(`Seed: ${data.seed}`);
  if (data.video?.url) {
    lines.push("");
    lines.push(`Video URL: ${data.video.url}`);
  }

  return { content: [{ type: "text", text: lines.join("\n") }] };
}

function handleListModels(category: string) {
  const imageModels = [
    { id: "fal-ai/flux/schnell", description: "FLUX Schnell — fast, high quality" },
    { id: "fal-ai/flux/dev", description: "FLUX Dev — higher quality, slower" },
    { id: "fal-ai/flux-pro", description: "FLUX Pro — best quality" },
    { id: "fal-ai/stable-diffusion-xl", description: "Stable Diffusion XL" },
    { id: "fal-ai/aura-flow", description: "AuraFlow — high resolution" },
    { id: "fal-ai/ideogram/v2", description: "Ideogram v2 — great for text in images" },
  ];

  const videoModels = [
    { id: "fal-ai/kling-video/v1.6/standard/text-to-video", description: "Kling 1.6 Standard text-to-video" },
    { id: "fal-ai/kling-video/v1.6/pro/text-to-video", description: "Kling 1.6 Pro text-to-video" },
    { id: "fal-ai/kling-video/v1.6/standard/image-to-video", description: "Kling 1.6 Standard image-to-video" },
    { id: "fal-ai/minimax-video/image-to-video", description: "MiniMax image-to-video" },
    { id: "fal-ai/hunyuan-video", description: "HunyuanVideo — open-source, high quality" },
    { id: "fal-ai/wan-t2v-v1.3", description: "Wan text-to-video v1.3" },
    { id: "fal-ai/ltx-video", description: "LTX Video — fast generation" },
  ];

  const lines: string[] = [];

  if (category === "image" || category === "all") {
    lines.push("## Image Generation Models");
    for (const m of imageModels) {
      lines.push(`- \`${m.id}\` — ${m.description}`);
    }
  }

  if (category === "video" || category === "all") {
    if (lines.length > 0) lines.push("");
    lines.push("## Video Generation Models");
    for (const m of videoModels) {
      lines.push(`- \`${m.id}\` — ${m.description}`);
    }
  }

  return { content: [{ type: "text", text: lines.join("\n") }] };
}

interface JobStatusArgs {
  model: string;
  request_id: string;
}

async function handleGetJobStatus(args: JobStatusArgs) {
  const status = await fal.queue.status(args.model, {
    requestId: args.request_id,
    logs: true,
  });

  const lines = [
    `Job status for request \`${args.request_id}\``,
    `Model: ${args.model}`,
    `Status: ${status.status}`,
  ];

  const logs = (status as unknown as Record<string, unknown>).logs as Array<{ message: string }> | undefined;
  if (logs && logs.length > 0) {
    lines.push("");
    lines.push("Logs:");
    for (const log of logs) {
      lines.push(`  ${log.message}`);
    }
  }

  return { content: [{ type: "text", text: lines.join("\n") }] };
}

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("fal.ai MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
