
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCRO4GnrWvG0Dj8m5UXCjCjGzCsGfDKh3Q",
  authDomain: "ai-interview-d1290.firebaseapp.com",
  projectId: "ai-interview-d1290",
  storageBucket: "ai-interview-d1290.firebasestorage.app",
  messagingSenderId: "39270009219",
  appId: "1:39270009219:web:dec4da8043843adde50eb6",
  measurementId: "G-Z3CN7TG5TT"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
