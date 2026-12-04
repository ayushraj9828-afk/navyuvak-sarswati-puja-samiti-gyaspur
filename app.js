import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, doc, setDoc, query, where, orderBy } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";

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
const auth = getAuth(app), db = getFirestore(app), storage = getStorage(app);
const $ = id => document.getElementById(id);
const money = n => "₹" + Number(n || 0).toLocaleString("en-IN",{maximumFractionDigits:2});
let currentUser = null, years = [];

function selectedYear(){ return Number($("yearSelect").value || new Date().getFullYear()); }
function safeText(value){ return String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function setMessage(id,msg){ $(id).textContent=msg; }

async function loadYears(){
  const snap=await getDocs(collection(db,"years"));
  years=snap.docs.map(d=>({id:d.id,...d.data()}));
  const current=new Date().getFullYear();
  if(!years.some(y=>Number(y.year)===current)) years.push({year:current,carry:0});
  years.sort((a,b)=>b.year-a.year);
  $("yearSelect").innerHTML=years.map(y=>`<option value="${y.year}">${y.year}</option>`).join("");
  $("yearSelect").value=String(years[0].year);
  if($("yearInput")) $("yearInput").value=selectedYear();
}
async function rowsFor(name,year){
  const q=query(collection(db,name),where("year","==",Number(year)));
  const s=await getDocs(q); return s.docs.map(d=>({id:d.id,...d.data()}));
}
async function render(){
  const year=selectedYear();
  try{
    const [donations,expenses,holdings,photos]=await Promise.all([
      rowsFor("donations",year),rowsFor("expenses",year),rowsFor("holdings",year),rowsFor("photos",year)
    ]);
    const yearInfo=years.find(y=>Number(y.year)===year);
    const carry=Number(yearInfo?.carry||0), donated=donations.reduce((s,x)=>s+Number(x.amount||0),0), spent=expenses.reduce((s,x)=>s+Number(x.amount||0),0);
    $("carryTotal").textContent=money(carry); $("donationTotal").textContent=money(donated);
    $("expenseTotal").textContent=money(spent); $("balanceTotal").textContent=money(carry+donated-spent);
    $("donationCount").textContent=donations.length+" प्रविष्टियाँ"; $("expenseCount").textContent=expenses.length+" प्रविष्टियाँ";
    $("donationsBody").innerHTML=donations.length?donations.sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(x=>`<tr><td>${safeText(x.name)}</td><td>${safeText(x.village||"—")}</td><td>${safeText(x.date||"—")}</td><td>${money(x.amount)}</td></tr>`).join(""):'<tr><td colspan="4">अभी कोई चंदा दर्ज नहीं है।</td></tr>';
    $("expensesBody").innerHTML=expenses.length?expenses.sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(x=>`<tr><td>${safeText(x.name)}</td><td>${safeText(x.paidTo||"—")}</td><td>${safeText(x.date||"—")}</td><td>${money(x.amount)}</td></tr>`).join(""):'<tr><td colspan="4">अभी कोई खर्च दर्ज नहीं है।</td></tr>';
    $("holdingsBody").innerHTML=holdings.length?holdings.map(x=>`<tr><td>${safeText(x.name)}</td><td>${money(x.amount)}</td><td>${safeText(x.note||"—")}</td></tr>`).join(""):'<tr><td colspan="3">अभी कोई जानकारी दर्ज नहीं है।</td></tr>';
    $("gallery").innerHTML=photos.length?photos.map(x=>`<figure><img src="${safeText(x.url)}" alt="${safeText(x.title)}"><figcaption>${safeText(x.title)}</figcaption></figure>`).join(""):'<p class="muted">अभी कोई फोटो अपलोड नहीं की गई है।</p>';
    $("status").textContent="वर्ष "+year+" का हिसाब";
  }catch(e){ $("status").textContent="डेटा लोड नहीं हुआ: "+e.message; }
}
async function addRow(name,data){ await addDoc(collection(db,name),{...data,year:selectedYear(),createdAt:new Date().toISOString()}); await render(); }

$("yearSelect").addEventListener("change",()=>{if($("yearInput"))$("yearInput").value=selectedYear();render();});
$("adminOpen").onclick=()=>{$("loginModal").classList.remove("hidden");};
$("loginClose").onclick=()=>$("loginModal").classList.add("hidden");
$("loginForm").onsubmit=async e=>{
  e.preventDefault(); setMessage("loginMessage","लॉगिन हो रहा है…");
  try{
    const cred=await signInWithEmailAndPassword(auth,$("loginEmail").value.trim(),$("loginPassword").value);
    if(cred.user.email?.toLowerCase()!==ADMIN_EMAIL){await signOut(auth);throw new Error("यह अकाउंट Admin के लिए अधिकृत नहीं है।");}
    $("loginModal").classList.add("hidden"); $("loginPassword").value="";
  }catch(err){setMessage("loginMessage","लॉगिन असफल: "+err.message);}
};
onAuthStateChanged(auth,user=>{
  currentUser=user && user.email?.toLowerCase()===ADMIN_EMAIL?user:null;
  $("adminPanel").classList.toggle("hidden",!currentUser);
  $("adminOpen").textContent=currentUser?"Admin Dashboard":"Admin Login";
});
$("logoutBtn").onclick=()=>signOut(auth);
$("yearForm").onsubmit=async e=>{
  e.preventDefault(); if(!currentUser)return;
  const year=Number($("yearInput").value),carry=Number($("carryInput").value);
  try{await setDoc(doc(db,"years",String(year)),{year,carry});await loadYears();$("yearSelect").value=String(year);await render();setMessage("adminMessage","शुरुआती बचत सेव हो गई।");}
  catch(err){setMessage("adminMessage","त्रुटि: "+err.message);}
};
$("donationForm").onsubmit=async e=>{e.preventDefault();if(!currentUser)return;try{await addRow("donations",{name:$("donorName").value.trim(),village:$("donorVillage").value.trim(),date:$("donorDate").value,amount:Number($("donorAmount").value)});e.target.reset();setMessage("adminMessage","चंदा जोड़ दिया गया।");}catch(err){setMessage("adminMessage",err.message);}};
$("expenseForm").onsubmit=async e=>{e.preventDefault();if(!currentUser)return;try{await addRow("expenses",{name:$("expenseName").value.trim(),paidTo:$("paidTo").value.trim(),date:$("expenseDate").value,amount:Number($("expenseAmount").value)});e.target.reset();setMessage("adminMessage","खर्च जोड़ दिया गया।");}catch(err){setMessage("adminMessage",err.message);}};
$("holdingForm").onsubmit=async e=>{e.preventDefault();if(!currentUser)return;try{await addRow("holdings",{name:$("holderName").value.trim(),amount:Number($("holderAmount").value),note:$("holderNote").value.trim()});e.target.reset();setMessage("adminMessage","सदस्य की जानकारी जोड़ दी गई।");}catch(err){setMessage("adminMessage",err.message);}};
$("photoForm").onsubmit=async e=>{
  e.preventDefault();if(!currentUser)return;
  const file=$("photoFile").files[0];if(!file)return;
  if(file.size>5*1024*1024){setMessage("adminMessage","फोटो 5 MB से छोटी रखें।");return;}
  try{const path=`puja-photos/${selectedYear()}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;const storageRef=ref(storage,path);await uploadBytes(storageRef,file);const url=await getDownloadURL(storageRef);await addRow("photos",{title:$("photoTitle").value.trim(),url,path});e.target.reset();setMessage("adminMessage","फोटो अपलोड हो गई।");}
  catch(err){setMessage("adminMessage","फोटो अपलोड नहीं हुई। Firebase Storage चालू करें। "+err.message);}
};
$("donorDate").value=new Date().toISOString().slice(0,10);$("expenseDate").value=new Date().toISOString().slice(0,10);
try{await loadYears();await render();}catch(e){$("status").textContent="Firebase सेटअप/Rules जाँचें: "+e.message;}
