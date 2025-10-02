const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const queues = { video: [], voice: [], text: [] };

io.on("connection", socket => {
  console.log("New user:", socket.id);

  socket.on("find", mode => {
    if (!["video", "voice", "text"].includes(mode)) return;
    const queue = queues[mode];
    if (queue.length > 0) {
      const peer = queue.shift();
      const room = socket.id + "#" + peer.id;
      socket.join(room);
      peer.join(room);
      io.to(socket.id).emit("matched", { peerId: peer.id, mode, room });
      io.to(peer.id).emit("matched", { peerId: socket.id, mode, room });
    } else {
      queue.push(socket);
    }
  });

  socket.on("offer", data => io.to(data.to).emit("offer", { from: socket.id, sdp: data.sdp }));
  socket.on("answer", data => io.to(data.to).emit("answer", { from: socket.id, sdp: data.sdp }));
  socket.on("ice-candidate", data => io.to(data.to).emit("ice-candidate", { from: socket.id, candidate: data.candidate }));
  socket.on("message", data => io.to(data.to).emit("message", { from: socket.id, text: data.text }));

  socket.on("disconnect", () => {
    for (const mode in queues) {
      const idx = queues[mode].findIndex(s => s.id === socket.id);
      if (idx >= 0) queues[mode].splice(idx, 1);
    }
    console.log("Disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log("Signaling server running on port " + PORT));