const express = require("express");
const addImage = require("./routes/addImage");
const getImages = require("./routes/getImages");

const app = express();

app.use(express.json({ limit: "2mb" }));

app.use("/add-image", addImage);
app.use("/get-images", getImages);

module.exports = app;