const path=require('node:path');
const app=path.join(__dirname,'workbench');
process.chdir(app);
const cli=require('./workbench/node_modules/@nocobase/cli-v1/src/util');
cli.initEnv();
cli.generateAppDir();
process.env.APP_HOST='127.0.0.1';
process.env.APP_PORT='13081';
if(process.argv[2]==='postinstall'){
  require('./workbench/node_modules/@nocobase/cli-v1/src/cli').parseAsync(process.argv);
}else{
  require('./workbench/node_modules/@nocobase/app/lib/index.js');
}
