const authService = require('../services/auth.service');

const login = async (req, res) => {
  const result = await authService.login(req.clientId, req.body.username, req.body.password);
  res.json(result);
};

module.exports = {login};
