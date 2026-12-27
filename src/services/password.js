const crypto = require('crypto');
const {promisify} = require('util');

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

// The salt is random, so two users with the same password get different hashes.
const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, KEY_LENGTH);
  return `${salt}:${key.toString('hex')}`;
};

const checkPassword = async (password, passwordHash) => {
  const [salt, savedKey] = passwordHash.split(':');
  const key = await scrypt(password, salt, KEY_LENGTH);
  return crypto.timingSafeEqual(key, Buffer.from(savedKey, 'hex'));
};

module.exports = {hashPassword, checkPassword};
