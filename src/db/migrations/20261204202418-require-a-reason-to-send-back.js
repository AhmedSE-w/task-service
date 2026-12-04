'use strict';

// Migration 20261108092527 wrote the "send back" move (in_review -> in_progress) twice
// into the default workflows: first WITHOUT a required reason, then with one.
// transitionTask uses the first match, so a task could be sent back without a reason.
// This writes the default moves again, with "send back" only once (reason required),
// the same as src/services/default-workflow.js today.
const TRANSITIONS = [
  {from: 'to_do', to: 'in_progress', by: ['assignee']},
  {from: 'in_progress', to: 'in_review', by: ['assignee']},
  {from: 'in_review', to: 'done', by: ['reviewer', 'manager', 'admin']},
  {
    from: 'in_review',
    to: 'in_progress',
    by: ['reviewer', 'manager', 'admin'],
    required: ['reason'],
  },
  ...['to_do', 'in_progress', 'in_review'].map((from) => ({
    from,
    to: 'blocked',
    by: ['manager', 'admin'],
  })),
  ...['to_do', 'in_progress', 'in_review'].map((from) => ({
    from,
    to: 'cancelled',
    by: ['manager', 'admin'],
  })),
];

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      'UPDATE workflows SET transitions = :transitions WHERE is_default = true',
      {replacements: {transitions: JSON.stringify(TRANSITIONS)}},
    );
  },

  // Nothing to undo: going back would bring the bug back.
  async down() {},
};
