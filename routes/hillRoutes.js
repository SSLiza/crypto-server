const express = require("express");
const router = express.Router();
const multer = require("multer");
const hillController = require("../controllers/hillController");

const upload = multer({ dest: "uploads/" });

router.post("/encrypt", upload.single("file"), hillController.encrypt);
router.post("/decrypt", upload.single("file"), hillController.decrypt);

module.exports = router;