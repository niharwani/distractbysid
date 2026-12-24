"use client";

import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  type Auth,
  type User,
} from "firebase/auth";

let app: FirebaseApp | undefined;
let auth: Auth | undefined;

export function getFirebase(): { app: FirebaseApp; auth: Auth } {
  if (!app) {
    app = getApps()[0] ?? initializeApp({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    });
    auth = getAuth(app);
  }
  return { app: app!, auth: auth! };
}

export async function signInAdmin(email: string, password: string): Promise<User> {
  const { auth } = getFirebase();
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signOutAdmin(): Promise<void> {
  const { auth } = getFirebase();
  await fbSignOut(auth);
}

export async function getIdToken(): Promise<string | null> {
  const { auth } = getFirebase();
  const user = auth.currentUser;
  return user ? user.getIdToken() : null;
}
