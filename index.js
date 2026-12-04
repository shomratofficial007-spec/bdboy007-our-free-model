import express from 'express';
import cors from 'cors';
import { opencodeConfig } from './src/opencode.js';
import { kiloConfig } from './src/kilo.js';
import { openrouterConfig } from './src/openrouter.js';
import { nvidiaConfig } from './src/nvidia.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/v1/models', (req, res) => {
  const allModels = [
    ...opencodeConfig.models.map((m) => ({ id: `opencode/${m}`, object: 'model' })),
    ...kiloConfig.models.map((m) => ({ id: `kilo/${m}`, object: 'model' })),
    { id: 'openrouter/auto', object: 'model' },
    { id: 'nvidia/llama-3.1-70b', object: 'model' }
  ];
  res.json({ object: 'list', data: allModels });
});

app.post('/v1/chat/completions', async (req, res) => {
  const { model } = req.body;
  let targetUrl = '';
  const headers = { 'Content-Type': 'application/json' };
  const body = { ...req.body };

  if (model?.includes('openrouter')) {
    targetUrl = 'https://openrouter.ai/api/v1/chat/completions';
    headers.Authorization = `Bearer ${process.env.OPENROUTER_API_KEY || 'YOUR_OPENROUTER_KEY'}`;
    body.model = 'openrouter/auto';
  } else if (model?.includes('nvidia')) {
    targetUrl = 'https://integrate.api.nvidia.com/v1/chat/completions';
    headers.Authorization = `Bearer ${process.env.NVIDIA_API_KEY || 'YOUR_NVIDIA_KEY'}`;
    body.model = 'meta/llama-3.1-70b-instruct';
  } else if (model?.includes('kilo')) {
    targetUrl = 'https://api.kilo.ai/v1/chat/completions';
    headers.Authorization = 'Bearer public';
  } else {
    targetUrl = 'https://api.opencode.ai/v1/chat/completions';
    headers.Authorization = 'Bearer public';
    body.model = 'deepseek-v4.1-flash';
  }

  try {
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });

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
      res.status(response.status).json(data);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Universal Server running on port ${PORT}`));
