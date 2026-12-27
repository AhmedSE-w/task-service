const MAX_WRONG_TRIES = 5;
const WAIT_MINUTES = 15;

// How many wrong tries each username had lately.
// It is kept in the memory of the server, so a restart clears it.
const tries = new Map();

const removeOldTries = () => {
  for (const [key, {until}] of tries) {
    if (until <= Date.now()) tries.delete(key);
  }
};

// Called before the password is checked, so many tries sent at the same moment are counted too.
const countTry = (key) => {
  removeOldTries();
  const {count, until} = tries.get(key) || {count: 0};

  if (count >= MAX_WRONG_TRIES) {
    const minutes = Math.ceil((until - Date.now()) / 60000);
    const error = new Error(`Too many wrong tries. Please wait ${minutes} min and try again`);
    error.status = 429;
    throw error;
  }

  tries.set(key, {count: count + 1, until: Date.now() + WAIT_MINUTES * 60000});
};

const clearTries = (key) => {
  tries.delete(key);
};

module.exports = {countTry, clearTries};
