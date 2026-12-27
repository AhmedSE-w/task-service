const userDal = require('../dal/user.dal');

const listUsers = async (clientId) => {
  return userDal.findUsers(clientId);
};

module.exports = {listUsers};
