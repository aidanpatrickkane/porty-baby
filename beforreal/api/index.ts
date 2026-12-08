const express = require("express");
const addImage = require("./routes/addImage");
const getImages = require("./routes/getImages");
const signUpload = require("./routes/signUpload");

const app = express();

app.use(express.json({ limit: "2mb" }));

app.use("/add-image", addImage);
app.use("/get-images", getImages);
app.use("/sign-upload", signUpload);

module.exports = app;