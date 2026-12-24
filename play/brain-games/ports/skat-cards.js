// The Skat pack: jacks are the best trumps, and tens rank just below aces.
export const ranks=[1,7,8,9,10,11,12,13]
export const points=c=>({1:11,10:10,13:4,12:3,11:2})[c.rank]||0
export const plain=[7,8,9,12,13,10,1]
