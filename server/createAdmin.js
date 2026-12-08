const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const User = require("./models/User");

// Run locally: node createAdmin.js "<name>" "<email>" "<password>"
const createAdmin = async () => {
    const [, , name, email, password] = process.argv;

    if (!name || !email || !password) {
        console.log('Usage: node createAdmin.js "<name>" "<email>" "<password>"');
        process.exit(1);
    }

    try {
        await mongoose.connect(process.env.MONGO_URI);

        const normalizedEmail = email.trim().toLowerCase();
        const existingUser = await User.findOne({ email: normalizedEmail });

        if (existingUser) {
            existingUser.role = "admin";
            await existingUser.save();
            console.log(`Existing user ${normalizedEmail} updated to admin`);
        } else {
            const hashedPassword = await bcrypt.hash(password, 10);
            await User.create({
                name: name.trim(),
                email: normalizedEmail,
                password: hashedPassword,
                role: "admin"
            });
            console.log(`Admin account created for ${normalizedEmail}`);
        }
    } catch (err) {
        console.error("Failed to create admin:", err.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
};

createAdmin();
