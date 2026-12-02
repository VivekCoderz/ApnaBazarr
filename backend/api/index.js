// Vercel serverless entry: every request is routed here (see backend/vercel.json)
// and handled by the same Express app that `node server.js` runs locally.
module.exports = require('../server');
