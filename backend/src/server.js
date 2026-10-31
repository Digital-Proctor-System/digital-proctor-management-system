
const app = require("./app");
const config = require("./config/env");

app.listen(config.port, () => {
  console.log(
    `Digital Proctor Management API running on port ${config.port}`
  );
});
