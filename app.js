import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  doc,
  setDoc,
  query,
  where
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";


const firebaseConfig = {
  apiKey: "AIzaSyBs7xfWw1JPMQHsO5LLc8rWILrRQzPd8rU",
  authDomain: "navyuvak-saraswati-puja-samiti.firebaseapp.com",
  projectId: "navyuvak-saraswati-puja-samiti",
  storageBucket: "navyuvak-saraswati-puja-samiti.firebasestorage.app",
  messagingSenderId: "391061289775",
  appId: "1:391061289775:web:f0edeeaf836e799a81bfda"
};

const ADMIN_EMAIL = "ayushraj9828@gmail.com";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

const $ = id => document.getElementById(id);

let currentUser = null;
let years = [];

function money(n) {
  return "₹" + Number(n || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });
}

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function setMessage(id, msg) {
  $(id).textContent = msg;
}

function selectedYear() {
  return Number($("yearSelect").value || new Date().getFullYear());
}


// ADMIN VERIFICATION

async function checkAdmin() {

  const user = auth.currentUser;

  if (!user) {
    throw new Error("पहले Admin Login करें।");
  }

  const token = await user.getIdTokenResult(true);

  console.log("Admin Email:", user.email);
  console.log("Email Verified:", token.claims.email_verified);
  console.log("Firebase Project:", firebaseConfig.projectId);

  if (user.email?.toLowerCase() !== ADMIN_EMAIL) {
    throw new Error("आप Admin नहीं हैं।");
  }

  if (token.claims.email_verified !== true) {
    throw new Error("आपकी Email Verified नहीं है।");
  }

  return true;
}


// LOAD YEARS

async function loadYears() {

  const snap = await getDocs(collection(db, "years"));

  years = snap.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));

  const current = new Date().getFullYear();

  if (!years.some(y => Number(y.year) === current)) {
    years.push({
      year: current,
      carry: 0
    });
  }

  years.sort((a, b) => b.year - a.year);

  $("yearSelect").innerHTML = years.map(y =>
    `<option value="${y.year}">${y.year}</option>`
  ).join("");

  $("yearSelect").value = String(years[0].year);

  $("yearInput").value = selectedYear();
}


// LOAD DATA

async function rowsFor(name, year) {

  const q = query(
    collection(db, name),
    where("year", "==", Number(year))
  );

  const snap = await getDocs(q);

  return snap.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));
}


// DISPLAY DATA

async function render() {

  const year = selectedYear();

  try {

    const [donations, expenses, holdings, photos] =
      await Promise.all([
        rowsFor("donations", year),
        rowsFor("expenses", year),
        rowsFor("holdings", year),
        rowsFor("photos", year)
      ]);

    const yearInfo = years.find(
      y => Number(y.year) === year
    );

    const carry = Number(yearInfo?.carry || 0);

    const donated = donations.reduce(
      (s, x) => s + Number(x.amount || 0), 0
    );

    const spent = expenses.reduce(
      (s, x) => s + Number(x.amount || 0), 0
    );

    $("carryTotal").textContent = money(carry);
    $("donationTotal").textContent = money(donated);
    $("expenseTotal").textContent = money(spent);

    $("balanceTotal").textContent =
      money(carry + donated - spent);

    $("donationCount").textContent =
      donations.length + " प्रविष्टियाँ";

    $("expenseCount").textContent =
      expenses.length + " प्रविष्टियाँ";

    $("donationsBody").innerHTML = donations.length
      ? donations.map(x => `
        <tr>
          <td>${safeText(x.name)}</td>
          <td>${safeText(x.village || "—")}</td>
          <td>${safeText(x.date || "—")}</td>
          <td>${money(x.amount)}</td>
        </tr>
      `).join("")
      : '<tr><td colspan="4">अभी कोई चंदा दर्ज नहीं है।</td></tr>';

    $("expensesBody").innerHTML = expenses.length
      ? expenses.map(x => `
        <tr>
          <td>${safeText(x.name)}</td>
          <td>${safeText(x.paidTo || "—")}</td>
          <td>${safeText(x.date || "—")}</td>
          <td>${money(x.amount)}</td>
        </tr>
      `).join("")
      : '<tr><td colspan="4">अभी कोई खर्च दर्ज नहीं है।</td></tr>';

    $("holdingsBody").innerHTML = holdings.length
      ? holdings.map(x => `
        <tr>
          <td>${safeText(x.name)}</td>
          <td>${money(x.amount)}</td>
          <td>${safeText(x.note || "—")}</td>
        </tr>
      `).join("")
      : '<tr><td colspan="3">अभी कोई जानकारी दर्ज नहीं है।</td></tr>';

    $("gallery").innerHTML = photos.length
      ? photos.map(x => `
        <figure>
          <img src="${safeText(x.url)}" alt="${safeText(x.title)}">
          <figcaption>${safeText(x.title)}</figcaption>
        </figure>
      `).join("")
      : '<p class="muted">अभी कोई फोटो अपलोड नहीं की गई है।</p>';

    $("status").textContent = "वर्ष " + year + " का हिसाब";

  } catch (e) {

    $("status").textContent =
      "डेटा लोड नहीं हुआ: " + e.message;

  }
}


// ADD DATA

