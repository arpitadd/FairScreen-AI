const mongoose = require("mongoose");
const env = require("./env");

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(env.mongoUri);
    console.log(`[Backend] MongoDB connected: ${conn.connection.host}`);
  } catch (err) {
    console.error(`[Backend] MongoDB connection error: ${err.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
