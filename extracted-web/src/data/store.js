// IndexedDB local: migraciones conservan registros anteriores sin vaciar la base.
import{validateProject,validateSetting,normalizeImportPayload,migrateProject}from'./schema.js';
const DB_NAME='electropro-local',DB_VERSION=1;let db=null;
export async function openStore(){
  if(db)return db;
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,DB_VERSION);
    req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('projects'))d.createObjectStore('projects',{keyPath:'id'});if(!d.objectStoreNames.contains('settings'))d.createObjectStore('settings',{keyPath:'key'})};
    req.onsuccess=()=>{db=req.result;db.onversionchange=()=>{db.close();db=null};resolve(db)};req.onerror=()=>reject(req.error);
  });
}
const run=async(store,mode,fn)=>{const d=await openStore();return new Promise((res,rej)=>{const tx=d.transaction(store,mode);const r=fn(tx.objectStore(store));tx.oncomplete=()=>res(r?r.result:undefined);tx.onabort=()=>rej(tx.error||new Error('Transacción IndexedDB abortada'));tx.onerror=()=>rej(tx.error||new Error('Error de transacción IndexedDB'))})};
const assertValid=(errors,label)=>{if(errors.length)throw new TypeError(`${label}: ${errors[0]}`)};
export const saveProject=async(p)=>{assertValid(validateProject(p),'Proyecto rechazado');await run('projects','readwrite',s=>s.put(p));return p};
export const listProjects=()=>run('projects','readonly',s=>s.getAll());
export const deleteProject=(id)=>run('projects','readwrite',s=>s.delete(id));
export const getSetting=async(key)=>{const r=await run('settings','readonly',s=>s.get(key));return r?r.value:undefined};
export const putSetting=(key,value)=>{assertValid(validateSetting(key,value),'Ajuste rechazado');return run('settings','readwrite',s=>s.put({key,value}))};
export async function exportAll(){const projects=await listProjects();const settings=await run('settings','readonly',s=>s.getAll());return{app:'electropro',exportedAt:new Date().toISOString(),projects,settings}}
export async function importAll(json){ // combina por ID; projects + settings se aplican juntos o no se aplican
  const parsed=typeof json==='string'?JSON.parse(json):json;
  const data=normalizeImportPayload(parsed);
  const projects=data.projects.map(migrateProject);const settings=data.settings||[];const d=await openStore();
  return new Promise((resolve,reject)=>{
    const tx=d.transaction(['projects','settings'],'readwrite');let settled=false;
    const fail=(error)=>{if(settled)return;settled=true;reject(error)};
    tx.oncomplete=()=>{if(!settled){settled=true;resolve(projects.length)}};
    tx.onabort=()=>fail(tx.error||new Error('Importación cancelada; no se aplicaron cambios'));
    tx.onerror=()=>fail(tx.error||new Error('Falló la importación; no se aplicaron cambios'));
    try{
      const ps=tx.objectStore('projects'),ss=tx.objectStore('settings');
      for(const project of projects)ps.put(project);
      for(const setting of settings)ss.put(setting);
    }catch(error){try{tx.abort()}catch{}fail(error)}
  });
}
