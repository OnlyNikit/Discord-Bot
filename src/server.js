// ============================================================
// server.js  -  A tiny web server (health check).
//
// Why is it needed? Free hosts (like Render) ask a "Web Service" for an HTTP port,
// and tools like UptimeRobot ping this URL to keep the bot awake.
// It does not affect how the bot works.
// ============================================================
const http = require('http');
const { port } = require('./config');

function startServer(client) {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', bot: client.isReady() ? 'online' : 'starting' }));
  });

  server.listen(port, () => console.log(`🌐 Health server is running on port ${port}`));
  return server;
}

module.exports = startServer;
