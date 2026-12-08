const mongoose = require("mongoose");
require("dotenv").config();

const Todo = require("./models/Todo");

const test = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        const todo = await Todo.create({
            title: "My first todo"
        });

        console.log("Todo created:", todo);

        const todos = await Todo.find();

        console.log("Saved todos:", todos);

    } catch (error) {
        console.log(error.message);
    } finally {
        await mongoose.disconnect();
    }
};

test();