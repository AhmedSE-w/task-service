const jwt = require('jsonwebtoken');

const ALGORITHM = 'HS256';
const EXPIRES_IN = '8h';

const createToken = (user) => {
  return jwt.sign({client_id: user.client_id, role: user.role}, process.env.JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: user.username,
    expiresIn: EXPIRES_IN,
  });
};

// Throws when the token was changed, is expired, or was signed with another secret.
const readToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET, {algorithms: [ALGORITHM]});
};

module.exports = {createToken, readToken};
