
const dotenv = require("dotenv");
const path = require("path");

// Load the backend's .env file.
dotenv.config({
  path: path.resolve(__dirname, "../../.env"),
});

// Read a required environment variable.
function getRequiredEnv(name) {
  const value = process.env[name];

  if (!value || value.trim() === "") {
    throw new Error(`Configuration error: ${name} is required.`);
  }

  return value.trim();
}

// Read and validate a port number.
function getPort(name) {
  const value = getRequiredEnv(name);

  if (!/^\d+$/.test(value)) {
    throw new Error(`Configuration error: ${name} must be a number.`);
  }

  const port = Number(value);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `Configuration error: ${name} must be between 1 and 65535.`
    );
  }

  return port;
}

const config = {
  port: getPort("PORT"),

  database: {
    host: getRequiredEnv("DB_HOST"),
    port: getPort("DB_PORT"),
    name: getRequiredEnv("DB_NAME"),
    user: getRequiredEnv("DB_USER"),
    password: getRequiredEnv("DB_PASSWORD"),
  },

  auth: {
    jwtSecret: getRequiredEnv("JWT_SECRET"),
    jwtExpiresIn: getRequiredEnv("JWT_EXPIRES_IN"),
  },

  // Gmail credentials are optional until email sending is configured.
  email: {
    user: process.env.EMAIL_USER?.trim() || "",
    appPassword: process.env.EMAIL_APP_PASSWORD?.trim() || "",
  },
};

module.exports = config;
