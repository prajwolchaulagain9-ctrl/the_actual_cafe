const fs = require('fs');
const path = require('path');

const dir = 'd:/actual_product/cafepro-nepal/frontend/components/landing';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.tsx'));

for (const file of files) {
  const filePath = path.join(dir, file);
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Replace white/xx with pure/xx
  content = content.replace(/white\/([0-9]+)/g, 'pure/');
  
  // Replace text-white with text-pure
  content = content.replace(/text-white(?![\w-])/g, 'text-pure');
  
  // Replace bg-white with bg-pure
  content = content.replace(/bg-white(?![\w-])/g, 'bg-pure');
  
  // Replace border-white with border-pure
  content = content.replace(/border-white(?![\w-])/g, 'border-pure');
  
  // Replace shadow-white with shadow-pure
  content = content.replace(/shadow-white(?![\w-])/g, 'shadow-pure');
  
  fs.writeFileSync(filePath, content);
}
console.log('Replacements complete');
