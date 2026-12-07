import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { BrokerConfig, Development, LandingPage, Lead, Property } from '../types/realestate';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<{ ok: boolean; offline?: boolean }> {
  if (connectionTested) return { ok: true };
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return { ok: false, offline: true };
    }
    return { ok: true };
  }
}

export async function signInWithGoogleFirebase(): Promise<{ user: User; idToken: string }> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const idToken = await cred.user.getIdToken();
  return { user: cred.user, idToken };
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export function getFirebaseProjectInfo() {
  return {
    projectId: firebaseConfig.projectId,
    databaseId: firebaseConfig.firestoreDatabaseId,
    authDomain: firebaseConfig.authDomain,
  };
}

// Optional Firestore sync helpers (used when signed into Firebase Auth as verified admin)
export async function syncConfigToFirestore(config: BrokerConfig): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const path = 'settings/main';
  try {
    await setDoc(doc(db, 'settings', 'main'), {
      ...config,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncPropertyToFirestore(prop: Property): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const path = `properties/${prop.id}`;
  try {
    await setDoc(doc(db, 'properties', prop.id), {
      ...prop,
      ownerId: auth.currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePropertyFromFirestore(id: string): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const path = `properties/${id}`;
  try {
    await deleteDoc(doc(db, 'properties', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncDevelopmentToFirestore(dev: Development): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const path = `developments/${dev.id}`;
  try {
    await setDoc(doc(db, 'developments', dev.id), {
      ...dev,
      ownerId: auth.currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncLandingToFirestore(lp: LandingPage): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const path = `landingPages/${lp.id}`;
  try {
    await setDoc(doc(db, 'landingPages', lp.id), {
      ...lp,
      ownerId: auth.currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitPublicLeadToFirestore(lead: Lead): Promise<void> {
  const path = `leads/${lead.id}`;
  try {
    await setDoc(doc(db, 'leads', lead.id), {
      ...lead,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking fallback when API endpoint already stored the lead
  }
}

export async function fetchPublishedPropertiesFromFirestore(): Promise<Property[]> {
  const path = 'properties';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'publicado'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Property);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
