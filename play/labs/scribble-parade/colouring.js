// Original line art, drawn in a 512-unit square. Thumbnails and ink share the paths.
// Draw opaque paper over overlapping contours, then lift the paper off the ink.
const brown = "#60361f", paper = "#ffffff", light = "#fff9e8";
const cabinet = new Map();
export function thumbnail(id) {
  if (!cabinet.has(id)) cabinet.set(id, illustrate(id,240).toDataURL("image/webp",.92));
  return cabinet.get(id);
}
export function daily(pages, date = new Date()) {
  const pool = pages.filter(p=>!p.free || p.bonusPool);
  const day = Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()) / 86400000;
  return pool[((day % pool.length)+pool.length)%pool.length];
}
function illustrate(id,size) {
  const canvas = document.createElement("canvas");
  canvas.width=canvas.height=size;
  const g=canvas.getContext("2d");
  g.scale(size/512,size/512);
  g.lineJoin=g.lineCap="round";
  const at=(x,y,s,angle,fn)=>{g.save();g.translate(x,y);g.rotate(angle);g.scale(s,s);fn();g.restore()};
  const mirror=fn=>{fn();g.save();g.translate(512,0);g.scale(-1,1);fn();g.restore()};
  function draw(p,fill=paper,w=5) {
    if(fill){g.fillStyle=fill;g.fill(p)}
    if(w){g.strokeStyle=brown;g.lineWidth=w;g.stroke(p)}
  }
  const path=(d,fill=paper,w=5)=>draw(new Path2D(d),fill,w);
  const line=(d,w=4)=>path(d,null,w);
  function oval(x,y,a,b=a,r=0,fill=paper,w=5){
    const p=new Path2D();p.ellipse(x,y,a,b,r,0,Math.PI*2);draw(p,fill,w);
  }
  function box(x,y,w,h,r=14) {
    const p=new Path2D();p.roundRect(x,y,w,h,r);draw(p);
  }
  const dot=(x,y,r,fill=brown)=>oval(x,y,r,r,0,fill,0);
  function eye(x,y,r=17){
    oval(x,y,r,r*1.15,0,brown,0);dot(x-r*.33,y-r*.49,r*.29,light);
    dot(x+r*.45,y+r*.26,r*.116,light);
    at(x,y,r/17,0,()=>line("M-16 -25 Q-4 -36 10 -30",3.4));
  }
  function smile(x,y,s=1){
    at(x,y,s,0,()=>{
      path("M-21 0 Q0 8 21 0 Q15 27 0 26 Q-16 27 -21 0Z",brown,3);
      path("M-13 17 Q0 8 13 17 Q0 32 -13 17Z",paper,2);
      line("M-25 3 l6 -7 M19 -4 l6 7",3);
    });
  }
  function happy(x,y,s=1) {
    at(x,y,s,0,()=>{eye(-49,0,13);eye(49,0,13);smile(0,9,.83)});
  }
  function star(x,y,r,n=5,k=.52){
    const p=new Path2D();
    for(let j=0;j<n*2;j++){const a=j*Math.PI/n-Math.PI/2,d=j%2?r*k:r;p.lineTo(x+d*Math.cos(a),y+d*Math.sin(a))}
    p.closePath();draw(p,paper,Math.min(5,r*.14));
  }
  const heart=(x,y,s=1)=>at(x,y,s,0,()=>path("M0 26 C-72 -17 -17 -50 0 -22 C17 -50 72 -17 0 26Z",paper,5));
  function flower(x,y,r){
    for(let i=0;i<6;i++){const a=i*Math.PI/3;oval(x+r*.62*Math.sin(a),y+r*.62*Math.cos(a),r*.28,r*.43,-a,paper,3.5)}
    oval(x,y,r*.34,r*.34,0,paper,3.5);
  }
  const leaf=(x,y,s=1,a=0)=>at(x,y,s,a,()=>{path("M0 0 Q-9 -50 47 -46 Q50 3 0 0Z");line("M0 0L28 -27",3)});
  function cloud(x,y,s=1){
    at(x,y,s,0,()=>path("M-54 13 C-83 11 -73 -34 -41 -24 C-33 -68 30 -62 32 -24 C73 -35 79 14 46 14Z",paper,5));
  }
  function sun(x,y,s=1){
    at(x,y,s,0,()=>{for(let i=0;i<10;i++)at(0,0,1,i*.628,()=>line("M0 -48 V-65",6));oval(0,0,35)});
  }
  function fruit(x,y,s=1) {
    at(x,y,s,0,()=>{path("M0 -25 C-56 -54 -40 36 0 54 C40 36 56 -54 0 -25Z");
      path("M-38 -30 Q-20 -45 -10 -38 Q0 -62 10 -38 Q30 -43 38 -30 L12 -22 L0 -9 L-11 -22Z");
      for(const [a,b] of [[-18,-4],[19,-3],[0,8],[-10,24],[12,23]])dot(a,b,2.8)});
  }
  function stalk(x,y,s=1,a=0){
    at(x,y,s,a,()=>{oval(0,0,27,50);
      line("M-14 -40 Q-21 1 -12 37 M0 -49 V35 M14 -41 Q23 -2 13 37 M-23 -22 Q0 -17 23 -22 M-27 -5 Q0 1 27 -5 M-24 14 Q0 19 24 14",3);
      path("M0 51 Q-32 46 -34 8 Q-6 12 0 51Z");path("M0 51 Q32 46 36 6 Q8 10 0 51Z")});
  }
  function chef(){
    path("M191 110 L182 74 C139 68 148 14 199 32 C220 1 286 2 309 33 C358 11 377 69 332 75 L323 110Z");
    line("M187 85 Q256 73 328 85 M225 76L217 59 M285 76L293 55");
  }
  function bow(x,y,s=1){
    at(x,y,s,0,()=>{path("M0 0 C-74 -60 -68 49 0 15 C65 50 76 -55 0 0Z");oval(0,7,14,16);line("M-14 7 L-28 4 M14 7 L28 4",3)});
  }
  function glasses(y){
    mirror(()=>{oval(192,y,45,42,0,null,6);line('M145 '+y+' l-22 -20',5)});
    line('M237 '+y+' q19 -12 38 0',5);
  }
  function paw(x,y,s=1) {
    at(x,y,s,0,()=>{oval(0,0,49,35);line("M-18 29 Q-21 17 -16 10 M6 34 Q1 21 8 12",3.5)});
  }
  function ears(type){
    mirror(()=>{
      if(type==='rabbit'){
        path("M141 168 C75 -3 175 -41 203 144Z");
        path("M156 143 C115 14 159 16 179 145Z",paper,4);
      }else if(type==='floppy'){
        path("M149 133 C48 111 33 310 106 302 Q145 283 149 133Z");
      }else if(type==='point'){
        path("M99 196 C80 135 65 11 112 29 Q181 50 219 124Z");
        path("M118 163 Q90 9 178 115Z",paper,4);
      }else if(type==='wide'){
        oval(109,192,84,99,-.41);oval(109,192,61,73,-.41);
      }else if(type==='round'||type==='mouse'){
        const r=type==='mouse'?78:54;
        oval(136,125,r);oval(136,125,r*.63);
      }
    });
  }
  function animal(type){
    const bird=['penguin','jay','hen','owl','eagle'].includes(type);
    const ear=({corgi:'point',fox:'point',tiger:'round',cat:'point',rabbit:'rabbit',mouse:'mouse',pig:'floppy',elephant:'wide',squirrel:'point',bulldog:'point',panda:'round',bear:'round',cub:'round',lion:'round'})[type];
    const y=type==='rabbit'?226:200;
    if(type==='fox'||type==='squirrel'){
      path(type==='fox'?"M308 445 C430 510 511 358 452 267 Q374 312 308 445Z":"M314 422 C474 499 525 249 410 249 C339 252 362 343 407 312 Q417 372 314 365Z");
      if(type==='fox')line("M386 351 L410 357 407 330 436 344 443 321 465 335");
    }
    if(type==='tiger'||type==='cat'){
      path("M321 431 Q422 438 414 348 C402 284 471 281 466 349 Q465 474 327 460Z");
      line("M418 324L462 322 M416 366L463 375 M395 406L431 430");
    }
    if(type==='mouse')line("M337 442 C504 489 485 307 428 370 Q405 411 440 393",8);
    if(type==='turtle'){oval(259,361,161,109);oval(259,361,146,95);mirror(()=>line("M112 367 L153 344 183 396 162 428"))}
    if(type==='lion')for(let i=0;i<14;i++)oval(256+146*Math.sin(i*.449),211+132*Math.cos(i*.449),53);
    if(type==='owl')mirror(()=>path("M117 143L76 47Q156 55 193 117Z"));
    if(type==='jay')path("M181 107 Q175 57 116 36 Q198 16 262 75 L226 27 Q293 26 313 120Z");
    if(ear)ears(ear);
    if(type==='octopus'){
      mirror(()=>{path("M258 276 C282 483 199 509 166 446 C124 475 79 453 85 411 C16 410 25 338 70 351 Q105 375 124 313Z");line("M166 446 Q142 413 171 387 M85 411 Q83 385 110 384");oval(66,374,9);oval(118,424,10);oval(205,446,9)});
    }else{
      oval(256,355,112,114);
      if(type==='panda')for(let i=0;i<3;i++)box(147,333+i*30,218,39,19);
      else if(bird||['cat','bear','rabbit','pig','squirrel','fox','tiger'].includes(type))oval(256,375,75,85);
      mirror(()=>{
        if(bird)path("M165 286 Q93 305 103 421 Q175 406 187 320Z");
        else path("M164 294 Q110 324 123 392 C135 439 197 409 193 361 L205 314Z");
        paw(181,444,bird?.89:1);
      });
    }
    at(0,y-200,1,0,()=>{
      if(type==='octopus')path("M146 291 C65 243 96 38 253 38 C420 38 455 241 366 291 Q261 371 146 291Z");
      else if(type==='owl'||type==='turtle')oval(256,190,149,129);
      else path("M118 194 C114 34 393 29 394 194 Q415 211 406 236 L420 231 Q413 267 391 272 L399 278 C343 339 160 332 112 276 L123 273 Q91 262 94 230 L107 235 Q99 215 118 194Z");
      if(['corgi','fox','cat','tiger','jay','bulldog'].includes(type))
        path("M106 240 Q138 213 180 223 Q236 230 242 99 Q256 75 270 99 Q276 230 332 223 Q376 213 406 240 C388 339 124 339 106 240Z");
      if(type==='penguin')path("M256 153 C194 53 108 177 131 244 C164 342 362 341 381 244 C405 154 317 65 256 153Z");
      if(type==='panda')mirror(()=>oval(182,194,51,40,-.94));
      if(type==='tiger'||type==='cat')mirror(()=>{path("M126 151 l45 7 -49 16Z");path("M146 119 l46 21 -59 -3Z")});
      if(type==='turtle')mirror(()=>{oval(203,119,11);oval(175,136,7)});
      if(type==='hen')path("M191 86 C162 47 195 25 221 47 C231 1 287 6 283 49 C333 22 346 72 307 85Z");
      if(type==='eagle')mirror(()=>line("M141 260 L157 284 165 272 184 293 192 284 207 300"));
      if(type==='owl')mirror(()=>oval(191,192,61,63));
      eye(192,196,type==='octopus'?25:19);eye(320,196,type==='octopus'?25:19);
      if(type==='owl'||type==='mouse')glasses(195);
      if(type==='elephant'){
        mirror(()=>path("M214 231 L194 269 Q231 265 233 240Z"));
        path("M229 217 C210 391 375 332 337 278 Q324 266 309 284 Q272 318 283 217");
        line("M231 246 Q250 255 270 250 M236 269 L263 275 M317 277 Q322 298 340 293",3.5);
      }else if(bird){
        path("M223 228 Q256 187 289 228 Q256 285 223 228Z");line("M225 228 Q256 239 287 228");
      }else if(['turtle','octopus'].includes(type))smile(256,221,1.34);
      else{
        if(type==='pig'){oval(256,228,44,26);dot(240,226,6);dot(272,226,6)}
        else {path("M234 225 C228 207 284 207 278 225 Q256 254 234 225Z",brown,2);line("M256 238 V252")}
        smile(256,258,1.23);
        if(type!=='pig')mirror(()=>line("M256 248 Q232 275 209 246"));
        if(['tiger','cat','mouse'].includes(type))mirror(()=>line("M179 237 L119 224 M180 250 L120 258",3.3));
      }
      if(type==='corgi'){line("M110 197 C104 18 408 18 402 197",18);g.strokeStyle=paper;g.lineWidth=9;g.stroke(new Path2D("M110 197 C104 18 408 18 402 197"));mirror(()=>stalk(112,191,1.14,.31))}
      if(type==='cub') {path("M142 116 C137 34 258 6 315 63 Q365 62 380 115Z");box(150,99,196,24,12)}
      if(type==='bulldog'||type==='jay'||type==='penguin')chef();
      if(type==='squirrel')line("M211 117 Q230 88 252 114 Q260 82 283 101");
    });
    if(type==='corgi'){
      path("M149 289 Q256 350 363 289 L358 320 Q256 374 154 320Z");oval(256,349,29);line("M264 336 C235 327 235 376 264 361",6);
    }else if(type==='rabbit'){
      leaf(253,369,.68,-.55);leaf(253,368,.61,.32);path("M219 383 Q223 351 288 371 Q304 400 253 478 Q233 463 219 383Z");line("M220 390 L243 397 M284 414 L266 415",3);
    }else if(type==='squirrel'){oval(256,393,49,55);box(200,337,112,34);leaf(251,338,.65)}
    else if(type==='pig'){oval(227,398,67,50,-.39);path("M251 377 L388 309 L403 335 L266 408Z");oval(238,397,21);line("M206 403 L217 428")}
    else if(type==='turtle'){line("M254 398V451",10);oval(254,366,46);line("M249 369 C245 350 274 350 271 368 C265 397 216 389 225 355 C234 323 294 329 290 369")}
    else if(type==='cub'){box(179,348,154,84,20);line("M181 363H331 M182 417H330 M190 365L224 417 256 365 288 417 320 365")}
    else if(type==='bear'){path("M183 97L164 31 221 61 258 20 296 61 349 31 329 97Z");oval(256,65,13);heart(256,385,1.25)}
    else if(type==='octopus')star(256,352,56);
    else if(type==='owl'){path("M256 357Q208 333 156 351V427Q220 412 256 438Q292 412 356 427V351Q302 333 256 357Z");line("M256 358 V435 M174 371L231 373 M281 373L338 371")}
    else if(type==='mouse'){oval(266,391,90,47,-.24);for(let i=0;i<4;i++)oval(211+i*34,399-i*8,11)}
    else if(type==='fox'){box(188,338,136,89,22);mirror(()=>{box(181,304,22,72);oval(193,357,7)});heart(256,386,.74)}
    else if(type==='lion'){line("M168 320 Q256 400 344 320",9);star(256,374,30)}
    else if(type==='eagle'){path("M177 397L324 320 351 366 194 427Z");line("M201 384L220 414 M304 333L330 376")}
    else if(type==='panda')fruit(253,343,.66);
    else if(type==='tiger'){oval(256,388,42);star(256,388,33,4,.45)}
    else if(type==='elephant'){oval(256,391,48);oval(256,391,37);line("M256 366V392L276 403")}
    else if(type==='jay'){box(213,350,86,67,12);line("M242 351V417M270 351V417M214 372H298M214 395H298")}
    else bow(256,336,1.08);
  }
  const animals={corgi:"corgi","ted-e-bear":"bear","foxy-lox":"fox","hop-tart":"rabbit","panda-cake":"panda","pork-ulele":"pig","fe-line-mignon":"cat","eggs-benedict":"hen","honey-beats":"cub","belgian-waffle":"jay",nutmeg:"squirrel","sub-zero":"penguin","octo-pop":"octopus","tick-tusk":"elephant","stripe-scout":"tiger","shelly-pop":"turtle","french-toast":"bulldog",lionnaise:"lion","vincent-van-mouse":"mouse","professor-hooten":"owl","captain-beakon":"eagle"};
  function meadow(){
    path("M24 455Q145 364 243 411Q380 347 488 439L488 488H24Z");
    flower(98,435,29);flower(421,442,35);leaf(396,478,.54,-1.4);
  }
  function sky(){sun(82,86,.83);cloud(395,100,1.16);cloud(135,177,.67)}
  function wheel(x,y,r){oval(x,y,r);oval(x,y,r*.61);oval(x,y,r*.2)}
  function sail(x,y,s){at(x,y,s,0,()=>{
    path("M-179 56H182L117 137H-126Z");line("M-151 95H151 M-5 -160V55",7);
    path("M-5 -157L65 -135 -5 -114Z");path("M-25 -105L-146 35H-25Z");path("M16 -105Q119 -52 141 35H16Z");
    star(65,-1,24);oval(-85,92,15);oval(87,92,15)
  })}
  function wave(y){for(let i=0;i<5;i++)at(26+i*92,y,1,0,()=>line("M0 0Q46 38 92 0",5))}
  if(animals[id])animal(animals[id]);
  else switch(id){
    case "maple-stretch":
      meadow();path("M143 467 Q150 374 202 325 L211 195 H301 L322 341 Q369 387 363 467Z");
      mirror(()=>{path("M195 125L174 55L196 49L224 116Z");oval(183,49,19);path("M159 126 Q63 60 46 91 Q74 169 142 176Z");line("M84 107L138 145");oval(188,461,51,26)});
      oval(256,166,128,99);oval(256,227,95,51);eye(198,157);eye(314,157);mirror(()=>oval(225,210,7,9));smile(256,231,.97);
      for(const [x,y,r] of [[219,99,12],[276,91,14],[351,191,13],[161,190,12],[242,305,16],[279,345,17],[223,414,20],[270,449,15]])oval(x,y,r);
      box(178,344,153,36);path("M294 354Q341 378 377 387L349 425Q309 410 294 354Z");break;
    case "sundae":
      oval(256,449,98,25);box(220,330,72,116);path("M66 236Q94 397 256 394Q418 397 446 236Z");
      mirror(()=>oval(181,213,90));oval(256,135,85);fruit(264,66,.84);box(53,225,406,45,22);happy(256,316,1.14);break;
    case "toast":
      oval(256,415,227,58);oval(256,413,181,37);
      path("M114 385V183C1 64 206 31 256 57C339 19 514 80 396 183V385Q256 422 114 385Z");
      path("M139 366V175C67 85 193 54 256 83C320 51 457 92 373 175V366Q256 394 139 366Z");
      box(224,113,80,64);happy(256,245,1.6);fruit(396,390,.95);break;
    case "cupcake":
      path("M84 249H428L369 455H143Z");for(let i=0;i<5;i++)line('M'+(131+i*62)+' 263 L'+(169+i*43)+' 453');
      box(54,191,404,99,49);box(93,127,326,88,43);path("M133 151 Q140 76 237 83 L266 32 Q373 70 373 151Z");happy(256,192,1.11);heart(256,356,1.38);break;
    case "pizza":
      oval(256,251,215);oval(256,251,185);
      for(let j=0;j<8;j++)at(256,251,1,j*Math.PI/4,()=>{line("M0 0V-185");oval(47,-116,35);oval(39,-129,6);oval(59,-107,7);leaf(14,-48,.54,.33)});
      oval(256,251,35);break;
    case "cocoa":
      oval(244,422,208,42);oval(364,278,104,89);oval(372,278,63,50);
      path("M75 175H382 Q405 437 232 417Q61 437 75 175Z");oval(229,176,154,49);oval(229,182,128,30);
      box(140,133,61,58);box(231,135,68,60);happy(227,284,1.45);heart(233,367,.8);
      mirror(()=>line("M189 98 C117 68 210 60 155 24",8));break;
    case "donut":
      oval(256,256,210);path("M80 240 C56 140 166 61 258 77 C389 59 464 192 429 258 Q397 319 357 268 Q329 260 321 319 Q306 406 254 336 Q226 283 193 340 Q152 373 138 296 Q132 251 80 240Z");
      oval(256,239,65);for(let j=0;j<10;j++)at(256,239,1,j*.628,()=>box(-9,-146,18,39,9));star(63,65,29);star(440,451,33);break;
    case "pancakes":
      oval(256,421,233,52);for(let i=0;i<4;i++)box(68+i*4,335-i*57,376-i*8,79,39);
      path("M75 192 C71 64 449 64 437 192 Q369 210 359 283 Q346 338 317 281 L310 219 Q256 242 214 218 L208 253 Q177 296 158 252 L142 206Z");
      box(213,99,96,57);fruit(359,107,.92);happy(234,334,1.1);break;
    case "lemonade":
      path("M319 184L355 53L444 24L453 43L375 74L340 188Z");path("M113 130H398L364 455H146Z");
      line("M122 209 Q185 182 247 207 T388 208");box(172,179,67,79);box(277,158,65,74);happy(255,303,1.3);
      oval(131,143,91);oval(131,143,74);for(let i=0;i<4;i++)at(131,143,1,i*.785,()=>line("M0 -74V74"));leaf(100,82,.93,-1.36);break;
    case "picnic":
      box(31,318,450,155,20);for(let i=1;i<6;i++)line('M'+(32+75*i)+' 320v152');line("M32 393H481");
      oval(243,246,142,183);oval(243,244,120,157);oval(190,208,81,106,-.41);line("M112 172L199 149M138 214L222 194",8);fruit(292,219,1.65);
      path("M72 240H427L384 398H116Z");box(58,226,382,46);line("M97 316H406 M108 360H395 M136 272L160 397 M209 272L217 397 M295 272L282 397 M365 272L342 397");bow(253,280,1.24);break;
    case "balloon":
      cloud(80,334,.73);cloud(413,93,.85);path("M196 396L123 251H389L316 396Z");
      path("M205 338C-52 126 165 23 256 32C448 17 499 186 307 338Z");mirror(()=>line("M228 338 Q55 109 256 32 M247 337 Q191 150 256 32"));
      box(188,385,136,86);line("M188 409H324");heart(256,189,1.62);break;
    case "sailboat":sky();sail(254,280,1.21);wave(435);wave(470);break;
    case "train":
      line("M26 453H485 M26 477H485");box(57,227,388,165);box(84,130,64,105);box(66,108,101,43);box(243,98,187,216);box(218,74,245,44);box(278,142,113,106,26);box(43,342,414,49);
      wheel(126,398,49);wheel(259,382,65);wheel(391,398,51);oval(111,70,19);oval(162,43,26);star(148,284,40);break;
    case "rocket":
      star(66,86,31);star(443,198,29);star(71,266,24);
      at(260,232,1,.46,()=>{path("M-70 104Q-181 128 -135 216L-43 153H43L135 216Q181 128 70 104Z");
        path("M-52 157C-146 28 -53 -154 0 -211Q141 -15 52 157Z");line("M-66 -102H66 M-74 111H74");oval(0,-8,64);oval(0,-8,47);happy(0,-9,.53);path("M-37 160Q-57 217 0 262Q57 217 37 160Z")});break;
    case "car":
      cloud(123,88,1.05);sun(416,81,.8);box(74,376,361,44);path("M44 379Q12 260 103 243 Q213 28 365 239Q483 231 461 379Z");
      path("M143 240Q217 86 324 240Z");line("M227 164V238");oval(425,293,20);wheel(136,373,61);wheel(365,373,61);heart(249,312,1.04);break;
    case "submarine":
      box(225,72,64,120);box(219,57,118,49);path("M113 256L27 187V356L113 294Z");
      oval(283,268,193,122);for(let x=164;x<408;x+=119){oval(x,260,47);oval(x,260,33)}
      wave(435);wave(470);oval(415,96,27);oval(376,45,12);break;
    case "plane":
      cloud(414,422,.83);cloud(89,96,.84);path("M184 226L276 56L327 55L307 230Z");
      path("M34 121L99 121L157 220Q396 147 472 253 Q511 335 124 304Q79 285 34 121Z");
      for(let i=0;i<4;i++)oval(182+i*53,243,17);
      path("M197 292 L329 292L267 446L196 446Z");line("M386 216V310 M208 387H289");star(102,207,23);break;
    case "lighthouse":
      sky();path("M70 436Q185 345 451 435L453 478H70Z");path("M186 420L216 145H299L337 420Z");
      path("M210 207L305 161L310 215L203 263Z M195 333L319 281L324 335L189 389Z");
      box(190,95,134,79);path("M168 98L256 24L344 98Z");line("M231 98V174 M281 98V174");box(233,363,54,57,22);wave(460);break;
    case "castle":
      mirror(()=>{box(96,50,12,110);path("M102 45L182 71L102 90Z");box(45,173,118,274);path("M33 181L104 81L176 181Z");box(84,213,42,69,20);line("M46 356H162 M46 398H162")});
      box(163,134,186,211);path("M142 141L256 28L370 141Z");star(256,192,31);
      path("M135 452V260H180V287H220V260H290V287H334V260H377V452Z");box(210,334,92,118,45);line("M256 335V452");break;
    case "garden":sun(94,72,.68);cloud(413,89,.86);meadow();
      for(const [x,y,r] of [[134,245,77],[376,248,86],[250,133,106]]){
        line('M'+x+' 420V'+y,9);leaf(x,355,.91);leaf(x,392,.78,-1.72);flower(x,y,r);happy(x,y,.34)
      }break;
    case "butterfly":
      mirror(()=>{path("M239 220C83 -132 -67 268 159 281C24 378 201 533 245 348Z");
        oval(136,177,58,83,-.56);heart(137,180,.83);oval(176,353,42,55,.36);flower(175,353,27);
        line("M239 166Q217 70 176 67");oval(174,67,13)});
      oval(256,299,42,114);line("M215 276H297 M217 325H295 M225 368H287");oval(256,192,64);happy(256,196,.76);break;
    case "mushroom":
      meadow();path("M157 431L181 156H337L373 431Z");path("M48 221Q24 175 149 87Q265 -25 372 95Q510 197 455 223Z");
      oval(164,150,32);oval(276,96,43);oval(381,162,34);box(222,302,85,129,40);dot(285,376,6);mirror(()=>{oval(203,263,24);line("M203 239V287M179 263H227",3)});break;
    case "rainbow":
      for(let i=0;i<5;i++){const r=223-i*33;path('M'+(256-r)+' 326a'+r+' '+r+' 0 1 1 '+(2*r)+' 0Z')}
      mirror(()=>{cloud(119,342,1.42);heart(132,420,.83)});star(258,389,41);sun(402,79,.74);break;
    case "whale":
      cloud(111,120,.9);path("M378 280Q360 189 419 169Q427 202 422 226Q444 182 485 199Q482 269 420 283C392 472 23 421 41 263Q62 113 223 170Q325 194 378 280Z");
      line("M49 320 Q145 268 205 319T385 330 M125 309V367 M186 310V390 M244 344V389");eye(140,249,19);
      path("M216 153C192 78 117 77 174 49Q221 26 235 110Q271 26 306 62Q331 114 252 153Z");wave(437);wave(469);break;
    case "snail":
      meadow();oval(223,279,155);line("M147 353C69 231 202 122 289 209C385 325 177 384 184 275Q192 227 247 254",8);
      path("M49 392Q115 351 319 371Q385 343 350 216Q409 171 454 224Q511 475 317 441Q107 440 49 392Z");
      line("M364 196L344 128M420 199L449 122",9);oval(343,114,22);oval(451,108,22);oval(397,229,79);happy(397,228,.94);heart(360,380,.75);break;
    case "beehive":
      line("M44 100Q259 49 464 89",16);leaf(121,85,.95);leaf(420,85,.79,-1.71);box(241,76,32,98);
      for(let i=0;i<5;i++){const x=158-25*Math.min(i,3);box(x,127+57*i,512-2*x,69,31)}
      oval(256,332,59,70);oval(256,332,38,51);flower(406,417,48);flower(89,399,38);break;
    case "moon":
      star(83,91,39);star(437,168,47);star(344,64,28);
      path("M308 43C13 38 8 444 266 447Q403 458 458 302Q181 389 308 43Z");
      line("M118 225 Q145 249 174 225 M144 238L144 250");smile(188,278,.86);cloud(186,431,1.6);cloud(349,392,1.12);break;
    case "tree":
      meadow();path("M184 462L217 288L155 208L199 201L256 258L313 184L356 219L298 305L324 462Z");
      path("M101 279C17 246 38 161 92 155C69 72 167 51 200 79C250 5 352 48 364 91C451 61 479 159 443 191C501 256 389 318 341 277Q269 336 213 287Q160 333 101 279Z");
      for(const [x,y] of [[130,201],[209,135],[269,225],[369,172]])fruit(x,y,.75);heart(254,370,.78);break;
    case "fish":
      path("M156 205Q228 52 313 172L379 221L471 136Q419 253 471 363L368 304Q250 432 149 320Z");
      oval(222,256,174,121);eye(130,241,25);line("M82 287Q195 357 201 137");
      for(let x=231;x<369;x+=55)for(let y=190;y<346;y+=67)at(x,y,1,0,()=>line("M0 -28Q47 0 0 29"));
      oval(74,105,29);oval(141,56,16);oval(360,417,33);break;
    default:throw Error('No illustration for '+id);
  }
  return canvas;
}