async function addRow(name, data) {

  await checkAdmin();

  await addDoc(collection(db, name), {
    ...data,
    year: selectedYear(),
    createdAt: new Date().toISOString()
  });

  await render();
}


// YEAR CHANGE

$("yearSelect").addEventListener("change", () => {

  $("yearInput").value = selectedYear();

  render();

});


// LOGIN MODAL

$("adminOpen").onclick = () => {
  $("loginModal").classList.remove("hidden");
};

$("loginClose").onclick = () => {
  $("loginModal").classList.add("hidden");
};


// LOGIN

$("loginForm").onsubmit = async e => {

  e.preventDefault();

  setMessage("loginMessage", "लॉगिन हो रहा है…");

  try {

    const cred = await signInWithEmailAndPassword(
      auth,
      $("loginEmail").value.trim(),
      $("loginPassword").value
    );

    const token = await cred.user.getIdTokenResult(true);

    if (
      cred.user.email?.toLowerCase() !== ADMIN_EMAIL ||
      token.claims.email_verified !== true
    ) {

      await signOut(auth);

      throw new Error("Admin Email या Verification सही नहीं है।");

    }

    $("loginModal").classList.add("hidden");
    $("loginPassword").value = "";

    setMessage("adminMessage", "Admin Login सफल हुआ।");

  } catch (err) {

    setMessage(
      "loginMessage",
      "Login असफल: " + err.message
    );

  }

};


// AUTH STATE

onAuthStateChanged(auth, async user => {

  currentUser =
    user && user.email?.toLowerCase() === ADMIN_EMAIL
      ? user
      : null;

  $("adminPanel").classList.toggle(
    "hidden",
    !currentUser
  );

  $("adminOpen").textContent =
    currentUser ? "Admin Dashboard" : "Admin Login";

});


// LOGOUT

$("logoutBtn").onclick = () => signOut(auth);


// SAVE YEAR AND CARRY

$("yearForm").onsubmit = async e => {

  e.preventDefault();

  try {

    await checkAdmin();

    const year = Number($("yearInput").value);
    const carry = Number($("carryInput").value);

    await setDoc(
      doc(db, "years", String(year)),
      {
        year,
        carry
      }
    );

    await loadYears();

    $("yearSelect").value = String(year);

    await render();

    setMessage(
      "adminMessage",
      "शुरुआती बचत सफलतापूर्वक सेव हो गई।"
    );

  } catch (err) {

    setMessage(
      "adminMessage",
      "सेव नहीं हुआ: " + err.message
    );

  }

};


// ADD DONATION

$("donationForm").onsubmit = async e => {

  e.preventDefault();

  try {

    await addRow("donations", {
      name: $("donorName").value.trim(),
      village: $("donorVillage").value.trim(),
      date: $("donorDate").value,
      amount: Number($("donorAmount").value)
    });

    e.target.reset();

    setMessage("adminMessage", "चंदा सेव हो गया।");

  } catch (err) {

    setMessage("adminMessage", "चंदा सेव नहीं हुआ: " + err.message);

  }

};


// ADD EXPENSE

$("expenseForm").onsubmit = async e => {

  e.preventDefault();

  try {

    await addRow("expenses", {
      name: $("expenseName").value.trim(),
      paidTo: $("paidTo").value.trim(),
      date: $("expenseDate").value,
      amount: Number($("expenseAmount").value)
    });

    e.target.reset();

    setMessage("adminMessage", "खर्च सेव हो गया।");

  } catch (err) {

    setMessage("adminMessage", "खर्च सेव नहीं हुआ: " + err.message);

  }

};


// ADD HOLDING

$("holdingForm").onsubmit = async e => {

  e.preventDefault();

  try {

    await addRow("holdings", {
      name: $("holderName").value.trim(),
      amount: Number($("holderAmount").value),
      note: $("holderNote").value.trim()
    });

    e.target.reset();

    setMessage("adminMessage", "सदस्य की जानकारी सेव हो गई।");

  } catch (err) {

    setMessage("adminMessage", "जानकारी सेव नहीं हुई: " + err.message);

  }

};


// PHOTO UPLOAD

$("photoForm").onsubmit = async e => {

  e.preventDefault();

  try {

    await checkAdmin();

    const file = $("photoFile").files[0];

    if (!file) {
      throw new Error("पहले फोटो चुनें।");
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error("फोटो 5 MB से छोटी रखें।");
    }

    const path =
      `puja-photos/${selectedYear()}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

    const storageRef = ref(storage, path);

    await uploadBytes(storageRef, file);

    const url = await getDownloadURL(storageRef);

    await addRow("photos", {
      title: $("photoTitle").value.trim(),
      url,
      path
    });

    e.target.reset();

    setMessage("adminMessage", "फोटो अपलोड हो गई।");

  } catch (err) {

    setMessage(
      "adminMessage",
      "फोटो अपलोड नहीं हुई: " + err.message
    );

  }

};


// DEFAULT DATE

$("donorDate").value =
  new Date().toISOString().slice(0, 10);

$("expenseDate").value =
  new Date().toISOString().slice(0, 10);


// START WEBSITE

try {

  await loadYears();

  await render();

} catch (e) {

  $("status").textContent =
    "Firebase Error: " + e.message;

}
