const express = require("express");
const cors = require("cors");
require("dotenv").config();

const mongodb = require("mongodb");

const app = express();
const port = process.env.PORT || 3000;

app.use(
  cors({
    origin: [
      "https://durjog-bd.web.app",
      "http://localhost:5173",
      "https://durjog-bd.firebaseapp.com",
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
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

async function run() {
  try {
    await client.connect();
    const postsDB = client.db("durjog-bd").collection("posts");
    const commentsDB = client.db("durjog-bd").collection("comments");
    const usersDB = client.db("durjog-bd").collection("users");

    const api = await require("./api/api")(postsDB, commentsDB, usersDB);
    app.use("/api", api);

    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.get("/", async (req, res) => {
  res.send("Welcome to the Blog API");
});

app.listen(port, () => {
  console.log(`http://localhost:${port}`);
});
