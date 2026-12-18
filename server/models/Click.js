const mongoose = require("mongoose");

const clickSchema = new mongoose.Schema({
    linkId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Link",
        required: true,
        index: true
    },
    time: {
        type: Date,
        default: Date.now,
        index: true
    },
    referrer: {
        type: String,
        default: "Direct",
        trim: true
    },
    device: {
        type: String,
        default: "Desktop",
        trim: true
    }
});

module.exports = mongoose.model("Click", clickSchema);
