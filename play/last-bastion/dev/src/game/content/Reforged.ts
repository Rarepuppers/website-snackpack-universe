export const arms=["reforged-arms-0","reforged-arms-1","reforged-arms-2","reforged-arms-3"] as const;
export const cast=(clip:{sheet:string})=>clip.sheet.replace("ascendancy","reforged");
