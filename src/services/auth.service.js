const userDal = require('../dal/user.dal');
const {countTry, clearTries} = require('./login-tries');
const {checkPassword} = require('./password');
const {createToken} = require('./token');

// Checked when the username does not exist. Without it that answer would come back faster,
// and the time alone would tell which usernames exist.
const NO_USER_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

const login = async (clientId, username, password) => {
  const key = `${clientId}:${username}`;
  countTry(key);

  const user = await userDal.findByUsername(clientId, username);
  const correct = await checkPassword(password, user ? user.password_hash : NO_USER_HASH);

  // The same message for both cases, so nobody can find out which usernames exist.
  if (!user || !correct) {
    const error = new Error('Wrong username or password');
    error.status = 401;
    throw error;
  }

  clearTries(key);
  return {
    token: createToken(user),
    user: {username: user.username, name: user.name, role: user.role},
  };
};

module.exports = {login};
