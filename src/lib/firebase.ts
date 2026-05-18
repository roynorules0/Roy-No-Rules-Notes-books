import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';

let db: any;
let auth: any;

async function initFirebase() {
  try {
    const firebaseConfig = (await import('../../firebase-applet-config.json' as any)).default;
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    auth = getAuth(app);

    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error: any) {
        if (error.message?.includes('the client is offline')) {
          console.error("Firebase is offline. Check configuration.");
        }
      }
    };
    testConnection();
  } catch (e) {
    console.warn("Firebase configuration not found. App running in mock mode.");
  }
}

initFirebase();

export { db, auth };
