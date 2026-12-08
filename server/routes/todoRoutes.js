const express = require("express");
const Todo = require("../models/Todo");

const router = express.Router();

router.post("/", async (req, res) => {
    try {
        const todo = await Todo.create({
            title: req.body.title
        });

        res.status(201).json(todo);

    } catch (err) {
        res.status(400).json({
            message: err.message
        });
    }
});


router.get("/", async (req, res) => {
    try {
        const todos = await Todo.find();

        res.status(200).json(todos);

    } catch (err) {
        res.status(500).json({
            message: err.message
        });
    }
});


router.put("/:id", async (req, res) => {
    try {
        const todo = await Todo.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );
        
        if (!todo) {
            return res.status(404).json({
                message: "Todo not found"
            });
        }

        res.status(200).json(todo);
        
    } catch (err) {
        res.status(400).json({
            message: err.message
        });
    }
});


router.delete("/:id", async (req, res) => {
    try {
        const todo = await Todo.findByIdAndDelete(
            req.params.id
        );
        
        if (!todo) {
            return res.status(404).json({
                message: "Todo not found"
            });
        }

        res.status(200).json({
            message: "Todo deleted successfully"
        });
        
    } catch (err) {
        res.status(400).json({
            message: err.message
        });
    }
});

module.exports = router;