// The same paths supply the colouring boundaries and the printable line layer.
// Partition at full resolution, once per open page, never once per thumbnail.
export function drawingKit(id) {
  const n=1024,ink=illustrate(id,n),ctx=ink.getContext('2d');
  const im=ctx.getImageData(0,0,n,n),d=im.data,ids=new Uint16Array(n*n);
  const wall=65535,regions={0:{box:[0,0,n,n],area:0}};
  for(let i=0;i<ids.length;i++){
    const j=i*4;
    if (!d[j+3]) continue;
    if (d[j]===255 && d[j+2]===255) d[j+3]=0;
    else if (d[j]<255) {
      d[j+3]=Math.min(d[j+3],Math.round((255-d[j])*255/159));
      d[j]=96;d[j+1]=54;d[j+2]=31;
    }
    if(d[j+3]>95)ids[i]=wall;
  }
  const stack=new Int32Array(n*n);
  let key=0,top;
  function push(i){if(!ids[i]){ids[i]=key;stack[top++]=i}}
  for(let start=0;start<ids.length;start++){
    if(ids[start])continue;
    let l=n,t=n,r=0,b=0,area=0;
    key++;top=0;push(start);
    while(top){
      const i=stack[--top],x=i% n,y=i>>10;
      area++;l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);
      if(x)push(i-1);if(x<n-1)push(i+1);if(y)push(i-n);if(y<n-1)push(i+n);
    }
    regions[key]={box:[l,t,r+1,b+1],area};
  }
  for(let i=0;i<ids.length;i++)if(ids[i]===wall){ids[i]=0;regions[0].area++}
  ctx.putImageData(im,0,0);
  return {id,flat:true,ink,ids,meta:{regions},masks:{}};
}
