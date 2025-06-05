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
    // const usersDB = client.db("durjog-bd").collection("users");

    app.post("/blog-post", async (req, res) => {
      const post = req.body;
      const result = await postsDB.insertOne(post);
      res.send(result);
    });

    app.get("/blog-posts", async (req, res) => {
      const size = parseInt(req.query.size);
      const to = parseInt(req.query.to);
      console.log("Size:", size, to);
      const query = {};

      const cursor = postsDB.find(query);
      const posts = (await cursor.toArray()).reverse();
      if (size) {
        return res.send(posts.slice(0, size));
      }
      if (size === 0) {
        res.send(posts);
      }
      if (to) {
        return res.send(posts.slice(size, to));
      }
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
