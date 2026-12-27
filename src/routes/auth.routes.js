const express = require('express');
const {login} = require('../controllers/auth.controller');
const {checkApiKey} = require('../middlewares/auth.middleware');

const router = express.Router();

router.post('/v1/login', checkApiKey, login);

module.exports = router;
