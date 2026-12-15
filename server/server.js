const http = require('http');
const { execFile } = require('child_process');

const PORT = 8787;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.end();
    return;
  }

  if (req.method !== 'POST' || req.url !== '/question') {
    res.writeHead(404);
    return res.end(JSON.stringify({ error: 'Not found' }));
  }

  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', () => {
    const prompt = `
Génère une question originale et naturelle pour apprendre
à connaître une fille dans une conversation respectueuse.

Retourne uniquement un JSON valide:
{
 "question":"...",
 "answers":["...","...","..."]
}
Les trois réponses doivent être distinctes, naturelles
et intéressantes.
`;

    execFile('gemini', ['-p', prompt], {
      timeout: 120000,
      maxBuffer: 1024 * 1024
    }, (error, stdout, stderr) => {
      if (error) {
        res.writeHead(500);
        return res.end(JSON.stringify({
          error: 'Gemini indisponible',
          details: stderr || error.message
        }));
      }

      const match = stdout.match(/\{[\s\S]*\}/);

      try {
        const data = JSON.parse(match[0]);
        res.end(JSON.stringify(data));
      } catch {
        res.writeHead(500);
        res.end(JSON.stringify({
          error: 'Réponse Gemini invalide',
          details: stdout
        }));
      }
    });
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('Gemini Questions actif sur le port ' + PORT);
});
