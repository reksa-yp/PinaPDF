export const target = d => d.sel.size ? d.pages.filter(P => d.sel.has(P.id)) : [d.pages[d.page - 1]];
