const User = require('./models/user.model');

const findByUsername = async (clientId, username) => {
  return User.findOne({where: {client_id: clientId, username}});
};

// Never the password hash: this list leaves the service.
const findUsers = async (clientId) => {
  return User.findAll({
    where: {client_id: clientId},
    attributes: ['username', 'name', 'role'],
    order: [['name', 'ASC']],
  });
};

module.exports = {findByUsername, findUsers};
