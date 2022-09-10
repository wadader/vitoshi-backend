const player = require("./sockets/controllers/playerController");

const { app } = require("./sockets/socket");

app.get("/api", (req, res) => {
  res.json({
    message: "Hello world",
  });
});
