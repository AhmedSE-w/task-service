const express = require('express');
const {listUsers} = require('../controllers/user.controller');
const {authenticate, requireManager} = require('../middlewares/auth.middleware');

const router = express.Router();

router.get('/v1/users', authenticate, requireManager, listUsers);

module.exports = router;
