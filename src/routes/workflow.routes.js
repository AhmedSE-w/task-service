const express = require('express');
const {createWorkflow, listWorkflows} = require('../controllers/workflow.controller');
const {authenticate, requireAdmin} = require('../middlewares/auth.middleware');

const router = express.Router();

router.post('/v1/workflows', authenticate, requireAdmin, createWorkflow);
router.get('/v1/workflows', authenticate, listWorkflows);

module.exports = router;
