// Creates server/.env with a random JWT secret. Safe to run again: never overwrites.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const server = path.join(__dirname, '..', 'server');
const target = path.join(server, '.env');

if (fs.existsSync(target)) {
  console.log('server/.env already exists - left unchanged.');
} else {
  const example = fs.readFileSync(path.join(server, '.env.example'), 'utf8');
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(target, example.replace('replace_with_a_long_random_value', secret));
  console.log('Created server/.env with a new JWT secret.');
}
