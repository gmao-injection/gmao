// Lien entre la GMAO et Firebase : connexion par mot de passe + base Firestore.
// Expose window.GMAO = { auth, db, onError } avec la même forme de base que la version Claude.
import { initializeApp } from 'firebase/app';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  sendPasswordResetEmail, connectAuthEmulator
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache,
  collection, doc, onSnapshot, setDoc, deleteDoc, connectFirestoreEmulator
} from 'firebase/firestore';

const app = initializeApp(window.GMAO_FIREBASE);
const auth = getAuth(app);
auth.languageCode = 'fr';
let fs;
try {
  fs = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true
  });
} catch (e) {
  fs = initializeFirestore(app, { localCache: memoryLocalCache(), ignoreUndefinedProperties: true });
}

// Tests sur ce poste uniquement : faux serveur Firebase local.
const q = new URLSearchParams(location.search);
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && q.get('emu')) {
  connectAuthEmulator(auth, 'http://127.0.0.1:' + (q.get('ap') || 9099), { disableWarnings: true });
  connectFirestoreEmulator(fs, '127.0.0.1', +(q.get('fp') || 8080));
}

// Firestore refuse les listes dans des listes : on les emballe à l'écriture et on les déballe à la lecture.
const W = '~a';
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const enc = v => Array.isArray(v) ? v.map(x => Array.isArray(x) ? { [W]: enc(x) } : enc(x))
  : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) : v;
const dec = v => Array.isArray(v) ? v.map(dec)
  : isObj(v) ? (Object.keys(v).length === 1 && W in v ? dec(v[W]) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dec(x)])))
  : v;

const err = e => { const o = new Error((e && e.message) || 'erreur'); o.code = e && e.code; return o; };
let report = () => {};

// Écriture : la copie locale est à jour tout de suite ; on n'attend pas le serveur sans réseau.
const soft = p => new Promise((res, rej) => {
  let done = false;
  const t = setTimeout(() => { done = true; res(); }, navigator.onLine ? 4000 : 0);
  p.then(() => { if (!done) { done = true; clearTimeout(t); res(); } },
    e => { const m = err(e); if (!done) { done = true; clearTimeout(t); rej(m); } else report(m); });
});

const wrapQ = s => ({
  empty: s.empty, size: s.size,
  metadata: { fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites },
  docs: s.docs.map(d => { const x = dec(d.data()); return { id: d.id, exists: true, data: () => x }; })
});
const wrapD = s => {
  const ex = s.exists(), x = ex ? dec(s.data()) : undefined;
  return { id: s.id, exists: ex, metadata: { fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites }, data: () => x };
};

// On prévient la GMAO quand les données changent, et une fois quand le serveur a confirmé (même sans changement).
const listenQ = (ref, n, e) => {
  let last = null;
  return onSnapshot(ref, { includeMetadataChanges: true }, s => {
    const fc = s.metadata.fromCache;
    if (last !== null && fc === last && s.docChanges().length === 0) return;
    last = fc; n(wrapQ(s));
  }, x => e && e(err(x)));
};
const listenD = (ref, n, e) => {
  let last = null, lastJ = null;
  return onSnapshot(ref, { includeMetadataChanges: true }, s => {
    const fc = s.metadata.fromCache, j = s.exists() ? JSON.stringify(s.data()) : '';
    if (last !== null && fc === last && j === lastJ) return;
    last = fc; lastJ = j; n(wrapD(s));
  }, x => e && e(err(x)));
};

const ref = (c, id) => ({
  set: d => soft(setDoc(doc(fs, c, id), enc(d))),
  delete: () => soft(deleteDoc(doc(fs, c, id)))
});
const db = {
  collection: c => ({ onSnapshot: (n, e) => listenQ(collection(fs, c), n, e), doc: id => ref(c, id) }),
  doc: p => { const [c, id] = p.split('/'); return { onSnapshot: (n, e) => listenD(doc(fs, c, id), n, e), ...ref(c, id) }; }
};

const MSG = {
  'auth/invalid-credential': 'Adresse e-mail ou mot de passe incorrect.',
  'auth/invalid-login-credentials': 'Adresse e-mail ou mot de passe incorrect.',
  'auth/wrong-password': 'Adresse e-mail ou mot de passe incorrect.',
  'auth/user-not-found': 'Adresse e-mail ou mot de passe incorrect.',
  'auth/invalid-email': "Cette adresse e-mail n'est pas valide.",
  'auth/missing-password': 'Tapez votre mot de passe.',
  'auth/missing-email': 'Tapez votre adresse e-mail.',
  'auth/user-disabled': 'Ce compte a été désactivé.',
  'auth/too-many-requests': "Trop d'essais : attendez quelques minutes avant de réessayer.",
  'auth/network-request-failed': 'Pas de connexion internet : vérifiez le réseau.'
};
const say = e => MSG[e && e.code] || 'La connexion a échoué : réessayez.';

window.GMAO = {
  db,
  onError: f => { report = f; },
  auth: {
    onChange: f => onAuthStateChanged(auth, u => f(u ? { email: u.email || '' } : null)),
    user: () => auth.currentUser && auth.currentUser.email,
    signIn: (m, p) => signInWithEmailAndPassword(auth, String(m || '').trim(), p || '').then(() => null, say),
    reset: m => sendPasswordResetEmail(auth, String(m || '').trim()).then(() => null, say),
    signOut: () => signOut(auth)
  }
};
