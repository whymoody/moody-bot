const fs = require("fs");
const path = require("path");

const databasePath = path.resolve(
  process.env.DB_PATH || path.join(__dirname, "..", "db", "database.db"),
);

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

module.exports = databasePath;
