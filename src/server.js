// ============================================================
// server.js  -  Chhota sa web server (health check).
//
// Kyun chahiye? Free hosting (jaise Render) "Web Service" se HTTP port
// maangti hai, aur UptimeRobot jaise tools is URL ko ping karke bot ko
// sone se bachate hain. Bot ke kaam pe iska koi asar nahi.
// ============================================================
const http = require("http");
const { port } = require("./config");

function startServer(client) {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "ok",
        bot: client.isReady() ? "online" : "starting",
      }),
    );
  });

  server.listen(port, () =>
    console.log(`🌐 Health server port ${port} pe chal raha hai`),
  );
  return server;
}

module.exports = startServer;
