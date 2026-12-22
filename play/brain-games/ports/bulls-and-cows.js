export function start(mode){
  const pool=[...'0123456789']
  let secret=''
  while(secret.length<(mode==='short'?3:4))secret+=pool.splice(Math.floor(Math.random()*pool.length),1)[0]
  return {secret,guesses:[],input:''}
}
export function score(secret,guess){
  let bulls=0,cows=0
  for(let i=0;i<guess.length;i++){
    if(guess[i]===secret[i])bulls++
    else if(secret.includes(guess[i]))cows++
  }
  return {bulls,cows}
}
export function over(s){return s.guesses.at(-1)===s.secret||s.guesses.length>=10}
export function enter(s,key){
  if(over(s))return s
  if(key==='Backspace')return {...s,input:s.input.slice(0,-1)}
  if(key==='Enter'&&s.input.length===s.secret.length)return {...s,input:'',guesses:[...s.guesses,s.input]}
  if(/^\d$/.test(key)&&!s.input.includes(key)&&s.input.length<s.secret.length)return {...s,input:s.input+key}
  return s
}
