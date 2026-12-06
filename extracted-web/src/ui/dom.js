export const escapeHTML=(s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const $=(sel,root=typeof document!=='undefined'?document:null)=>root?root.querySelector(sel):null;
