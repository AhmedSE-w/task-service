'use strict';

const {hashPassword} = require('../../services/password');

const USERS = [
  {username: 'majed', name: 'Majed', role: 'admin'},
  {username: 'omar', name: 'Omar', role: 'admin'},
  {username: 'ali', name: 'Ali', role: 'manager'},
  {username: 'maha', name: 'Maha', role: 'manager'},
  {username: 'nasser', name: 'Nasser', role: 'manager'},
  {username: 'dana', name: 'Dana', role: 'manager'},
  {username: 'ahmed', name: 'Ahmed', role: 'worker'},
  {username: 'hisham', name: 'Hisham', role: 'worker'},
  {username: 'faisal', name: 'Faisal', role: 'worker'},
  {username: 'mona', name: 'Mona', role: 'worker'},
  {username: 'sara', name: 'Sara', role: 'worker'},
  {username: 'salma', name: 'Salma', role: 'worker'},
  {username: 'khalid', name: 'Khalid', role: 'worker'},
  {username: 'noura', name: 'Noura', role: 'worker'},
  {username: 'yousef', name: 'Yousef', role: 'worker'},
  {username: 'lama', name: 'Lama', role: 'worker'},
  {username: 'salman', name: 'Salman', role: 'worker'},
  {username: 'huda', name: 'Huda', role: 'worker'},
  {username: 'turki', name: 'Turki', role: 'worker'},
  {username: 'reem', name: 'Reem', role: 'worker'},
];

module.exports = {
  async up(queryInterface) {
    // The password is not written here because this repository is public.
    const password = process.env.DEMO_USERS_PASSWORD;
    if (!password) throw new Error('DEMO_USERS_PASSWORD is not set');

    const [clients] = await queryInterface.sequelize.query(
      "SELECT id FROM clients WHERE name = 'Portal'",
    );
    const [saved] = await queryInterface.sequelize.query(
      'SELECT username FROM users WHERE client_id = :clientId',
      {replacements: {clientId: clients[0].id}},
    );

    // The seeders run on every start and hashing is slow on purpose,
    // so hash only for the users who are not saved yet.
    const savedNames = saved.map((user) => user.username);
    const newUsers = USERS.filter((user) => !savedNames.includes(user.username));
    if (newUsers.length === 0) return;

    const rows = [];
    for (const user of newUsers) {
      rows.push({
        ...user,
        client_id: clients[0].id,
        password_hash: await hashPassword(password),
        created_at: new Date(),
        updated_at: new Date(),
      });
    }
    await queryInterface.bulkInsert('users', rows);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', {username: USERS.map((user) => user.username)});
  },
};
