const User = require('./models/user.model');

const findByUsername = async (clientId, username) => {
  return User.findOne({where: {client_id: clientId, username}});
};

module.exports = {findByUsername};
