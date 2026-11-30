/**
 * MiniMooch on cPanel "Setup Node.js App" (Passenger) — Path 1 startup file.
 * Put the whole site folder on the host, run install/build (see the guide),
 * then set this file as the Application startup file.
 */
const { createServer } = require("http");
const next = require("next");

const port = process.env.PORT || 3000;
const app = next({ dev: false, dir: __dirname + "/.." });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => handle(req, res)).listen(port, () => {
    console.log("MiniMooch ready on port " + port);
  });
});
