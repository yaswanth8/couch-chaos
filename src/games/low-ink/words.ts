const BARE = /^(eyeglasses|binoculars|handcuffs|headphones|mountains|scissors|spaghetti|curly fries|intestines|peas in a pod|grapes|broccoli|cotton candy|ketchup|shampoo|perfume|caviar|coral|DNA)$/;
/** "a kite", "an owl", "scissors". */
export const an = (w: string) => (BARE.test(w) ? w : /^(the|Batman|map|Eiffel)/.test(w) ? `the ${w}`.replace('the map', 'a map').replace('the Batman', 'a Batman')
  : `${/^([aeio]|umb|unc|hour)/i.test(w) ? 'an' : 'a'} ${w}`);
