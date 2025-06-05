const express = require("express");
const cors = require("cors");
require("dotenv").config();
const admin = require("firebase-admin");
const mongodb = require("mongodb");

const decoded = Buffer.from(process.env.FIREBASE_API_KEY, "base64").toString(
  "utf8"
);
const serviceAccount = JSON.parse(decoded);
const app = express();
const port = process.env.PORT || 3000;

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "https://durjog-bd.web.app",
      "https://durjog-bd.firebaseapp.com",
    ],
    credentials: true,
  })
);
app.use(express.json());

// connect to MongoDB
const uri = process.env.MONGODB_URL;

const client = new mongodb.MongoClient(uri, {
  serverApi: {
    version: mongodb.ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});
// middleware
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});
const verifyFireBaseToken = async (req, res, next) => {
  const authHeader = req.headers?.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).send({ message: "unauthorized access" });
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).send({ message: "unauthorized access" });
  }
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    console.log("decoded token", decoded);
    req.decoded = decoded;
    next();
  } catch (error) {
    return res.status(401).send({ message: "unauthorized access" });
  }
};

async function run() {
  try {
    await client.connect();
    const postsDB = client.db("durjog-bd").collection("posts");
    const commentsDB = client.db("durjog-bd").collection("comments");
    const usersDB = client.db("durjog-bd").collection("users");

    app.post("/blog-post", verifyFireBaseToken, async (req, res) => {
      const post = req.body;
      post.createdAt = new Date();
      post.updatedAt = new Date();
      const result = await postsDB.insertOne(post);
      res.send(result);
    });

    app.get("/blog-posts", async (req, res) => {
      const size = parseInt(req.query.size);
      const query = {};

      const cursor = postsDB.find(query);
      const posts = (await cursor.toArray()).reverse();
      if (size) {
        return res.send(posts.slice(0, size));
      } else {
        return res.send(posts);
      }
    });
    app.get("/blog/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new mongodb.ObjectId(id) };
      const post = await postsDB.findOne(query);
      if (post) {
        return res.send(post);
      } else {
        return res.status(404).send({ message: "Post not found" });
      }
    });
    app.patch("/blog/:id", verifyFireBaseToken, async (req, res) => {
      const id = req.params.id;
      const { _id, ...post } = req.body;
      post.updatedAt = new Date();
      const query = { _id: new mongodb.ObjectId(id) };
      const result = await postsDB.updateOne(query, { $set: post });
      if (result.matchedCount === 0) {
        return res.status(404).send({ message: "Post not found" });
      }
      res.send(result);
    });

    // wishlist
    app.patch("/wishlist/:id", verifyFireBaseToken, async (req, res) => {
      const id = req.params.id;
      const { uid } = req.body;
      if (req.decoded.uid !== uid) {
        return res.status(403).send({ message: "Forbidden" });
      }
      const query = { _id: new mongodb.ObjectId(id) };
      const result = await postsDB.findOne(query);
      if (!result) {
        return res.status(404).send({ message: "Post not found" });
      }
      if (!result.wishlist) {
        result.wishlist = [uid];
      } else {
        if (result.wishlist.includes(uid)) {
          return res.send(result);
        }
        result.wishlist.push(uid);
      }
      await postsDB.updateOne(query, { $set: result });
      res.send(result);
    });

    app.get("/wishlist/:id", async (req, res) => {
      const id = req.params.id;
      if (!id) {
        return res.status(400).send({ message: "Post ID is required" });
      }
      const query = {};
      const post = await postsDB.find(query).toArray();
      if (!post) {
        return res.status(404).send({ message: "Post not found" });
      }
      const filtered = post.filter((po) => {
        if (po.wishlist.includes(id)) {
          return po;
        }
      });
      res.send(filtered);
    });

    app.patch("/wishlist/remove/:id", verifyFireBaseToken, async (req, res) => {
      const id = req.params.id;
      const { userId } = req.body;
      if (req.decoded.uid !== userId) {
        return res.status(403).send({ message: "Forbidden" });
      }
      const query = { _id: new mongodb.ObjectId(id) };
      const result = await postsDB.findOne(query);
      if (!result) {
        return res.status(404).send({ message: "Post not found" });
      }
      const index = result.wishlist.indexOf(userId);
      if (index === -1) {
        return res.send(result);
      }
      result.wishlist.splice(index, 1);
      await postsDB.updateOne(query, { $set: result });
      res.send(result);
    });

    // comments
    app.post("/blog/:id/comment", verifyFireBaseToken, async (req, res) => {
      const id = req.params.id;
      const comment = req.body;
      // comment.postId = id;
      comment.createdAt = new Date();
      comment.updatedAt = new Date();
      const query = { _id: new mongodb.ObjectId(id) };
      const result = await commentsDB.insertOne(comment);
      const post = await postsDB.findOne(query);
      if (!post) {
        return res.status(404).send({ message: "Post not found" });
      }

      post.commentsCount = post.commentsCount + 1;
      post.comments.push(result.insertedId.toString());
      await postsDB.updateOne(query, { $set: post });
      res.send(result);
    });
    app.get("/blog/:id/comments", async (req, res) => {
      const id = req.params.id;
      const query = { blogId: id };
      const cursor = commentsDB.find(query);
      const comments = await cursor.toArray();
      res.send(comments);
    });

    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

// const serviceAccount = require("./firebase-admin.json");

// admin.initializeApp({
//   credential: admin.credential.cert(serviceAccount),
// });

app.get("/", (req, res) => {
  res.send("Hello, World!");
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
