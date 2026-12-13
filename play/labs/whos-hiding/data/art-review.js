// Village Green is live. The parade costumes remain in isolated review.
export function dressReview(made) {
  const {place,huntId,figures,targets}=made;
  if (place==='bakery-hills' && huntId===1) {
    Object.assign(figures[221],{extra:'musician',rot:.34});
    figures[209].rot=.94;
    figures[241].rot=-.95;
    figures[159].castPose='wave';
    return;
  }
  if (place!=='snackville' || ![3,4].includes(huntId)) return;
  const parcel = targets.find(id=>figures[id].look==='parcel');
  figures[parcel].variant = huntId===3 ? 'mailBundle' : 'tallGift';
  const crew = huntId===3 ? [224,362,401] : [35,284,597];
  for (const id of crew) {
    Object.assign(figures[id],{extra:targets.includes(id)?'marshal':'crew',held:'none',pose:'point'});
  }
  // Let reviewers see the new portraits immediately, preserving all figure IDs.
  const featured = huntId===3 ? [parcel,224] : [parcel];
  made.targets = [...featured,...targets.filter(id=>!featured.includes(id))];
}
