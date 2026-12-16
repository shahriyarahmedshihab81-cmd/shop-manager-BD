import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { Store, StoreMember, UserProfile } from '../types';
import { createSafeId, createStoreSlug, normalizeBDPhone } from '../lib/formatters';

const SUPER_ADMIN_EMAIL = 'rkranapro@gmail.com';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  stores: Store[];
  activeStore: Store | null;
  currentMember: StoreMember | null;
  isSuperAdmin: boolean;
  needsStoreOnboarding: boolean;
  loadingStore: boolean;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: {
    name: string;
    storeName: string;
    phone: string;
    email: string;
    password: string;
  }) => Promise<{ needsVerification: boolean }>;
  completeStoreOnboarding: (params: {
    name: string;
    storeName: string;
    phone: string;
  }) => Promise<Store>;
  switchStore: (storeId: string) => Promise<void>;
  refreshStores: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [activeStore, setActiveStore] = useState<Store | null>(null);
  const [currentMember, setCurrentMember] = useState<StoreMember | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loadingStore, setLoadingStore] = useState(false);

  const loadUserAndStores = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      setUserProfile(null);
      setStores([]);
      setActiveStore(null);
      setCurrentMember(null);
      setIsSuperAdmin(false);
      return;
    }

    setLoadingStore(true);
    try {
      const uid = firebaseUser.uid;
      // Check super admin status
      let adminStatus = firebaseUser.email === SUPER_ADMIN_EMAIL;
      if (!adminStatus) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', uid));
          adminStatus = adminDoc.exists();
        } catch {
          adminStatus = false;
        }
      }
      setIsSuperAdmin(adminStatus);

      // Load or bootstrap user profile
      const userRef = doc(db, 'users', uid);
      let profileSnap;
      try {
        profileSnap = await getDoc(userRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }

      let profile: UserProfile;
      if (!profileSnap.exists()) {
        profile = {
          uid,
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'ব্যবসায়ী',
          email: firebaseUser.email || '',
          phone: firebaseUser.phoneNumber || '',
          role: 'merchant',
        };
        try {
          await setDoc(userRef, {
            ...profile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
        }
      } else {
        profile = profileSnap.data() as UserProfile;
      }
      setUserProfile(profile);

      // Load owned stores
      let storeSnap;
      try {
        const q = query(collection(db, 'stores'), where('ownerUid', '==', uid), limit(10));
        storeSnap = await getDocs(q);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'stores');
      }

      const ownedStores: Store[] = storeSnap.docs.map((d) => d.data() as Store);
      setStores(ownedStores);

      if (ownedStores.length > 0) {
        const chosen =
          ownedStores.find((s) => s.id === profile.activeStoreId) || ownedStores[0];
        setActiveStore(chosen);

        // Load member role if exists, else owner defaults
        const memberRef = doc(db, 'stores', chosen.id, 'members', uid);
        try {
          const mSnap = await getDoc(memberRef);
          if (mSnap.exists()) {
            setCurrentMember(mSnap.data() as StoreMember);
          } else {
            setCurrentMember({
              id: uid,
              uid,
              storeId: chosen.id,
              name: profile.name,
              email: profile.email,
              phone: profile.phone,
              role: 'owner',
              status: 'active',
              canViewFinancials: true,
              canManageOrders: true,
              canManageInventory: true,
              canManageCourier: true,
              canManageTeam: true,
            });
          }
        } catch {
          setCurrentMember({
            id: uid,
            uid,
            storeId: chosen.id,
            name: profile.name,
            role: 'owner',
            status: 'active',
            canViewFinancials: true,
            canManageOrders: true,
            canManageInventory: true,
            canManageCourier: true,
            canManageTeam: true,
          });
        }
      } else {
        setActiveStore(null);
        setCurrentMember(null);
      }
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      await loadUserAndStores(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserAndStores]);

  const signInWithGoogle = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    await loadUserAndStores(cred.user);
  };

  const loginWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (!cred.user.emailVerified) {
      await sendEmailVerification(cred.user);
      throw new Error('EMAIL_NOT_VERIFIED');
    }
    await loadUserAndStores(cred.user);
  };

  const registerWithEmail = async (params: {
    name: string;
    storeName: string;
    phone: string;
    email: string;
    password: string;
  }) => {
    const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
    await updateProfile(cred.user, { displayName: params.name.trim() });
    await sendEmailVerification(cred.user);
    // Save pending onboarding data locally so once verified it provisions automatically
    try {
      localStorage.setItem(
        `pending_store_${cred.user.uid}`,
        JSON.stringify({
          name: params.name.trim(),
          storeName: params.storeName.trim(),
          phone: normalizeBDPhone(params.phone),
        })
      );
    } catch {
      // ignore storage errors
    }
    return { needsVerification: true };
  };

  const completeStoreOnboarding = async (params: {
    name: string;
    storeName: string;
    phone: string;
  }): Promise<Store> => {
    if (!auth.currentUser) throw new Error('লগইন করা প্রয়োজন।');
    const uid = auth.currentUser.uid;
    const storeId = createSafeId('store');
    const slug = createStoreSlug(params.storeName);
    const normalizedPhone = normalizeBDPhone(params.phone);

    const newStore: Store = {
      id: storeId,
      ownerUid: uid,
      name: params.storeName.trim(),
      slug,
      phone: normalizedPhone,
      email: auth.currentUser.email || '',
      address: 'ঢাকা, বাংলাদেশ',
      orderPrefix: 'ORD',
      nextOrderNumber: 101,
      plan: 'free_trial',
      subscriptionStatus: 'trial',
      deliveryInsideDhaka: 60,
      deliverySuburbs: 100,
      deliveryOutsideDhaka: 120,
      storefrontEnabled: true,
      storefrontTheme: '#07865F',
      storefrontTagline: `${params.storeName.trim()} — বিশ্বস্ত অনলাইন শপ`,
      demoSeeded: false,
      smsCredits: 50,
      callCredits: 25,
      aiCredits: 20000,
      walletBalance: 0,
      autoCallEnabled: false,
      autoCallStartHour: 9,
      autoCallEndHour: 21,
      autoCallScript: `আসসালামু আলাইকুম, ${params.storeName.trim()} থেকে বলছি। আপনার অর্ডারটি কনফার্ম করতে ১ চাপুন, বাতিল করতে ২ চাপুন।`,
    };

    try {
      await setDoc(doc(db, 'stores', storeId), {
        ...newStore,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'stores', storeId, 'members', uid), {
        id: uid,
        uid,
        storeId,
        name: params.name.trim(),
        email: auth.currentUser.email || '',
        phone: normalizedPhone,
        role: 'owner',
        salary: 0,
        status: 'active',
        attendanceToday: 'present',
        canViewFinancials: true,
        canManageOrders: true,
        canManageInventory: true,
        canManageCourier: true,
        canManageTeam: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'users', uid), {
        name: params.name.trim(),
        phone: normalizedPhone,
        activeStoreId: storeId,
        updatedAt: serverTimestamp(),
      });

      // Sync public storefront projection (no PII)
      await setDoc(doc(db, 'public_stores', slug), {
        storeId,
        slug,
        name: newStore.name,
        ownerUid: uid,
        tagline: newStore.storefrontTagline,
        themeColor: newStore.storefrontTheme,
        deliveryInsideDhaka: newStore.deliveryInsideDhaka,
        deliverySuburbs: newStore.deliverySuburbs,
        deliveryOutsideDhaka: newStore.deliveryOutsideDhaka,
        storefrontEnabled: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `stores/${storeId}`);
    }

    await loadUserAndStores(auth.currentUser);
    return newStore;
  };

  const switchStore = async (storeId: string) => {
    if (!auth.currentUser) return;
    const found = stores.find((s) => s.id === storeId);
    if (!found) return;
    setActiveStore(found);
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        activeStoreId: storeId,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
    }
  };

  const refreshStores = async () => {
    await loadUserAndStores(auth.currentUser);
  };

  const logout = async () => {
    await signOut(auth);
  };

  // Auto-complete onboarding if pending registration data exists in localStorage for newly verified email user
  useEffect(() => {
    if (!user || !user.emailVerified || loadingStore || stores.length > 0) return;
    try {
      const raw = localStorage.getItem(`pending_store_${user.uid}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        localStorage.removeItem(`pending_store_${user.uid}`);
        completeStoreOnboarding(parsed).catch(console.error);
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loadingStore, stores.length]);

  const needsStoreOnboarding = Boolean(
    authReady && user && user.emailVerified && !loadingStore && stores.length === 0
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        userProfile,
        stores,
        activeStore,
        currentMember,
        isSuperAdmin,
        needsStoreOnboarding,
        loadingStore,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        completeStoreOnboarding,
        switchStore,
        refreshStores,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export { sendPasswordResetEmail };
