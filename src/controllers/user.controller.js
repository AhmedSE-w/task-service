const userService = require('../services/user.service');

const listUsers = async (req, res) => {
  const users = await userService.listUsers(req.clientId);
  res.json(users);
};

module.exports = {listUsers};
