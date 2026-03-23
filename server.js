const express = require("express");
const http = require("http");
const mongoose = require("mongoose");
const cors = require("cors");
const { Server } = require("socket.io");

const Post = require("./models/Post");

const app = express();
const server = http.createServer(app);

app.use(express.json());
app.use(cors());
app.use(express.static("public"));

// MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/social-app")
  .then(() => console.log("MongoDB Connected"))
  .catch(err => console.log(err));

const io = new Server(server, {
  cors: { origin: "*" }
});

// Users (for follow + notifications)
let users = {};

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // LOGIN
  socket.on("login", (username) => {
    users[socket.id] = username;
  });

  // CREATE POST
  socket.on("createPost", async ({ user, text }) => {
    const post = new Post({ user, text });
    await post.save();

    const posts = await Post.find().sort({ createdAt: -1 });
    io.emit("loadPosts", posts);
  });

  // LIKE POST
  socket.on("likePost", async (id) => {
    const post = await Post.findById(id);
    post.likes++;
    await post.save();

    const posts = await Post.find().sort({ createdAt: -1 });
    io.emit("loadPosts", posts);

    io.emit("trendingPosts", await Post.find().sort({ likes: -1 }).limit(3));
  });

  // COMMENT
  socket.on("addComment", async ({ id, user, text }) => {
    const post = await Post.findById(id);
    post.comments.push({ user, text });
    await post.save();

    const posts = await Post.find().sort({ createdAt: -1 });
    io.emit("loadPosts", posts);
  });

  // DELETE POST
  socket.on("deletePost", async (id) => {
    await Post.findByIdAndDelete(id);

    const posts = await Post.find().sort({ createdAt: -1 });
    io.emit("loadPosts", posts);
  });

  // FOLLOW (notification)
  socket.on("followUser", (user) => {
    socket.broadcast.emit("notification", `${user} started following someone 👀`);
  });

  // LOAD POSTS ON START
  socket.on("getPosts", async () => {
    const posts = await Post.find().sort({ createdAt: -1 });
    socket.emit("loadPosts", posts);

    socket.emit("trendingPosts", await Post.find().sort({ likes: -1 }).limit(3));
  });

  socket.on("disconnect", () => {
    delete users[socket.id];
  });
});

server.listen(5000, () => {
  console.log("Server running on port 5000");
});