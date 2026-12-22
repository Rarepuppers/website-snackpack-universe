// Compare the delivered artwork, not just filenames in the shared master folder.
const fs=require('node:fs')
const path=require('node:path')
module.exports=(volume,output,assets)=>{
  const app='snackpack-brain-games'+(volume===1?'':'-vol-'+volume)
  for(const asset of assets){
    const bytes=fs.readFileSync(path.resolve(__dirname,'../../../apps',app,'assets/game-ui',asset+'.png'))
    const file=path.join(output,path.basename(asset)+'.png')
    if(process.argv.includes('--check')){
      if(!bytes.equals(fs.readFileSync(file)))throw Error('Rebuild '+file)
    }else fs.writeFileSync(file,bytes)
  }
}
