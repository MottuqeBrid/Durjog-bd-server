const express = require("express");
const cors = require("cors");
const { verifyFireBaseToken } = require("../lib/firebase");
const router = express.Router();
require("dotenv").config();

const mongodb = require("mongodb");

const api = async (postsDB, commentsDB, usersDB) => {
  router.post("/blog-post", verifyFireBaseToken, async (req, res) => {
    const post = req.body;
    post.createdAt = new Date();
    post.updatedAt = new Date();
    const result = await postsDB.insertOne(post);
    res.send(result);
  });

  router.get("/blog-posts", async (req, res) => {
    const size = parseInt(req.query.size);
    const query = {};

    const cursor = postsDB.find(query);
    const posts = await cursor.toArray();
    await posts.reverse();
    if (size) {
      return res.send(posts.slice(0, size));
    } else {
      return res.send(posts);
    }
  });

  router.patch("/blog/:id", verifyFireBaseToken, async (req, res) => {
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
  router.get("/blog/search", async (req, res) => {
    const { title, category } = req.query;
    const query = {};
    if (title?.trim()) {
      query.title = { $regex: title?.trim(), $options: "i" };
    }
    if (category) {
      query.category = category;
    }
    const cursor = postsDB.find(query);
    const result = await cursor.toArray();
    if (!result) {
      return res.status(404).send({ message: "Post not found" });
    }
    result.reverse();
    res.send(result);
  });

  router.get("/blog/:id", async (req, res) => {
    const id = req.params.id;
    const query = { _id: new mongodb.ObjectId(id) };
    const post = await postsDB.findOne(query);
    if (post) {
      return res.send(post);
    } else {
      return res.status(404).send({ message: "Post not found" });
    }
  });

  // wishlist

  router.get("/wishlist/:id", async (req, res) => {
    const id = req.params.id;
    if (!id) {
      return res.status(400).send({ message: "User ID is required" });
    }

    const post = await postsDB.find().toArray();
    if (!post) {
      return res.status(404).send({ message: "Post not found" });
    }
    const filtered = [];
    post.map((po) => {
      if (po?.wishlist?.includes(id)) {
        filtered.push(po);
      }
    });
    res.send(filtered);
  });

  router.patch("/wishlist/:id", verifyFireBaseToken, async (req, res) => {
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
    if (result?.wishlist?.includes(uid)) {
      return res.send(result);
    }
    if (!result?.wishlist) {
      result.wishlist = [uid];
    } else {
      result.wishlist.push(uid);
    }
    await postsDB.updateOne(query, { $set: result });
    res.send(result);
  });

  router.patch(
    "/wishlist/remove/:id",
    verifyFireBaseToken,
    async (req, res) => {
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
    }
  );

  // comments
  router.post("/blog/:id/comment", verifyFireBaseToken, async (req, res) => {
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
  router.get("/blog/:id/comments", async (req, res) => {
    const id = req.params.id;
    const query = { blogId: id };
    const cursor = commentsDB.find(query);
    const comments = await cursor.toArray();
    if (!comments || comments.length === 0) {
      return res.send([]);
    }
    res.send(comments);
  });

  return router;
};
module.exports = api;
