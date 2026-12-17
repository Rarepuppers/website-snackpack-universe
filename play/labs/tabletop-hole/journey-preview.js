// Optional tour after the free Kitchen. Only rendered stills enter the preview.
// It never constructs a paid level or changes the player's checkpoint.
import { assetURL } from "./assets.js";

const stops = [
  ["city", "Outgrow the city"],
  ["earth", "Swallow Earth"],
  ["galaxies", "Reach the galaxies"]
];

export function previewJourney(show, back, unlock, still) {
  show(`<section class="cosmic-preview" aria-label="Cosmic Journey preview">
    <div class="preview-frame">
      ${stops.map(([key,title])=>`<img src="${assetURL("assets/art/journey/"+key+".webp")}" alt="${title}" hidden>`).join("")}
      <span class="eyebrow">Full Game · Preview</span>
      <h2 id="preview-title" aria-live="polite"></h2>
    </div>
    <div class="actions split">
      <button class="btn" id="preview-back">Back</button>
      <button class="btn primary" id="preview-next">Next</button>
    </div>
    <button class="btn" id="journey-reward">Full Game · All 18 areas</button>
  </section>`);
  const root=document.querySelector(".cosmic-preview");
  const images=root.querySelectorAll("img");
  const next=root.querySelector("#preview-next");
  let index=-1;
  function advance() {
    if(index===images.length-1) return back();
    index++;
    images.forEach((image,i)=>{image.hidden=i!==index;});
    root.querySelector("h2").textContent=stops[index][1];
    const last=index===images.length-1;
    next.textContent=last?"Done":"Next";
    // Animation lifetime is bound to the sheet. Replacing it cancels playback.
    if (!last && !still() && images[index].animate) {
      const shot=index;
      const motion=images[index].animate(
        [{opacity:.45,transform:"scale(1)"},{opacity:1,offset:.14},{transform:"scale(1.065)"}],
        {duration:3000,fill:"forwards"});
      motion.onfinish=()=>{
        if(root.isConnected && shot===index && !still() && !document.hidden) advance();
      };
    }
  }
  root.querySelector("#preview-back").onclick=back;
  root.querySelector("#journey-reward").onclick=unlock;
  next.onclick=advance;
  advance();
  next.focus({preventScroll:true});
}
