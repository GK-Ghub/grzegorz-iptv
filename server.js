import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mountBackend } from './server/backend.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = process.env.PORT || 8080;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DIST_DIR = path.join(__dirname, 'dist');

fs.mkdirSync(DATA_DIR, { recursive: true });

const app = express();

// Playlist + icons API (content-agnostic)
mountBackend(app, DATA_DIR);

// Built React app
app.use(express.static(DIST_DIR));

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

app.listen(PORT, () => {
  console.log('IPTV app running on port ' + PORT);
  console.log('Data dir: ' + DATA_DIR);
});
