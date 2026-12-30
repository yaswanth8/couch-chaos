/** Long riddles get smaller type, so they always fit. */
export const size = (te: string) => (te.length > 72 ? 'long' : te.length > 44 ? 'mid' : 'short');
