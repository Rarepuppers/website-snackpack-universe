import recruit0 from "./recruit-0.webp";
import recruit1 from "./recruit-1.webp";
import recruit2 from "./recruit-2.webp";
import recruit3 from "./recruit-3.webp";
import recruit4 from "./recruit-4.webp";
import recruit5 from "./recruit-5.webp";
import recruit6 from "./recruit-6.webp";
import recruit7 from "./recruit-7.webp";
import recruit8 from "./recruit-8.webp";
import recruit9 from "./recruit-9.webp";
import recruit10 from "./recruit-10.webp";
import recruit11 from "./recruit-11.webp";
import recruit12 from "./recruit-12.webp";
export const recruits = [recruit0,recruit1,recruit2,recruit3,recruit4,recruit5,recruit6,recruit7,recruit8,recruit9,recruit10,recruit11,recruit12];
export const callsigns = ["Ember","Nova","Echo","Frost","Viper","Tempest","Atlas","Flint","Circuit","Titan","Onyx","Sol","Ion"];

export function selectBackdrop(original:string){
  if(typeof window === "undefined") return original;
  const params = new URLSearchParams(window.location.search);
  if(params.has("screen") || !["title","menu"].includes(params.get("flow")??"title")) return original;
  const list = [original,...recruits];
  let index = Math.floor(Math.random()*list.length);
  try {
    const last = sessionStorage.getItem("bastion.backdrop");
    if (!navigator.onLine) return list[Number(last)] ?? original;
    if(last === String(index)) index = (index+1+Math.floor(Math.random()*(list.length-1)))%list.length;
    sessionStorage.setItem("bastion.backdrop",String(index));
  } catch { /* Private browsing can disable storage. */ }
  return list[index]!;
}
