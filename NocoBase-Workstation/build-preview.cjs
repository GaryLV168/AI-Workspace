// Build with node build-preview.cjs. Only the three public UI files are included.
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'public',name),'utf8').replace(/\r\n/g,'\n');
const html=read('index.html')
 .replace('<html lang=', '<html data-preview lang=')
 .replace('<link rel="stylesheet" href="./desk.css">',()=>'<style>\n'+read('desk.css')+'\n</style>')
 .replace('<script src="./desk.js"></script>',()=>'<script>\n'+read('desk.js')+'\n</script>');
if (!html.includes('data-preview')||html.includes('./desk.js')||html.includes('./desk.css'))throw Error('Preview build failed');
const out=path.join(__dirname,'index.html');
if (process.argv.includes('--check')){
 if(fs.readFileSync(out,'utf8').replace(/\r\n/g,'\n')!==html)throw Error('Refresh the preview with node build-preview.cjs');
}else fs.writeFileSync(out,html);
