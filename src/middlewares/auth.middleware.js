const crypto = require('crypto');
const clientDal = require('../dal/client.dal');
const {readToken} = require('../services/token');

const hashApiKey = (apiKey) => {
  return crypto.createHash('sha256').update(apiKey).digest('hex');
};

// Which app is calling?
const checkApiKey = async (req, res, next) => {
  const apiKey = req.header('x-api-key');
  if (!apiKey) {
    return res.status(401).json({error: 'x-api-key header is required'});
  }

  const client = await clientDal.findByApiKeyHash(hashApiKey(apiKey));
  if (!client) {
    return res.status(401).json({error: 'Invalid API key'});
  }

  req.clientId = client.id;
  next();
};

// Which user is calling? The id and the role come only from the signed token.
const checkToken = (req, res, next) => {
  const [type, token] = (req.header('authorization') || '').split(' ');
  if (type.toLowerCase() !== 'bearer' || !token) {
    return res.status(401).json({error: 'Please log in'});
  }

  let user;
  try {
    user = readToken(token);
  } catch {
    return res.status(401).json({error: 'Your login is not valid or has expired'});
  }

  if (user.client_id !== req.clientId) {
    return res.status(401).json({error: 'This login belongs to another app'});
  }

  req.userId = user.sub;
  req.userRole = user.role;
  next();
};

const authenticate = [checkApiKey, checkToken];

const requireAdmin = (req, res, next) => {
  if (req.userRole !== 'admin') {
    return res.status(403).json({error: 'Only an admin can do this'});
  }
  next();
};

const requireManager = (req, res, next) => {
  if (!['manager', 'admin'].includes(req.userRole)) {
    return res.status(403).json({error: 'Only a manager can do this'});
  }
  next();
};

module.exports = {authenticate, checkApiKey, hashApiKey, requireAdmin, requireManager};
