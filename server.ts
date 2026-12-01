import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const VOICE_NAME = 'en-US-AvaNeural';

interface CachedAudio {
  audioBase64: string;
  mimeType: string;
}

// In-memory cache of generated MP3 base64 audio keyed by text
const ttsCache = new Map<string, CachedAudio>();
let ttsClient: MsEdgeTTS | null = null;
let ttsInitPromise: Promise<MsEdgeTTS> | null = null;
// Serializes synthesis streams on the shared WebSocket to avoid concurrent stream collisions
let ttsQueue: Promise<void> = Promise.resolve();

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function getTtsClient(forceReset = false): Promise<MsEdgeTTS> {
  if (forceReset && ttsClient) {
    try {
      ttsClient.close();
    } catch {
      // ignore close failure
    }
    ttsClient = null;
    ttsInitPromise = null;
  }

  if (ttsClient) {
    await ttsClient.setMetadata(
      VOICE_NAME,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );
    return ttsClient;
  }

  if (!ttsInitPromise) {
    ttsInitPromise = (async () => {
      const client = new MsEdgeTTS({
        connectionTimeoutMs: 8000,
        synthesisTimeoutMs: 12000,
      });
      await client.setMetadata(
        VOICE_NAME,
        OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
      );
      ttsClient = client;
      return client;
    })().finally(() => {
      ttsInitPromise = null;
    });
  }

  return ttsInitPromise;
}

async function synthesizeOnce(text: string, forceReset = false): Promise<Buffer> {
  const client = await getTtsClient(forceReset);
  const safeText = escapeXml(text);
  const { audioStream } = client.toStream(safeText, {
    pitch: '+3Hz',
    rate: '+2%',
  });

  const chunks: Buffer[] = [];
  for await (const chunk of audioStream) {
    chunks.push(Buffer.from(chunk));
  }
  const buffer = Buffer.concat(chunks);
  if (buffer.length === 0) {
    throw new Error('Speech stream produced empty audio.');
  }
  return buffer;
}

function enqueueSynthesis<T>(task: () => Promise<T>): Promise<T> {
  const run = ttsQueue.then(task, task);
  ttsQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function synthesizeSpeech(text: string): Promise<CachedAudio> {
  const cached = ttsCache.get(text);
  if (cached) return cached;

  return enqueueSynthesis(async () => {
    const cachedInside = ttsCache.get(text);
    if (cachedInside) return cachedInside;

    let buffer: Buffer;
    try {
      buffer = await synthesizeOnce(text, false);
    } catch {
      // Reconnect fresh WebSocket once if the shared socket dropped
      buffer = await synthesizeOnce(text, true);
    }

    const entry: CachedAudio = {
      audioBase64: buffer.toString('base64'),
      mimeType: 'audio/mpeg',
    };

    if (ttsCache.size > 240) {
      const firstKey = ttsCache.keys().next().value;
      if (firstKey) ttsCache.delete(firstKey);
    }
    ttsCache.set(text, entry);
    return entry;
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/tts', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (!rawText) {
        return res.status(400).json({ error: 'Text is required for speech synthesis.' });
      }
      const text = rawText.slice(0, 360);

      const entry = await synthesizeSpeech(text);
      return res.json(entry);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to generate speech audio.';
      console.error('TTS error:', message);
      return res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      plugins: [
        {
          name: 'disable-vite-ws-connect',
          enforce: 'post',
          transform(code, id) {
            if (id.replace(/\\/g, '/').includes('vite/dist/client/client.mjs')) {
              return {
                code: code.replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled */'
                ),
                map: null,
              };
            }
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RoboBug Explorer server running on http://0.0.0.0:${PORT}`);
    // Pre-warm test phrase asynchronously so first tap is instant
    void synthesizeSpeech('Beep boop! Let us go find some funny robot bugs!').catch(
      () => {}
    );
  });
}

startServer();
