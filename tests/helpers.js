const {createToken} = require('../src/services/token');

// The headers of a logged in user, without going through the login every time.
const headersFor = (client, username, role) => ({
  'x-api-key': client.apiKey,
  authorization: `Bearer ${createToken({client_id: client.id, username, role})}`,
});

module.exports = {headersFor};
