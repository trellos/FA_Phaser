const fs = require('fs');
// Read b64 from the game canvas via preview eval output
// Usage: node .decode.js <b64file>
const b64 = fs.readFileSync(process.argv[2] || '.screenshot_b64.txt', 'utf8').trim();
fs.writeFileSync('screenshot_menu.jpg', Buffer.from(b64, 'base64'));
console.log('Saved screenshot_menu.jpg:', fs.statSync('screenshot_menu.jpg').size, 'bytes');
