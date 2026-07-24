const parse = require("pg-connection-string").parse;
require("dotenv").config();

const env = (key, defaultValue) => process.env[key] || defaultValue;

const config = process.env.DATABASE_URL ? parse(process.env.DATABASE_URL) : {};

module.exports = () => ({
  defaultConnection: "default",
  connections: {
    default: {
      connector: "bookshelf",
      settings: {
        client: "postgres",
        host: config.host || env("DATABASE_HOST"),
        port: config.port || env("DATABASE_PORT"),
        database: config.database || env("DATABASE_NAME"),
        username: config.user || env("DATABASE_USERNAME"),
        password: config.password || env("DATABASE_PASSWORD"),
        ssl: false,
        schema: "public",
      },
      options: {
        ssl: false,
      },
    },
  },
});
