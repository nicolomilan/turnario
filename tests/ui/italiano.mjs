// Italiano rimasto in un testo tradotto: le parole che stanno nelle frasi italiane del dizionario e mai nelle traduzioni di quella lingua.
import fs from 'node:fs';
export const LINGUE=['en','de','fr','es','pt','nl','pl','el','hr'];
export const diz=l=>JSON.parse(fs.readFileSync(new URL('../../lingue/'+l+'.json',import.meta.url),'utf8'));
const parole=s=>String(s).replace(/<[^>]*>|\{[^}]*\}/g,' ').toLowerCase().match(/[a-zà-ÿ]{2,}/g)||[];
// tolte: nomi e testi scritti dalle persone, che restano come sono
export function italiano(l,tolte=[]){const D=diz(l),IT=new Set(),SUE=new Set(tolte.flatMap(parole)),val=x=>typeof x==='string'?parole(x).forEach(w=>SUE.add(w)):x&&typeof x==='object'&&Object.values(x).forEach(val);
  for(const k in D.f){parole(k).forEach(w=>IT.add(w));val(D.f[k])}for(const k in D.c)D.c[k].forEach(x=>val(x[2]));val(D.d);
  return t=>parole(t).filter(w=>IT.has(w)&&!SUE.has(w))}
