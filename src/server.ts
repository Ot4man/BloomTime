import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');
const app = express();
const angularApp = new AngularNodeAppEngine();
const apiBaseUrl = process.env['API_BASE_URL'] || 'http://127.0.0.1:8080';
const forwardedRequestHeaders = [
  'accept',
  'authorization',
  'content-type',
  'cookie',
  'x-bloomtime-session',
];
const forwardedResponseHeaders = [
  'cache-control',
  'content-type',
  'etag',
  'last-modified',
  'location',
  'set-cookie',
];

app.use(express.json({ limit: '1mb' }));

app.use('/api', async (req, res, next) => {
  try {
    const headers = new Headers();
    for (const name of forwardedRequestHeaders) {
      const value = req.get(name);
      if (value) headers.set(name, value);
    }

    const response = await fetch(new URL(req.originalUrl, apiBaseUrl), {
      method: req.method,
      headers,
      body: req.body === undefined ? undefined : JSON.stringify(req.body),
      redirect: 'manual',
    });

    for (const name of forwardedResponseHeaders) {
      const value = response.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    res.status(response.status).end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error('BloomTime API proxy failed.', error);
    if (!res.headersSent) {
      res.status(502).json({ message: 'BloomTime API is unavailable.' });
    } else {
      next(error);
    }
  }
});

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
