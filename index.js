const express = require("express");
const cors = require("cors");
require("dotenv").config();
const admin = require("firebase-admin");
const mongodb = require("mongodb");

// const decoded = Buffer.from(process.env.FB_SERVICE_KEY, "base64").toString(
//   "utf8"
// );
// const serviceAccount = JSON.parse(decoded);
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

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
// const client = new MongoClient(uri, {
//   serverApi: {
//     version: ServerApiVersion.v1,
//     strict: true,
//     deprecationErrors: true,
//   }
// });
const client = new mongodb.MongoClient(uri, {
  serverApi: {
    version: mongodb.ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});
async function run() {
  try {
    await client.connect();
    const postsDB = client.db("durjog-bd").collection("posts");
    const commentsDB = client.db("durjog-bd").collection("comments");
    const usersDB = client.db("durjog-bd").collection("users");

    app.post("/blog-post", async (req, res) => {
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
    app.patch("/blog/:id", async (req, res) => {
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
    // app.patch("/wishlist/:id", async (req, res) => {
    //   const id = req.params.id;
    //   // const { userId, postId } = req.body;
    //   const { _id, ...wishlist } = req.body;
    // });

    // comments
    app.post("/blog/:id/comment", async (req, res) => {
      const id = req.params.id;
      const comment = req.body;
      // comment.postId = id;
      comment.createdAt = new Date();
      comment.updatedAt = new Date();
      const query = { _id: new mongodb.ObjectId(id) };
      const result = await commentsDB.insertOne(comment);
      console.log(result.insertedId.toString());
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
