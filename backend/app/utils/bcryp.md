node -e "const b = require('bcrypt'); b.hash('Admin1234!', 10).then(h => console.log(h))"

pnpm add bcrypt
pnpm add -D @types/bcrypt