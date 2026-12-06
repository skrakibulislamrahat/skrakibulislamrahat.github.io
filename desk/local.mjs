const KEY='private-desk.ledger.v1';
const PASSWORD_HASH='6526b512dc3e2d928f5564c3141cf9df63384536d929b2abe6b04984f7d0ebd6';

export async function matchesPassword(password) {
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(password));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')===PASSWORD_HASH;
}

export class BrowserLedger {
  constructor(storage=globalThis.localStorage) {this.storage=storage;}

  read() {
    const saved=this.storage.getItem(KEY);
    if(saved===null)return null;
    let envelope;
    try {envelope=JSON.parse(saved);} catch {throw Error('Cannot read the saved records in this browser. No data was replaced.');}
    return {envelope,revision:saved};
  }

  async write(envelope,expected) {
    const saved=JSON.stringify(envelope);
    if(saved.length>4900000)throw Error('Ledger too large. Download a backup before adding more entries.');
    const save=async()=>{
      if(this.storage.getItem(KEY)!==expected)throw Error('Records changed in another tab or were cleared. Refresh before editing again.');
      try {this.storage.setItem(KEY,saved);}
      catch {throw Error('Could not save in this browser. Check storage permissions and free space.');}
      return saved;
    };
    const locks=globalThis.navigator?.locks;
    return locks?locks.request(KEY,save):save();
  }
}
