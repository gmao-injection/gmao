# Outils

- `fb-src.js` : lien entre la GMAO et Firebase (connexion, base). Pour refaire `fb.js` :
  `npm install firebase@11 esbuild` puis
  `npx esbuild outils/fb-src.js --bundle --minify --format=iife --target=es2019 --legal-comments=none --outfile=fb.js`
- `icons.py` : refait les icônes (`python3 outils/icons.py . police-grasse.ttf`).
- `firestore.rules.exemple` : modèle des règles d'accès à coller dans Firebase
  (Firestore Database, onglet Règles), avec les adresses des techniciens autorisés.
  Les vraies adresses ne sont pas dans ce dépôt.
- Après une modification du programme, changer `const C = 'gmao-vN'` dans `sw.js`
  pour que les appareils reprennent une copie neuve.
