# fal.ai MCP Server

An MCP (Model Context Protocol) server that exposes [fal.ai](https://fal.ai) image and video generation as tools for Claude Code and other MCP clients.

## Tools

| Tool | Description |
|------|-------------|
| `generate_image` | Generate images via fal.ai (FLUX, Stable Diffusion, Ideogram, etc.) |
| `generate_video` | Generate videos via fal.ai (Kling, HunyuanVideo, LTX, Wan, etc.) |
| `list_models` | List available image and video generation models |
| `get_job_status` | Check the status of an async generation job |

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Build

```bash
npm run build
```

### 3. Get a fal.ai API key

Sign up at [fal.ai](https://fal.ai) and create an API key.

### 4. Configure in Claude Code

Add to your `.claude/settings.json` (project) or `~/.claude/settings.json` (global):

```json
{
  "mcpServers": {
    "fal-ai": {
      "command": "node",
      "args": ["/path/to/fal-video/dist/index.js"],
      "env": {
        "FAL_KEY": "your-fal-api-key"
      }
    }
  }
}
```

Or run directly with `tsx` for development:

```json
{
  "mcpServers": {
    "fal-ai": {
      "command": "npx",
      "args": ["tsx", "/path/to/fal-video/src/index.ts"],
      "env": {
        "FAL_KEY": "your-fal-api-key"
      }
    }
  }
}
```

## Usage Examples

Once configured, Claude can use natural language to generate media:

- "Generate an image of a sunset over mountains"
- "Create a 10-second video of a cat playing in slow motion"
- "List available video generation models"
- "Generate 4 variations of a logo design using FLUX Pro"

## Development

```bash
# Run in development mode (no build step)
FAL_KEY=your-key npm run dev

# Type check
npm run typecheck

# Build for production
npm run build
```
