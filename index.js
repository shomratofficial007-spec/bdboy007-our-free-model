import express from 'express';
import cors from 'cors';
import { opencodeConfig } from './src/opencode.js';
import { kiloConfig } from './src/kilo.js';
import { pollinationsConfig } from './src/pollinations.js';
import { llm7Config } from './src/llm7.js';
import { keylessaiConfig } from './src/keylessai.js';
import { zerogatewayConfig } from './src/zerogateway.js';
import { ollamafreeConfig } from './src/ollamafree.js';
import { llmfConfig } from './src/llmf.js';
import { freellmConfig } from './src/freellm.js';
import { g4fConfig } from './src/g4f.js';
import { threewsConfig } from './src/threews.js';
import { openrouterConfig } from './src/openrouter.js';
import { nvidiaConfig } from './src/nvidia.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/v1/models', (req, res) => {
  const allModels = [
    ...opencodeConfig.models.map(m => ({ id: `opencode/${m}`, object: 'model' })),
    ...kiloConfig.models.map(m => ({ id: `kilo/${m}`, object: 'model' })),
    ...pollinationsConfig.models.map(m => ({ id: `pollinations/${m}`, object: 'model' })),
    ...llm7Config.models.map(m => ({ id: `llm7/${m}`, object: 'model' })),
    ...keylessaiConfig.models.map(m => ({ id: `keylessai/${m}`, object: 'model' })),
    ...zerogatewayConfig.models.map(m => ({ id: `zerogateway/${m}`, object: 'model' })),
    ...ollamafreeConfig.models.map(m => ({ id: `ollamafree/${m}`, object: 'model' })),
    ...llmfConfig.models.map(m => ({ id: `llmf/${m}`, object: 'model' })),
    ...freellmConfig.models.map(m => ({ id: `freellm/${m}`, object: 'model' })),
    ...g4fConfig.models.map(m => ({ id: `g4f/${m}`, object: 'model' })),
    ...threewsConfig.models.map(m => ({ id: `threews/${m}`, object: 'model' })),
    { id: 'openrouter/auto', object: 'model' },
    { id: 'nvidia/llama-3.1-70b', object: 'model' }
  ];
  res.json({ object: 'list', data: allModels });
});

app.post('/v1/chat/completions', async (req, res) => {
  const { model = '', messages } = req.body;
  let targetUrl = '';
  let headers = { 'Content-Type': 'application/json' };
  let body = { ...req.body };

  if (model.includes('openrouter')) {
    targetUrl = 'https://openrouter.ai/api/v1/chat/completions';
    headers['Authorization'] = `Bearer ${process.env.OPENROUTER_API_KEY || 'YOUR_OPENROUTER_KEY'}`;
    body.model = 'openrouter/auto';
  } else if (model.includes('nvidia')) {
    targetUrl = 'https://integrate.api.nvidia.com/v1/chat/completions';
    headers['Authorization'] = `Bearer ${process.env.NVIDIA_API_KEY || 'YOUR_NVIDIA_KEY'}`;
    body.model = 'meta/llama-3.1-70b-instruct';
  } else if (model.includes('kilo')) {
    targetUrl = 'https://api.kilo.ai/api/gateway/v1/chat/completions';
    headers['Authorization'] = `Bearer public`;
  } else if (model.includes('llm7')) {
    targetUrl = 'https://api.llm7.io/v1/chat/completions';
    headers['Authorization'] = `Bearer public`;
  } else if (model.includes('keylessai')) {
    targetUrl = 'https://keylessai.thryx.workers.dev/v1/chat/completions';
    headers['Authorization'] = `Bearer public`;
  } else if (model.includes('zerogateway')) {
    targetUrl = 'https://api.zerogateway.com/v1/chat/completions';
    headers['Authorization'] = `Bearer public`;
  } else if (model.includes('pollinations')) {
    targetUrl = 'https://text.pollinations.ai/openai';
    headers['Authorization'] = `Bearer public`;
  } else if (model.includes('ollamafree')) {
    targetUrl = 'https://ollamafreeapi.vercel.app/api/v1/chat/completions';
    headers['Authorization'] = `Bearer public`;
  } else if (model.includes('llmf')) {
    targetUrl = 'https://api.llmf.com/v1/chat/completions';
    headers['Authorization'] = `Bearer public`;
  } else if (model.includes('freellm')) {
    targetUrl = 'https://api.freellm.com/v1/chat/completions';
    headers['Authorization'] = `Bearer public`;
  } else if (model.includes('g4f')) {
    targetUrl = 'https://g4f.dev/v1/chat/completions';
    headers['Authorization'] = `Bearer public`;
  } else if (model.includes('threews')) {
    targetUrl = 'https://api.three.ws/v1/chat/completions';
    headers['Authorization'] = `Bearer public`;
  } else {
    targetUrl = 'https://api.opencode.ai/v1/chat/completions';
    headers['Authorization'] = `Bearer public`;
    body.model = 'deepseek-v4.1-flash';
  }

  const fallbackUrl = 'https://text.pollinations.ai/openai';
  const fallbackModel = 'openai-fast';

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    let response;
    try {
      response = await fetch(targetUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      throw new Error(`Server responded with an error: ${response.status}`);
    }

    if (req.body.stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(decoder.decode(value));
      }
      res.end();
    } else {
      const data = await response.json();
      res.json(data);
    }
  } catch (error) {
    console.log(`[Fallback] ${model} server is down. Switching to Pollinations...`);

    try {
      body.model = fallbackModel;
      const fallbackRes = await fetch(fallbackUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer public' },
        body: JSON.stringify(body)
      });
      const fallbackData = await fallbackRes.json();
      fallbackData.warning = `Requested server (${model}) is temporarily down. Auto-switched to Pollinations.`;
      res.status(fallbackRes.status).json(fallbackData);
    } catch (fallbackError) {
      res.status(503).json({
        error: 'Server is temporarily closed. Please try again later.',
        details: error.message
      });
    }
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Universal Server running on port ${PORT}`));
