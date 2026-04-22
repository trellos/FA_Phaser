const fs = require('fs');
const b64 = fs.readFileSync('.screenshot_b64.txt','utf8').trim();
fs.writeFileSync('screenshot_menu.jpg', Buffer.from(b64,'base64'));
console.log('saved', fs.statSync('screenshot_menu.jpg').size, 'bytes');
