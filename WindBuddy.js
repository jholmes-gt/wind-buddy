// ----------------------------------------
// WindBuddy.js  (Firebase-related section)
// ----------------------------------------

import {
    auth,
    db,
    doc,
    getDoc,
    getDocs,
    setDoc,
    onAuthStateChanged,
    collection,
    sendPasswordResetEmail,
    deleteDoc,
    updateDoc,
    deleteField,
    deleteUser,
    googleProvider,
    signInWithEmailAndPassword,
    signInWithPopup,
    reauthenticateWithCredential,
    reauthenticateWithPopup,
    EmailAuthProvider
} from "./firebase-init.js";

import {
    showToast,
    resendVerificationEmail
} from "./firebase-auth.js";





// ----------------------------------------
// Save user items to Firestore
// ----------------------------------------

async function saveBallPower(uid, value) {
    try {
        const ref = doc(db, "users", uid, "settings", "shot");
        await setDoc(ref, { ballPower: value }, { merge: true });
    } catch (err) {
        console.error("Error saving ball power:", err);
    }
}

async function saveLastBagIndex(uid, bagIndex) {
    try {
        const ref = doc(db, "users", uid);
        await setDoc(ref, { lastBag: bagIndex }, { merge: true });
    } catch (err) {
        console.error("Error saving last bag number:", err);
    }
}

async function saveLastClub(uid, cat, club, level) {
    try {
        const ref = doc(db, "users", uid, "lastClub", "lastClubDetails");
        await setDoc(ref, { category: cat }, { merge: true });
        await setDoc(ref, { clubName: club }, { merge: true });
        await setDoc(ref, { level: level }, { merge: true });
    } catch (err) {
        console.error("Error saving last club:", err);
    }
}

//closePrismBallComparer();

// ----------------------------------------
// Load previous user items
// ----------------------------------------

async function loadBallPower(uid) {
    try {
        const ref = doc(db, "users", uid, "settings", "shot");
        const snap = await getDoc(ref);

        if (snap.exists()) {
            const value = snap.data().ballPower;
            setBallPower(value);
        } else {
            setBallPower(0);
        }
    } catch (err) {
        console.error("Error loading ballPower:", err);
        setBallPower(0);
    }
}


async function loadGBHideClubs(uid) {
    try {
        const ref = doc(db, "users", uid, "settings", "golfBagsHideClubs");
        const snap = await getDoc(ref);

        if (snap.exists()) {
            const boolValue = snap.data().enabled ?? false;
            gbHideClubs = boolValue
        } else {
            gbHideClubs = false;
        }
        if (gbHideClubs) {
            gbAutoHideClubs.click();
        }

    } catch (err) {
        console.error("Error loading ballPower:", err);
        setBallPower(0);
    }
}


async function loadLastBag(uid) {
    try {
        const ref = doc(db, "users", uid);
        const snap = await getDoc(ref);

        if (snap.exists()) {
            const value = snap.data().lastBag ?? 0;
            if (value !== 0){
                loadBagFromFirestore(value);
            }
        }
    } catch (err) {
        console.error("Error loading last bag:", err);
    }
}


async function selectLastClub(uid) {
    try {
        const ref = doc(db, "users", uid, "lastClub", "lastClubDetails");
        const snap = await getDoc(ref);

        if (snap.exists()) {
            const cat = snap.data().category ?? "";
            const club = snap.data().clubName ?? "";
            const level = snap.data().level ?? 1;
            if (cat){
                selectClub(cat,club)
                selectLevel(cat,level)
            }
        }
    } catch (err) {
        console.error("Error loading last club:", err);
    }
}



// ----------------------------------------
// Helper: update UI + bubble event
// ----------------------------------------

async function setBallPower(value) {
    value = Math.max(0, Math.min(10, Number(value)));
    ballPowerCorrection = 1;
    ballPowerCV.value = String(value);
    ballPowerCV.dispatchEvent(new Event("change", { bubbles: true }));
    minIntballPowerCorrection = 1;
    minIntBallPowerCV.value = String(value);
    minIntBallPowerCV.dispatchEvent(new Event("change", { bubbles: true }));

    const user = auth.currentUser;
    try {
        await setDoc(doc(db, "users", user.uid, "settings", "shot"), {
            ballPower: value
        }, { merge: true });
    } catch (err) {
        console.error("Failed to save ball power:", err);
    }
}

// UI Elements
const accountMenuContainer = document.getElementById("accountMenuContainer");
const accountMenuTrigger = document.getElementById("accountMenuTrigger");
const accountDropdown = document.getElementById("accountDropdown");
const accountUserName = document.getElementById("accountUserName");

const reauthSubmitBtn = document.getElementById("reauthSubmitBtn");
const reauthCancelBtn = document.getElementById("reauthCancelBtn");
const reauthModal = document.getElementById("reauthModal");

const menuResendVerify = document.getElementById("menuResendVerify");
const menuChangePassword = document.getElementById("menuChangePassword");
const menuResetAppData = document.getElementById("menuResetAppData");
const menuDeleteAccount = document.getElementById("menuDeleteAccount");
const menuSignOut = document.getElementById("menuSignOut");
let reauthAction = ""; // To track which action requires reauthentication
let ballPowerCorrection = 0;
let minIntballPowerCorrection = 0;



// Toggle dropdown
accountMenuTrigger?.addEventListener("click", () => {
  accountDropdown.classList.toggle("hidden");
});

// Close dropdown when clicking outside
document.addEventListener("click", (e) => {
  if (!accountMenuContainer.contains(e.target)) {
    accountDropdown.classList.add("hidden");
  }
});


// ---- AUTH STATE HANDLER ----
onAuthStateChanged(auth, async () => {
   const user = auth.currentUser
  // USER SIGNED OUT
  if (!user) {
    for (let i = 1; i <= bagCount; i++) loadButtons[i - 1].disabled = true;
    for (let i = 1; i <= 3; i++) tournButtons[i - 1].disabled = true;
    gbAutoHideClubs.disabled = true
    gbAutoHideClubs.checked = false
    gbAutoHideClubsLabel.disabled = true


    accountMenuContainer.style.display = "none";
    resetClubs();
    loadBallPower(0);
    return;
  }

  // REFRESH USER (can update verification)
  await user.reload();

  let username = "";
  let provider = user.providerData[0]?.providerId;
  accountMenuContainer.style.display = "inline-block";
  accountMenuContainer.classList.remove("hidden");

  if (provider === "password") {
    username = user.email;
    menuChangePassword.style.display = "block";
    if (!user.emailVerified) {
      menuResendVerify.style.display = "block"; // Email users must be VERIFIED
      return;
    }
    else
       menuResendVerify.style.display = "none"; // Email has been verified
  } else if (provider === "google.com") {
    username = user.displayName || user.email;
    menuChangePassword.style.display = "none";
    menuResendVerify.style.display = "none"; // Google never needs verify
  }
  accountUserName.textContent = username + " ▼";
  // USER VERIFIED → Load app data
  gbAutoHideClubs.disabled = false
  gbAutoHideClubsLabel.disabled = false
  loadBallPower(user.uid);
  loadGBHideClubs(user.uid);
  loadLastBag(user.uid);
  checkWhichBagsExist();
  for (let i = 1; i <= 3; i++) tournButtons[i - 1].disabled = false;
});




// ---- Menu Item Actions ----

menuResendVerify.onclick = resendVerificationEmail;


// Sign Out
menuSignOut.addEventListener("click", async () => {
  try {
    await auth.signOut();
    accountDropdown.classList.add("hidden");
  } catch (err) {
    console.error("Sign out error:", err);
  }
});

// Change Password (email/password users only)
menuChangePassword.addEventListener("click", async () => {
  accountDropdown.classList.add("hidden");
  const user = auth.currentUser;
  if (user) {
    try {
      //first determine which kind of user it is (google or email/password)
      const provider = user.providerData[0]?.providerId;
      if (provider === "password") {
        reauthModal.classList.remove("hidden");
        reauthAction = "changePassword";
        return;
      } 
      if (provider === "google.com") {
        await reauthenticateWithPopup(user, googleProvider);
        await changePasswordHandler(user);
        // showToast("Your password has been changed.", 5000);
      }
    }
    catch (error) {
        console.error("Error during password change process:", error);
        alert("An error occurred while attempting to change your password. Please try again.");
    };
  };
});
  

async function changePasswordHandler(user) {
  const email = auth.currentUser.email;
  if (!email) {
    console.error("Email retrieval error: no email found for current user.");
    alert("Error retrieving email for password reset.");
    return;
  }
  
  resetClubs();
  await auth.signOut();
  await checkWhichBagsExist();
  sendPasswordResetEmail(auth, email)
  .then(() => {
    window.scroll(0,0)
    showToast("A password reset email has been sent to " + email, 5000);
  })
  .catch((error) => {
    console.error("Password reset error:", error);
    alert("Error sending password reset email. Please try again.");
  });
};


// Reset App Data
menuResetAppData.addEventListener("click",  async () => {
  accountDropdown.classList.add("hidden");
  if (confirm("Are you sure you want to reset all app data? This will clear your saved settings, golf bags, and tournament notes.")) {
    const user = auth.currentUser;
    if (user) {
      try {
        //first determine which kind of user it is (google or email/password)
        const provider = user.providerData[0]?.providerId;
        if (provider === "password") {
          reauthModal.classList.remove("hidden");
          reauthAction = "resetAppData";
          return;
        }else 
          if (provider === "google.com") {
            await reauthenticateWithPopup(user, googleProvider);
            await resetUserDataAsyncHandler(user);
          }
        window.scroll(0,0)
        showToast("Your account has been reset.", 5000);
      } catch (error) {
          console.error("Error during account reset process:", error);
          alert("An error occurred while attempting to reset your account. Please try again.");
      };
    };
  };
});


async function resetUserDataAsyncHandler(user) {
    
        if (!user) {
          console.error("No user is currently signed in.");
          alert("Error: No user is currently signed in.");
          return;
        }

        try {
          // Delete user settings
          //Get collections references: Tourn notes, bags, settings
          const settingsRef = collection(db, "users", user.uid, "settings");
          const bagsRef = collection(db, "users", user.uid, "bags");
          const tournRef = collection(db, "users", user.uid, "tournamentNotes");

          //Get the docs in each collection and delete them
          const settingsSnap = await getDocs(settingsRef); 
          const bagsSnap = await getDocs(bagsRef);
          const tournSnap = await getDocs(tournRef);
          for (const docSnap of settingsSnap.docs) { 
            await deleteDoc(doc(db, "users", user.uid, "settings", docSnap.id));
          }
          for (const docSnap of bagsSnap.docs) { 
            await deleteDoc(doc(db, "users", user.uid, "bags", docSnap.id));
          }
          for (const docSnap of tournSnap.docs) { 
            await deleteDoc(doc(db, "users", user.uid, "tournamentNotes", docSnap.id));
          }

          // Remove the 'lastBag' and 'hideClubBtns' fields from the document
          const thisUserDoc = doc(db, "users", user.uid);
          await updateDoc(thisUserDoc, {
            lastBag: deleteField(),
            hideClubBtns: deleteField()
          });

          // Reset UI elements
          setBallPower(0);
          resetClubs();
          checkWhichBagsExist();
          updateSaveButtons();
          if (gbHideClubs) {
            gbAutoHideClubs.click();
          }
       }
        catch (error) {
        console.error("Error resetting app data:", error);
        alert("An error occurred while resetting app data.");
      };
      await new Promise(resolve => setTimeout(resolve, 500));
};


// Delete Account
menuDeleteAccount.addEventListener("click", async () => {
  accountDropdown.classList.add("hidden");
  accountDropdown.classList.add("hidden");
  if (confirm("Are you sure you want to delete your account? This action cannot be undone.")) {
    const user = auth.currentUser;
    if (user) {
      try {
        //first determine which kind of user it is (google or email/password)
        const provider = user.providerData[0]?.providerId;
        if (provider === "password") {
          reauthModal.classList.remove("hidden");
          reauthAction = "deleteAccount";
          return;
        }else 
          if (provider === "google.com") {
            await reauthenticateWithPopup(user, googleProvider);
            await deleteUser(user);
          }
        window.scroll(0,0)
        showToast("Your account has been deleted.", 5000);
        resetClubs();
      } catch (error) {
          console.error("Error during account deletion process:", error);
          alert("An error occurred while attempting to delete your account. Please try again.");
      };
    };
  };
});


reauthSubmitBtn.addEventListener("click", async () => {
  try {
    const passwordInput = document.getElementById("reauthPassword");
    const password = passwordInput.value;
    const user = auth.currentUser;
    if (!user) {
      console.error("No user is currently signed in.");
      alert("Error: No user is currently signed in.");
      return;
    }
    const userEmail = user.email;
    if (!userEmail) {
      console.error("User email is not available.");
      alert("Error: User email is not available.");
      return;
    }
    const credential = EmailAuthProvider.credential(userEmail, password);
    await reauthenticateWithCredential(user, credential); 
    passwordInput.value = ""; // Clear password field
    reauthModal.classList.add("hidden");
    if (reauthAction === "deleteAccount") {
      await resetUserDataAsyncHandler(user);
      await deleteUser(user);
      window.scroll(0,0)
      showToast("Your account has been deleted.", 5000);
    }else if (reauthAction === "resetAppData") {
      await resetUserDataAsyncHandler(user);
      window.scroll(0,0)
      showToast("Your account has been reset.", 5000);
    }else if (reauthAction === "changePassword") {
      await changePasswordHandler(user);
    };
  } catch (error) {
    console.error("Error during reauthentication:", error);
    alert("An error occurred during reauthentication. Please try again.");
  }
});



reauthCancelBtn.addEventListener("click", async () => {
  reauthModal.classList.add("hidden");
});



// ------------------------------
// GAME DATA (clubs, courses, etc)
// ------------------------------
const clubCats = {
  Drivers: ["Rocket","Extra_Mile","Big_Topper","Quarterback","Rock","Thors_Hammer","Apocalypse"],
  Woods: ["Horizon","Viper","Big_Dawg","Hammerhead","Guardian","Sniper","Cataclysm"],
  Long_Irons: ["Grim_Reaper","Backbone","Goliath","Saturn","B52","Grizzly","Tsunami"],
  Short_Irons: ["Apache","Kingfisher","Runner","Thorn","Hornet","Claw","Falcon"],
  Wedges: ["Dart","Firefly","Boomerang","Down_In_One","Skewer","Endbringer","Rapier"],
  Rough_Irons: ["Roughcutter","Junglist","Machete","Off_Roader","Razor","Amazon","Nirvana"],
  Sand_Wedges: ["Castaway","Desert_Storm","Malibu","Sahara","Sand_Lizard","Houdini","Spitfire"]
};

const clubShortNames = {
  // ---- Drivers ----
  Rocket: "RT",
  Extra_Mile: "EM",
  Big_Topper: "BT",
  Quarterback: "QB",
  Rock: "RK",
  Thors_Hammer: "TH",
  Apocalypse: "AP",

  // ---- Woods ----
  Horizon: "HZ",
  Viper: "VP",
  Big_Dawg: "BD",
  Hammerhead: "HH",
  Guardian: "GN",
  Sniper: "SN",
  Cataclysm: "CL",

  // ---- Long Irons ----
  Grim_Reaper: "GE",
  Backbone: "BB",
  Goliath: "GL",
  Saturn: "ST",
  B52: "B5",
  Grizzly: "GZ",
  Tsunami: "TS",

  // ---- Short Irons ----
  Apache: "AC",
  Kingfisher: "KF",
  Runner: "RN",
  Thorn: "TN",
  Hornet: "HN",
  Claw: "CW",
  Falcon: "FC",

  // ---- Wedges ----
  Dart: "DT",
  Firefly: "FF",
  Boomerang: "BG",
  Down_In_One: "DO",
  Skewer: "SK",
  Endbringer: "EB",
  Rapier: "RP",

  // ---- Rough Irons ----
  Roughcutter: "RC",
  Junglist: "JG",
  Machete: "MH",
  Off_Roader: "OR",
  Razor: "RZ",
  Amazon: "AZ",
  Nirvana: "NV",

  // ---- Sand Wedges ----
  Castaway: "CA",
  Desert_Storm: "DS",
  Malibu: "MB",
  Sahara: "SA",
  Sand_Lizard: "SL",
  Houdini: "HD",
  Spitfire: "SF"
};

const shortToFull = {
  // ---- Drivers ----
  RT: "Rocket",
  EM: "Extra_Mile",
  BT: "Big_Topper",
  QB: "Quarterback",
  RK: "Rock",
  TH: "Thors_Hammer",
  AP: "Apocalypse",

  // ---- Woods ----
  HZ: "Horizon",
  VP: "Viper",
  BD: "Big_Dawg",
  HH: "Hammerhead",
  GN: "Guardian",
  SN: "Sniper",
  CL: "Cataclysm",

  // ---- Long Irons ----
  GE: "Grim_Reaper",
  BB: "Backbone",
  GL: "Goliath",
  ST: "Saturn",
  B5: "B52",
  GZ: "Grizzly",
  TS: "Tsunami",

  // ---- Short Irons ----
  AC: "Apache",
  KF: "Kingfisher",
  RN: "Runner",
  TN: "Thorn",
  HN: "Hornet",
  CW: "Claw",
  FC: "Falcon",

  // ---- Wedges ----
  DT: "Dart",
  FF: "Firefly",
  BG: "Boomerang",
  DO: "Down_In_One",
  SK: "Skewer",
  EB: "Endbringer",
  RP: "Rapier",

  // ---- Rough Irons ----
  RC: "Roughcutter",
  JG: "Junglist",
  MH: "Machete",
  OR: "Off_Roader",
  RZ: "Razor",
  AZ: "Amazon",
  NV: "Nirvana",

  // ---- Sand Wedges ----
  CA: "Castaway",
  DS: "Desert_Storm",
  MB: "Malibu",
  SA: "Sahara",
  SL: "Sand_Lizard",
  HD: "Houdini",
  SF: "Spitfire"
};

// Mapping of long category names → short 2–letter minimal labels
const minIntLabels = {
  Drivers: "DR",
  Woods: "WD",
  Long_Irons: "LI",
  Short_Irons: "SI",
  Wedges: "WG",
  Rough_Irons: "RI",
  Sand_Wedges: "SW"
};



/* wind values for clubs */
const windData = {
  Drivers: {
	"Rocket": {1:"2.36|2.42|2.49", 2:"1.89|1.94|1.99", 3:"1.87|1.93|1.99", 4:"1.68|1.76|1.84", 5:"1.68|1.76|1.84", 6:"1.49|1.57|1.67", 7:"1.47|1.57|1.67", 8:"1.47|1.57|1.67", 9:"1.46|1.56|1.67", 10:"1.28|1.38|1.50"},
	"Extra_Mile": {1:"3.06|3.36|3.74", 2:"2.92|3.21|3.56", 3:"2.86|3.18|3.56", 4:"2.84|3.16|3.56", 5:"2.40|2.67|3.02", 6:"2.32|2.62|3.02", 7:"2.01|2.28|2.62", 8:"2.00|2.26|2.62", 9:"1.99|2.26|2.62"},
	"Big_Topper": {1:"3.06|3.26|3.49", 2:"3.00|3.23|3.49", 3:"2.68|2.88|3.12", 4:"2.58|2.82|3.12", 5:"2.40|2.62|2.89", 6:"2.03|2.23|2.47", 7:"1.97|2.19|2.47", 8:"1.76|1.97|2.24"},
	"Quarterback": {1:"1.75|1.83|1.92", 2:"1.59|1.67|1.74", 3:"1.55|1.64|1.74", 4:"1.55|1.64|1.74", 5:"1.08|1.16|1.25", 6:"1.08|1.16|1.25", 7:"1.05|1.14|1.25", 8:"1.05|1.14|1.25", 9:"1.03|1.13|1.25", 10:"1.03|1.13|1.25"},
	"Rock": {1:"1.77|1.93|2.12", 2:"1.77|1.93|2.12", 3:"1.34|1.45|1.60", 4:"1.29|1.43|1.60", 5:"1.13|1.25|1.40", 6:"1.11|1.24|1.40", 7:"0.99|1.10|1.25", 8:"0.97|1.09|1.25", 9:"0.97|1.09|1.25"},
	"Thors_Hammer": {1:"2.04|2.24|2.49", 2:"1.75|1.93|2.14", 3:"1.74|1.92|2.14", 4:"1.68|1.89|2.14", 5:"1.66|1.87|2.14", 6:"1.66|1.87|2.14", 7:"1.12|1.26|1.45", 8:"0.95|1.08|1.25"},
	"Apocalypse": {1:"2.25|2.52|2.87", 2:"2.23|2.51|2.87", 3:"2.08|2.34|2.67", 4:"1.61|1.82|2.09", 5:"1.40|1.60|1.87", 6:"1.40|1.60|1.87", 7:"1.23|1.41|1.64", 8:"1.12|1.28|1.50"},
  },
  Woods: {
	"Horizon": {1:"2.97|3.31|3.74", 2:"2.95|3.30|3.74", 3:"2.68|3.01|3.44", 4:"2.68|3.01|3.44", 5:"2.31|2.60|2.97", 6:"2.25|2.56|2.97", 7:"1.98|2.26|2.62", 8:"1.60|1.82|2.12"},
	"Viper": {1:"2.73|2.97|3.24", 2:"2.67|2.93|3.24", 3:"2.34|2.58|2.87", 4:"2.24|2.47|2.74", 5:"2.01|2.21|2.47", 6:"2.01|2.21|2.47", 7:"1.86|2.07|2.34", 8:"1.86|2.07|2.34", 9:"1.64|1.83|2.07", 10:"1.54|1.72|1.94"},
	"Big_Dawg": {1:"2.51|2.83|3.24", 2:"2.51|2.83|3.24", 3:"2.38|2.70|3.12", 4:"2.38|2.70|3.12", 5:"2.38|2.70|3.12", 6:"2.34|2.67|3.12", 7:"1.98|2.26|2.64", 8:"1.76|2.01|2.34", 9:"1.68|1.92|2.24"},
	"Hammerhead": {1:"1.69|1.88|2.12", 2:"1.68|1.88|2.12", 3:"1.33|1.48|1.67", 4:"1.09|1.21|1.37", 5:"1.09|1.21|1.37", 6:"1.06|1.19|1.37", 7:"0.96|1.09|1.25", 8:"0.96|1.08|1.25"},
	"Guardian": {1:"2.03|2.24|2.49", 2:"2.03|2.24|2.49", 3:"1.70|1.88|2.09", 4:"1.65|1.85|2.09", 5:"1.42|1.58|1.79", 6:"1.39|1.57|1.79", 7:"1.15|1.30|1.50", 8:"1.13|1.29|1.50", 9:"1.03|1.18|1.37"},
	"Sniper": {1:"1.05|1.14|1.25", 2:"1.05|1.14|1.25", 3:"1.05|1.14|1.25", 4:"1.05|1.14|1.25", 5:"1.03|1.13|1.25", 6:"1.03|1.13|1.25", 7:"1.01|1.12|1.25", 8:"1.01|1.12|1.25", 9:"0.99|1.10|1.25", 10:"0.98|1.10|1.25"},
	"Cataclysm": {1:"2.31|2.60|2.99", 2:"1.97|2.23|2.57", 3:"1.93|2.20|2.57", 4:"1.93|2.20|2.57", 5:"1.68|1.92|2.24", 6:"1.68|1.92|2.24", 7:"1.31|1.50|1.74", 8:"1.12|1.28|1.50"},
  },
  Long_Irons: {
	"Grim_Reaper": {1:"2.42|2.83|3.40", 2:"2.42|2.83|3.40", 3:"2.18|2.55|3.06", 4:"1.82|2.12|2.55", 5:"1.82|2.12|2.55", 6:"1.80|2.11|2.55", 7:"1.38|1.62|1.95", 8:"1.18|1.39|1.70"},
	"Backbone": {1:"2.57|2.92|3.40", 2:"2.35|2.68|3.12", 3:"2.33|2.67|3.12", 4:"2.12|2.43|2.83", 5:"1.78|2.04|2.38", 6:"1.77|2.03|2.38", 7:"1.56|1.79|2.10", 8:"1.52|1.76|2.10", 9:"1.35|1.59|1.93", 10:"1.15|1.35|1.64"},
	"Goliath": {1:"2.91|3.46|4.25", 2:"2.87|3.42|4.25", 3:"2.56|3.06|3.79", 4:"2.33|2.78|3.46", 5:"2.28|2.75|3.46", 6:"2.17|2.61|3.29", 7:"1.83|2.21|2.78", 8:"1.83|2.21|2.78", 9:"1.78|2.14|2.69"},
	"Saturn": {1:"2.85|3.21|3.68", 2:"2.85|3.21|3.68", 3:"2.52|2.84|3.26", 4:"2.44|2.79|3.26", 5:"2.44|2.79|3.26", 6:"2.10|2.40|2.80", 7:"2.08|2.39|2.80", 8:"2.08|2.39|2.80", 9:"1.91|2.23|2.66", 10:"1.91|2.23|2.66"},
	"B52": {1:"1.75|2.06|2.49", 2:"1.53|1.80|2.18", 3:"1.36|1.62|2.01", 4:"1.33|1.60|2.01", 5:"0.87|1.05|1.33", 6:"0.87|1.05|1.33", 7:"0.84|1.01|1.27", 8:"0.84|1.01|1.27"},
	"Grizzly": {1:"1.59|1.84|2.18", 2:"1.59|1.84|2.18", 3:"1.47|1.70|2.01", 4:"1.47|1.70|2.01", 5:"1.01|1.16|1.38", 6:"0.97|1.14|1.38", 7:"0.90|1.06|1.27", 8:"0.90|1.06|1.27", 9:"0.88|1.04|1.27"},
	"Tsunami": {1:"2.52|2.97|3.60", 2:"2.48|2.94|3.60", 3:"2.30|2.75|3.43", 4:"2.07|2.48|3.09", 5:"1.69|2.04|2.55", 6:"1.69|2.04|2.55", 7:"1.29|1.55|1.95", 8:"1.08|1.31|1.64"},
  },
  Short_Irons: {
	"Apache": {1:"3.00|3.91|5.61", 2:"2.92|3.81|5.46", 3:"2.60|3.42|4.97", 4:"2.51|3.34|4.97", 5:"2.32|3.09|4.60", 6:"2.30|3.07|4.60", 7:"2.21|2.94|4.41", 8:"2.21|2.94|4.41", 9:"1.78|2.37|3.55"},
	"Kingfisher": {1:"1.81|2.31|3.18", 2:"1.72|2.20|3.03", 3:"1.43|1.82|2.50", 4:"1.32|1.68|2.32", 5:"1.32|1.68|2.32", 6:"1.32|1.68|2.32", 7:"1.14|1.47|2.09", 8:"1.00|1.30|1.87"},
	"Runner": {1:"2.92|3.64|4.86", 2:"2.83|3.53|4.71", 3:"2.83|3.53|4.71", 4:"2.72|3.45|4.71", 5:"2.40|3.07|4.26", 6:"2.21|2.83|3.93", 7:"2.01|2.59|3.63", 8:"1.99|2.57|3.63", 9:"1.72|2.23|3.14", 10:"1.72|2.23|3.14"},
	"Thorn": {1:"2.49|3.20|4.49", 2:"2.22|2.86|4.00", 3:"2.17|2.81|4.00", 4:"2.09|2.75|4.00", 5:"1.92|2.52|3.66", 6:"1.85|2.46|3.66", 7:"1.76|2.34|3.48", 8:"1.74|2.32|3.48", 9:"1.74|2.32|3.48"},
	"Hornet": {1:"1.53|1.95|2.69", 2:"1.48|1.91|2.69", 3:"1.18|1.54|2.21", 4:"1.18|1.54|2.21", 5:"1.15|1.52|2.21", 6:"1.06|1.39|2.02", 7:"1.03|1.37|2.02", 8:"1.03|1.37|2.02", 9:"0.96|1.26|1.87"},
	"Claw": {1:"2.77|3.48|4.67", 2:"2.68|3.36|4.52", 3:"2.38|3.01|4.07", 4:"2.38|3.01|4.07", 5:"2.10|2.69|3.74", 6:"2.05|2.65|3.74", 7:"1.97|2.54|3.59", 8:"1.88|2.47|3.59", 9:"1.64|2.16|3.14", 10:"1.45|1.91|2.80"},
	"Falcon": {1:"2.08|2.67|3.74", 2:"2.05|2.65|3.74", 3:"1.87|2.41|3.40", 4:"1.70|2.23|3.21", 5:"1.70|2.23|3.21", 6:"1.34|1.77|2.62", 7:"1.34|1.77|2.62", 8:"1.03|1.37|2.06"},
  },
  Wedges: {
	"Dart": {1:"3.36|6.73|13.46", 2:"3.08|6.15|12.30", 3:"2.91|5.82|11.64", 4:"2.73|5.46|10.91", 5:"2.59|5.18|10.35", 6:"2.31|4.62|9.23", 7:"2.31|4.62|9.23", 8:"2.11|4.23|8.45", 9:"1.85|3.69|7.39", 10:"1.76|3.53|7.06"},
	"Firefly": {1:"2.67|5.34|10.67", 2:"2.67|5.34|10.67", 3:"2.32|4.64|9.28", 4:"2.32|4.64|9.28", 5:"2.21|4.41|8.82", 6:"2.15|4.29|8.59", 7:"1.77|3.54|7.08", 8:"1.29|2.59|5.18"},
	"Boomerang": {1:"2.26|4.53|9.06", 2:"2.15|4.31|8.62", 3:"1.97|3.94|7.88", 4:"1.92|3.85|7.69", 5:"1.60|3.20|6.41", 6:"1.53|3.06|6.12", 7:"1.20|2.39|4.79", 8:"0.97|1.94|3.89"},
	"Down_In_One": {1:"1.44|2.87|5.74", 2:"1.37|2.74|5.48", 3:"1.17|2.33|4.66", 4:"1.17|2.33|4.66", 5:"0.96|1.91|3.82", 6:"0.96|1.91|3.82", 7:"0.96|1.91|3.82", 8:"0.96|1.91|3.82", 9:"0.93|1.87|3.74"},
	"Skewer": {1:"2.92|5.84|11.68", 2:"2.83|5.65|11.31", 3:"2.68|5.36|10.71", 4:"2.35|4.70|9.40", 5:"2.35|4.70|9.40", 6:"2.16|4.31|8.63", 7:"2.10|4.21|8.41", 8:"1.84|3.68|7.37", 9:"1.84|3.68|7.37", 10:"1.58|3.16|6.33"},
	"Endbringer": {1:"1.73|3.45|6.90", 2:"1.64|3.28|6.56", 3:"1.46|2.91|5.83", 4:"1.39|2.78|5.56", 5:"1.08|2.15|4.30", 6:"1.05|2.10|4.21", 7:"0.96|1.91|3.82", 8:"0.96|1.91|3.82"},
	"Rapier": {1:"2.32|4.65|9.30", 2:"2.12|4.25|8.50", 3:"2.04|4.07|8.15", 4:"2.04|4.07|8.15", 5:"1.83|3.66|7.32", 6:"1.64|3.28|6.56", 7:"1.26|2.52|5.05", 8:"1.26|2.52|5.05", 9:"1.10|2.20|4.41"},
  },
  Rough_Irons: {
	"Roughcutter": {1:"3.90|7.81|15.61", 2:"3.75|7.51|15.01", 3:"3.10|6.19|12.38", 4:"2.74|5.49|10.98", 5:"2.08|4.16|8.32", 6:"1.99|3.98|7.95", 7:"1.99|3.98|7.95", 8:"1.78|3.55|7.10", 9:"1.63|3.27|6.53"},
	"Junglist": {1:"4.90|9.81|19.61", 2:"4.45|8.89|17.78", 3:"3.93|7.86|15.73", 4:"3.79|7.58|15.16", 5:"3.79|7.58|15.16", 6:"3.15|6.31|12.61", 7:"2.35|4.70|9.40", 8:"2.07|4.13|8.26"},
	"Machete": {1:"5.80|11.60|23.20", 2:"5.80|11.60|23.20", 3:"4.74|9.47|18.94", 4:"4.18|8.35|16.70", 5:"3.62|7.24|14.47", 6:"3.62|7.24|14.47", 7:"2.61|5.23|10.45", 8:"2.61|5.23|10.45", 9:"2.03|4.06|8.11", 10:"2.03|4.06|8.11"},
	"Off_Roader": {1:"3.73|7.45|14.91", 2:"3.63|7.25|14.50", 3:"2.87|5.74|11.47", 4:"2.26|4.52|9.04", 5:"2.05|4.09|8.18", 6:"1.51|3.02|6.03", 7:"1.51|3.02|6.03", 8:"1.43|2.86|5.72"},
	"Razor": {1:"1.89|3.77|7.54", 2:"1.76|3.52|7.04", 3:"1.76|3.52|7.04", 4:"1.71|3.42|6.84", 5:"1.71|3.42|6.84", 6:"1.65|3.30|6.59", 7:"1.51|3.02|6.05", 8:"1.42|2.84|5.67", 9:"1.40|2.79|5.59"},
	"Amazon": {1:"3.78|7.56|15.12", 2:"3.49|6.98|13.97", 3:"2.98|5.96|11.93", 4:"2.98|5.96|11.93", 5:"2.30|4.61|9.21", 6:"2.06|4.12|8.24", 7:"1.57|3.14|6.29", 8:"1.36|2.71|5.42"},
	"Nirvana": {1:"2.94|5.88|11.76", 2:"2.94|5.88|11.76", 3:"2.48|4.97|9.93", 4:"2.26|4.52|9.04", 5:"1.58|3.15|6.31", 6:"1.50|3.01|6.01", 7:"1.42|2.84|5.67", 8:"1.36|2.71|5.42", 9:"1.36|2.71|5.42"},
  },
  Sand_Wedges: {
	"Castaway": {1:"3.84|7.68|15.35", 2:"3.41|6.82|13.63", 3:"3.01|6.03|12.06", 4:"2.80|5.59|11.19", 5:"2.58|5.16|10.32", 6:"2.58|5.16|10.32", 7:"2.01|4.01|8.02", 8:"1.82|3.65|7.29"},
	"Desert_Storm": {1:"6.05|12.09|24.18", 2:"5.30|10.60|21.20", 3:"4.59|9.19|18.37", 4:"4.19|8.38|16.77", 5:"3.77|7.54|15.09", 6:"3.77|7.54|15.09", 7:"3.55|7.09|14.19", 8:"3.15|6.31|12.61", 9:"2.75|5.50|11.01", 10:"2.58|5.16|10.32"},
	"Malibu": {1:"2.76|5.53|11.05", 2:"2.12|4.24|8.48", 3:"1.89|3.79|7.57", 4:"1.70|3.40|6.81", 5:"1.58|3.17|6.33", 6:"1.38|2.76|5.52", 7:"1.28|2.56|5.11", 8:"1.18|2.37|4.73", 9:"1.18|2.37|4.73"},
	"Sahara": {1:"3.63|7.25|14.51", 2:"3.63|7.25|14.51", 3:"3.25|6.51|13.02", 4:"2.87|5.74|11.47", 5:"2.67|5.34|10.68", 6:"2.09|4.17|8.34", 7:"2.00|4.00|8.00", 8:"1.61|3.22|6.45"},
	"Sand_Lizard": {1:"3.03|6.07|12.14", 2:"3.03|6.07|12.14", 3:"2.09|4.18|8.37", 4:"2.09|4.18|8.37", 5:"1.71|3.42|6.84", 6:"1.50|3.00|6.01", 7:"1.50|3.00|6.01", 8:"1.37|2.73|5.47", 9:"1.37|2.73|5.47", 10:"1.37|2.73|5.47"},
	"Houdini": {1:"4.51|9.03|18.06", 2:"4.51|9.03|18.06", 3:"4.29|8.58|17.15", 4:"3.57|7.14|14.29", 5:"2.92|5.84|11.68", 6:"2.49|4.99|9.98", 7:"2.32|4.63|9.26", 8:"1.87|3.74|7.48", 9:"1.38|2.76|5.53"},
	"Spitfire": {1:"2.15|4.30|8.60", 2:"2.15|4.30|8.60", 3:"1.83|3.65|7.31", 4:"1.83|3.65|7.31", 5:"1.29|2.58|5.16", 6:"1.07|2.15|4.30", 7:"1.07|2.15|4.30", 8:"1.07|2.15|4.30"}
  }
};


// club stats info 
const clubStats = {
  "Drivers": {
    "Apocalypse": {
      "8": {
        "power": 240,
        "accuracy": 90,
        "top_spin": 90,
        "back_spin": 80,
        "curl": 100,
        "ball_guide": 4.0
      },
      "7": {
        "power": 240,
        "accuracy": 84,
        "top_spin": 88,
        "back_spin": 76,
        "curl": 98,
        "ball_guide": 3.9
      },
      "6": {
        "power": 240,
        "accuracy": 75,
        "top_spin": 76,
        "back_spin": 76,
        "curl": 98,
        "ball_guide": 3.0
      },
      "5": {
        "power": 240,
        "accuracy": 75,
        "top_spin": 64,
        "back_spin": 42,
        "curl": 92,
        "ball_guide": 3.0
      },
      "4": {
        "power": 234,
        "accuracy": 66,
        "top_spin": 64,
        "back_spin": 20,
        "curl": 92,
        "ball_guide": 3.0
      },
      "3": {
        "power": 231,
        "accuracy": 43,
        "top_spin": 64,
        "back_spin": 20,
        "curl": 92,
        "ball_guide": 2.5
      },
      "2": {
        "power": 231,
        "accuracy": 35,
        "top_spin": 53,
        "back_spin": 20,
        "curl": 76,
        "ball_guide": 2.5
      },
      "1": {
        "power": 229,
        "accuracy": 35,
        "top_spin": 38,
        "back_spin": 20,
        "curl": 76,
        "ball_guide": 2.0
      }
    },
    "Thors Hammer": {
      "8": {
        "power": 235,
        "accuracy": 100,
        "top_spin": 98,
        "back_spin": 100,
        "curl": 50,
        "ball_guide": 4.5
      },
      "7": {
        "power": 232,
        "accuracy": 92,
        "top_spin": 98,
        "back_spin": 97,
        "curl": 41,
        "ball_guide": 4.4
      },
      "6": {
        "power": 232,
        "accuracy": 64,
        "top_spin": 85,
        "back_spin": 97,
        "curl": 41,
        "ball_guide": 4.1
      },
      "5": {
        "power": 232,
        "accuracy": 64,
        "top_spin": 67,
        "back_spin": 74,
        "curl": 41,
        "ball_guide": 3.8
      },
      "4": {
        "power": 229,
        "accuracy": 64,
        "top_spin": 56,
        "back_spin": 74,
        "curl": 41,
        "ball_guide": 3.0
      },
      "3": {
        "power": 222,
        "accuracy": 64,
        "top_spin": 56,
        "back_spin": 74,
        "curl": 30,
        "ball_guide": 2.7
      },
      "2": {
        "power": 220,
        "accuracy": 64,
        "top_spin": 45,
        "back_spin": 44,
        "curl": 30,
        "ball_guide": 2.7
      },
      "1": {
        "power": 220,
        "accuracy": 50,
        "top_spin": 45,
        "back_spin": 44,
        "curl": 15,
        "ball_guide": 2.5
      }
    },
    "Rock": {
      "9": {
        "power": 232,
        "accuracy": 100,
        "top_spin": 55,
        "back_spin": 60,
        "curl": 98,
        "ball_guide": 4.4
      },
      "8": {
        "power": 231,
        "accuracy": 100,
        "top_spin": 47,
        "back_spin": 59,
        "curl": 96,
        "ball_guide": 4.4
      },
      "7": {
        "power": 226,
        "accuracy": 100,
        "top_spin": 42,
        "back_spin": 59,
        "curl": 79,
        "ball_guide": 4.4
      },
      "6": {
        "power": 226,
        "accuracy": 94,
        "top_spin": 25,
        "back_spin": 59,
        "curl": 68,
        "ball_guide": 4.4
      },
      "5": {
        "power": 222,
        "accuracy": 94,
        "top_spin": 20,
        "back_spin": 28,
        "curl": 68,
        "ball_guide": 4.4
      },
      "4": {
        "power": 222,
        "accuracy": 86,
        "top_spin": 10,
        "back_spin": 28,
        "curl": 53,
        "ball_guide": 4.4
      },
      "3": {
        "power": 215,
        "accuracy": 86,
        "top_spin": 10,
        "back_spin": 9,
        "curl": 53,
        "ball_guide": 4.1
      },
      "2": {
        "power": 215,
        "accuracy": 65,
        "top_spin": 10,
        "back_spin": 0,
        "curl": 43,
        "ball_guide": 4.1
      },
      "1": {
        "power": 215,
        "accuracy": 65,
        "top_spin": 0,
        "back_spin": 0,
        "curl": 38,
        "ball_guide": 3.4
      }
    },
    "Big Topper": {
      "8": {
        "power": 230,
        "accuracy": 60,
        "top_spin": 100,
        "back_spin": 60,
        "curl": 100,
        "ball_guide": 4.1
      },
      "7": {
        "power": 225,
        "accuracy": 51,
        "top_spin": 100,
        "back_spin": 54,
        "curl": 83,
        "ball_guide": 4.0
      },
      "6": {
        "power": 219,
        "accuracy": 51,
        "top_spin": 100,
        "back_spin": 43,
        "curl": 83,
        "ball_guide": 3.1
      },
      "5": {
        "power": 217,
        "accuracy": 34,
        "top_spin": 100,
        "back_spin": 43,
        "curl": 65,
        "ball_guide": 3.1
      },
      "4": {
        "power": 217,
        "accuracy": 25,
        "top_spin": 100,
        "back_spin": 10,
        "curl": 65,
        "ball_guide": 2.6
      },
      "3": {
        "power": 209,
        "accuracy": 25,
        "top_spin": 100,
        "back_spin": 10,
        "curl": 54,
        "ball_guide": 2.3
      },
      "2": {
        "power": 209,
        "accuracy": 10,
        "top_spin": 100,
        "back_spin": 0,
        "curl": 38,
        "ball_guide": 2.3
      },
      "1": {
        "power": 205,
        "accuracy": 10,
        "top_spin": 100,
        "back_spin": 0,
        "curl": 33,
        "ball_guide": 1.6
      }
    },
    "Extra Mile": {
      "9": {
        "power": 237,
        "accuracy": 45,
        "top_spin": 85,
        "back_spin": 50,
        "curl": 50,
        "ball_guide": 3.6
      },
      "8": {
        "power": 236,
        "accuracy": 45,
        "top_spin": 67,
        "back_spin": 48,
        "curl": 47,
        "ball_guide": 3.6
      },
      "7": {
        "power": 234,
        "accuracy": 45,
        "top_spin": 50,
        "back_spin": 48,
        "curl": 47,
        "ball_guide": 3.0
      },
      "6": {
        "power": 234,
        "accuracy": 29,
        "top_spin": 50,
        "back_spin": 48,
        "curl": 30,
        "ball_guide": 2.8
      },
      "5": {
        "power": 226,
        "accuracy": 29,
        "top_spin": 50,
        "back_spin": 28,
        "curl": 25,
        "ball_guide": 2.8
      },
      "4": {
        "power": 226,
        "accuracy": 7,
        "top_spin": 45,
        "back_spin": 28,
        "curl": 25,
        "ball_guide": 2.3
      },
      "3": {
        "power": 224,
        "accuracy": 7,
        "top_spin": 30,
        "back_spin": 28,
        "curl": 15,
        "ball_guide": 2.3
      },
      "2": {
        "power": 220,
        "accuracy": 7,
        "top_spin": 30,
        "back_spin": 0,
        "curl": 15,
        "ball_guide": 2.0
      },
      "1": {
        "power": 220,
        "accuracy": 0,
        "top_spin": 20,
        "back_spin": 0,
        "curl": 15,
        "ball_guide": 1.3
      }
    },
    "Quarterback": {
      "10": {
        "power": 218,
        "accuracy": 100,
        "top_spin": 55,
        "back_spin": 72,
        "curl": 86,
        "ball_guide": 4.5
      },
      "9": {
        "power": 218,
        "accuracy": 100,
        "top_spin": 41,
        "back_spin": 72,
        "curl": 86,
        "ball_guide": 4.0
      },
      "8": {
        "power": 214,
        "accuracy": 100,
        "top_spin": 41,
        "back_spin": 45,
        "curl": 82,
        "ball_guide": 4.0
      },
      "7": {
        "power": 214,
        "accuracy": 100,
        "top_spin": 31,
        "back_spin": 45,
        "curl": 67,
        "ball_guide": 3.8
      },
      "6": {
        "power": 207,
        "accuracy": 100,
        "top_spin": 31,
        "back_spin": 36,
        "curl": 58,
        "ball_guide": 3.8
      },
      "5": {
        "power": 207,
        "accuracy": 100,
        "top_spin": 22,
        "back_spin": 27,
        "curl": 58,
        "ball_guide": 3.1
      },
      "4": {
        "power": 203,
        "accuracy": 80,
        "top_spin": 22,
        "back_spin": 27,
        "curl": 53,
        "ball_guide": 3.1
      },
      "3": {
        "power": 203,
        "accuracy": 80,
        "top_spin": 17,
        "back_spin": 27,
        "curl": 40,
        "ball_guide": 2.7
      },
      "2": {
        "power": 197,
        "accuracy": 80,
        "top_spin": 17,
        "back_spin": 10,
        "curl": 35,
        "ball_guide": 2.7
      },
      "1": {
        "power": 197,
        "accuracy": 73,
        "top_spin": 8,
        "back_spin": 10,
        "curl": 35,
        "ball_guide": 2.0
      }
    },
    "Rocket": {
      "10": {
        "power": 211,
        "accuracy": 90,
        "top_spin": 37,
        "back_spin": 98,
        "curl": 54,
        "ball_guide": 4.2
      },
      "9": {
        "power": 206,
        "accuracy": 83,
        "top_spin": 37,
        "back_spin": 70,
        "curl": 54,
        "ball_guide": 4.2
      },
      "8": {
        "power": 204,
        "accuracy": 83,
        "top_spin": 23,
        "back_spin": 52,
        "curl": 54,
        "ball_guide": 4.2
      },
      "7": {
        "power": 204,
        "accuracy": 83,
        "top_spin": 18,
        "back_spin": 52,
        "curl": 44,
        "ball_guide": 3.6
      },
      "6": {
        "power": 202,
        "accuracy": 83,
        "top_spin": 18,
        "back_spin": 52,
        "curl": 30,
        "ball_guide": 3.1
      },
      "5": {
        "power": 198,
        "accuracy": 76,
        "top_spin": 18,
        "back_spin": 26,
        "curl": 30,
        "ball_guide": 3.1
      },
      "4": {
        "power": 198,
        "accuracy": 76,
        "top_spin": 9,
        "back_spin": 26,
        "curl": 26,
        "ball_guide": 2.4
      },
      "3": {
        "power": 192,
        "accuracy": 70,
        "top_spin": 9,
        "back_spin": 9,
        "curl": 26,
        "ball_guide": 2.4
      },
      "2": {
        "power": 190,
        "accuracy": 70,
        "top_spin": 9,
        "back_spin": 9,
        "curl": 12,
        "ball_guide": 2.0
      },
      "1": {
        "power": 190,
        "accuracy": 50,
        "top_spin": 0,
        "back_spin": 0,
        "curl": 12,
        "ball_guide": 2.0
      }
    },
    "Golden Driver": {
      "1": {
        "power": 202,
        "accuracy": 83,
        "top_spin": 50,
        "back_spin": 50,
        "curl": 60,
        "ball_guide": 2.1
      }
    }
  },
  "Woods": {
    "Hammerhead": {
      "8": {
        "power": 176,
        "accuracy": 100,
        "top_spin": 85,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 4.3
      },
      "7": {
        "power": 175,
        "accuracy": 100,
        "top_spin": 79,
        "back_spin": 80,
        "curl": 98,
        "ball_guide": 4.1
      },
      "6": {
        "power": 175,
        "accuracy": 95,
        "top_spin": 79,
        "back_spin": 73,
        "curl": 77,
        "ball_guide": 4.1
      },
      "5": {
        "power": 170,
        "accuracy": 95,
        "top_spin": 79,
        "back_spin": 60,
        "curl": 77,
        "ball_guide": 3.9
      },
      "4": {
        "power": 170,
        "accuracy": 95,
        "top_spin": 58,
        "back_spin": 60,
        "curl": 71,
        "ball_guide": 3.4
      },
      "3": {
        "power": 170,
        "accuracy": 83,
        "top_spin": 58,
        "back_spin": 41,
        "curl": 71,
        "ball_guide": 3.2
      },
      "2": {
        "power": 170,
        "accuracy": 65,
        "top_spin": 45,
        "back_spin": 41,
        "curl": 65,
        "ball_guide": 3.2
      },
      "1": {
        "power": 169,
        "accuracy": 65,
        "top_spin": 45,
        "back_spin": 30,
        "curl": 65,
        "ball_guide": 2.7
      }
    },
    "Cataclysm": {
      "8": {
        "power": 180,
        "accuracy": 90,
        "top_spin": 100,
        "back_spin": 85,
        "curl": 100,
        "ball_guide": 4.3
      },
      "7": {
        "power": 180,
        "accuracy": 80,
        "top_spin": 93,
        "back_spin": 76,
        "curl": 100,
        "ball_guide": 4.3
      },
      "6": {
        "power": 180,
        "accuracy": 60,
        "top_spin": 85,
        "back_spin": 76,
        "curl": 100,
        "ball_guide": 3.8
      },
      "5": {
        "power": 180,
        "accuracy": 60,
        "top_spin": 71,
        "back_spin": 56,
        "curl": 100,
        "ball_guide": 3.6
      },
      "4": {
        "power": 180,
        "accuracy": 47,
        "top_spin": 63,
        "back_spin": 56,
        "curl": 100,
        "ball_guide": 3.0
      },
      "3": {
        "power": 180,
        "accuracy": 47,
        "top_spin": 50,
        "back_spin": 56,
        "curl": 84,
        "ball_guide": 2.8
      },
      "2": {
        "power": 176,
        "accuracy": 47,
        "top_spin": 50,
        "back_spin": 50,
        "curl": 84,
        "ball_guide": 2.4
      },
      "1": {
        "power": 175,
        "accuracy": 30,
        "top_spin": 50,
        "back_spin": 50,
        "curl": 73,
        "ball_guide": 2.4
      }
    },
    "Guardian": {
      "9": {
        "power": 179,
        "accuracy": 95,
        "top_spin": 35,
        "back_spin": 100,
        "curl": 75,
        "ball_guide": 3.9
      },
      "8": {
        "power": 179,
        "accuracy": 90,
        "top_spin": 31,
        "back_spin": 100,
        "curl": 67,
        "ball_guide": 3.8
      },
      "7": {
        "power": 175,
        "accuracy": 90,
        "top_spin": 24,
        "back_spin": 100,
        "curl": 48,
        "ball_guide": 3.8
      },
      "6": {
        "power": 174,
        "accuracy": 78,
        "top_spin": 24,
        "back_spin": 100,
        "curl": 48,
        "ball_guide": 3.2
      },
      "5": {
        "power": 171,
        "accuracy": 78,
        "top_spin": 24,
        "back_spin": 82,
        "curl": 48,
        "ball_guide": 3.0
      },
      "4": {
        "power": 171,
        "accuracy": 66,
        "top_spin": 18,
        "back_spin": 82,
        "curl": 31,
        "ball_guide": 3.0
      },
      "3": {
        "power": 166,
        "accuracy": 66,
        "top_spin": 12,
        "back_spin": 82,
        "curl": 31,
        "ball_guide": 2.6
      },
      "2": {
        "power": 166,
        "accuracy": 50,
        "top_spin": 12,
        "back_spin": 82,
        "curl": 20,
        "ball_guide": 2.4
      },
      "1": {
        "power": 166,
        "accuracy": 50,
        "top_spin": 0,
        "back_spin": 77,
        "curl": 20,
        "ball_guide": 1.9
      }
    },
    "Sniper": {
      "10": {
        "power": 172,
        "accuracy": 100,
        "top_spin": 68,
        "back_spin": 73,
        "curl": 95,
        "ball_guide": 4.5
      },
      "9": {
        "power": 170,
        "accuracy": 100,
        "top_spin": 51,
        "back_spin": 73,
        "curl": 85,
        "ball_guide": 4.5
      },
      "8": {
        "power": 166,
        "accuracy": 100,
        "top_spin": 45,
        "back_spin": 62,
        "curl": 85,
        "ball_guide": 4.5
      },
      "7": {
        "power": 166,
        "accuracy": 100,
        "top_spin": 39,
        "back_spin": 46,
        "curl": 74,
        "ball_guide": 4.5
      },
      "6": {
        "power": 164,
        "accuracy": 100,
        "top_spin": 39,
        "back_spin": 41,
        "curl": 74,
        "ball_guide": 4.0
      },
      "5": {
        "power": 164,
        "accuracy": 100,
        "top_spin": 34,
        "back_spin": 31,
        "curl": 59,
        "ball_guide": 4.0
      },
      "4": {
        "power": 160,
        "accuracy": 100,
        "top_spin": 34,
        "back_spin": 26,
        "curl": 48,
        "ball_guide": 4.0
      },
      "3": {
        "power": 160,
        "accuracy": 100,
        "top_spin": 22,
        "back_spin": 10,
        "curl": 48,
        "ball_guide": 3.8
      },
      "2": {
        "power": 160,
        "accuracy": 100,
        "top_spin": 17,
        "back_spin": 0,
        "curl": 33,
        "ball_guide": 3.8
      },
      "1": {
        "power": 160,
        "accuracy": 100,
        "top_spin": 0,
        "back_spin": 0,
        "curl": 23,
        "ball_guide": 3.7
      }
    },
    "Horizon": {
      "8": {
        "power": 179,
        "accuracy": 65,
        "top_spin": 100,
        "back_spin": 50,
        "curl": 90,
        "ball_guide": 4.7
      },
      "7": {
        "power": 178,
        "accuracy": 45,
        "top_spin": 100,
        "back_spin": 31,
        "curl": 85,
        "ball_guide": 4.5
      },
      "6": {
        "power": 178,
        "accuracy": 31,
        "top_spin": 100,
        "back_spin": 31,
        "curl": 64,
        "ball_guide": 4.3
      },
      "5": {
        "power": 173,
        "accuracy": 31,
        "top_spin": 94,
        "back_spin": 24,
        "curl": 64,
        "ball_guide": 4.3
      },
      "4": {
        "power": 173,
        "accuracy": 12,
        "top_spin": 94,
        "back_spin": 11,
        "curl": 64,
        "ball_guide": 4.1
      },
      "3": {
        "power": 173,
        "accuracy": 12,
        "top_spin": 74,
        "back_spin": 11,
        "curl": 58,
        "ball_guide": 3.7
      },
      "2": {
        "power": 171,
        "accuracy": 0,
        "top_spin": 74,
        "back_spin": 11,
        "curl": 40,
        "ball_guide": 3.7
      },
      "1": {
        "power": 170,
        "accuracy": 0,
        "top_spin": 74,
        "back_spin": 0,
        "curl": 40,
        "ball_guide": 3.1
      }
    },
    "Big Dawg": {
      "9": {
        "power": 180,
        "accuracy": 60,
        "top_spin": 85,
        "back_spin": 60,
        "curl": 100,
        "ball_guide": 3.2
      },
      "8": {
        "power": 180,
        "accuracy": 56,
        "top_spin": 80,
        "back_spin": 50,
        "curl": 100,
        "ball_guide": 2.9
      },
      "7": {
        "power": 180,
        "accuracy": 44,
        "top_spin": 80,
        "back_spin": 44,
        "curl": 100,
        "ball_guide": 2.3
      },
      "6": {
        "power": 180,
        "accuracy": 25,
        "top_spin": 67,
        "back_spin": 44,
        "curl": 95,
        "ball_guide": 2.3
      },
      "5": {
        "power": 177,
        "accuracy": 25,
        "top_spin": 67,
        "back_spin": 38,
        "curl": 77,
        "ball_guide": 2.3
      },
      "4": {
        "power": 177,
        "accuracy": 25,
        "top_spin": 48,
        "back_spin": 26,
        "curl": 77,
        "ball_guide": 2.1
      },
      "3": {
        "power": 177,
        "accuracy": 25,
        "top_spin": 42,
        "back_spin": 26,
        "curl": 66,
        "ball_guide": 1.5
      },
      "2": {
        "power": 174,
        "accuracy": 20,
        "top_spin": 42,
        "back_spin": 10,
        "curl": 66,
        "ball_guide": 1.5
      },
      "1": {
        "power": 174,
        "accuracy": 20,
        "top_spin": 30,
        "back_spin": 10,
        "curl": 50,
        "ball_guide": 1.3
      }
    },
    "Viper": {
      "10": {
        "power": 170,
        "accuracy": 72,
        "top_spin": 29,
        "back_spin": 62,
        "curl": 67,
        "ball_guide": 3.9
      },
      "9": {
        "power": 170,
        "accuracy": 67,
        "top_spin": 29,
        "back_spin": 51,
        "curl": 67,
        "ball_guide": 3.4
      },
      "8": {
        "power": 170,
        "accuracy": 56,
        "top_spin": 29,
        "back_spin": 51,
        "curl": 51,
        "ball_guide": 3.2
      },
      "7": {
        "power": 170,
        "accuracy": 56,
        "top_spin": 17,
        "back_spin": 35,
        "curl": 46,
        "ball_guide": 3.2
      },
      "6": {
        "power": 166,
        "accuracy": 51,
        "top_spin": 17,
        "back_spin": 35,
        "curl": 46,
        "ball_guide": 2.9
      },
      "5": {
        "power": 166,
        "accuracy": 51,
        "top_spin": 0,
        "back_spin": 30,
        "curl": 36,
        "ball_guide": 2.9
      },
      "4": {
        "power": 165,
        "accuracy": 40,
        "top_spin": 0,
        "back_spin": 30,
        "curl": 36,
        "ball_guide": 2.4
      },
      "3": {
        "power": 165,
        "accuracy": 35,
        "top_spin": 0,
        "back_spin": 30,
        "curl": 20,
        "ball_guide": 2.0
      },
      "2": {
        "power": 164,
        "accuracy": 20,
        "top_spin": 0,
        "back_spin": 20,
        "curl": 20,
        "ball_guide": 2.0
      },
      "1": {
        "power": 160,
        "accuracy": 20,
        "top_spin": 0,
        "back_spin": 20,
        "curl": 10,
        "ball_guide": 1.9
      }
    },
    "Golden_Wood": {
      "1": {
        "power": 166,
        "accuracy": 51,
        "top_spin": 50,
        "back_spin": 50,
        "curl": 60,
        "ball_guide": 2.1
      }
    }
  },
  "Long_Irons": {
    "Tsunami": {
      "8": {
        "power": 135,
        "accuracy": 92,
        "top_spin": 100,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 3.5
      },
      "7": {
        "power": 135,
        "accuracy": 81,
        "top_spin": 100,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 3.1
      },
      "6": {
        "power": 134,
        "accuracy": 60,
        "top_spin": 100,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 2.7
      },
      "5": {
        "power": 134,
        "accuracy": 60,
        "top_spin": 100,
        "back_spin": 100,
        "curl": 82,
        "ball_guide": 2.2
      },
      "4": {
        "power": 133,
        "accuracy": 41,
        "top_spin": 100,
        "back_spin": 87,
        "curl": 82,
        "ball_guide": 2.2
      },
      "3": {
        "power": 133,
        "accuracy": 29,
        "top_spin": 100,
        "back_spin": 87,
        "curl": 64,
        "ball_guide": 2.0
      },
      "2": {
        "power": 129,
        "accuracy": 23,
        "top_spin": 100,
        "back_spin": 87,
        "curl": 64,
        "ball_guide": 1.4
      },
      "1": {
        "power": 127,
        "accuracy": 23,
        "top_spin": 100,
        "back_spin": 70,
        "curl": 64,
        "ball_guide": 1.2
      }
    },
    "B52": {
      "8": {
        "power": 135,
        "accuracy": 100,
        "top_spin": 65,
        "back_spin": 65,
        "curl": 65,
        "ball_guide": 4.5
      },
      "7": {
        "power": 135,
        "accuracy": 100,
        "top_spin": 55,
        "back_spin": 58,
        "curl": 56,
        "ball_guide": 4.5
      },
      "6": {
        "power": 135,
        "accuracy": 98,
        "top_spin": 55,
        "back_spin": 45,
        "curl": 56,
        "ball_guide": 3.8
      },
      "5": {
        "power": 135,
        "accuracy": 98,
        "top_spin": 33,
        "back_spin": 38,
        "curl": 43,
        "ball_guide": 3.8
      },
      "4": {
        "power": 135,
        "accuracy": 79,
        "top_spin": 33,
        "back_spin": 25,
        "curl": 37,
        "ball_guide": 3.8
      },
      "3": {
        "power": 132,
        "accuracy": 79,
        "top_spin": 13,
        "back_spin": 25,
        "curl": 37,
        "ball_guide": 3.6
      },
      "2": {
        "power": 127,
        "accuracy": 73,
        "top_spin": 0,
        "back_spin": 25,
        "curl": 37,
        "ball_guide": 3.6
      },
      "1": {
        "power": 127,
        "accuracy": 62,
        "top_spin": 0,
        "back_spin": 25,
        "curl": 20,
        "ball_guide": 3.4
      }
    },
    "Grim Reaper": {
      "8": {
        "power": 128,
        "accuracy": 90,
        "top_spin": 40,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 4.0
      },
      "7": {
        "power": 126,
        "accuracy": 81,
        "top_spin": 28,
        "back_spin": 100,
        "curl": 98,
        "ball_guide": 3.8
      },
      "6": {
        "power": 126,
        "accuracy": 60,
        "top_spin": 12,
        "back_spin": 100,
        "curl": 91,
        "ball_guide": 3.8
      },
      "5": {
        "power": 125,
        "accuracy": 60,
        "top_spin": 12,
        "back_spin": 83,
        "curl": 91,
        "ball_guide": 3.4
      },
      "4": {
        "power": 125,
        "accuracy": 60,
        "top_spin": 12,
        "back_spin": 70,
        "curl": 72,
        "ball_guide": 3.2
      },
      "3": {
        "power": 125,
        "accuracy": 42,
        "top_spin": 12,
        "back_spin": 58,
        "curl": 66,
        "ball_guide": 3.2
      },
      "2": {
        "power": 125,
        "accuracy": 30,
        "top_spin": 12,
        "back_spin": 40,
        "curl": 66,
        "ball_guide": 3.0
      },
      "1": {
        "power": 125,
        "accuracy": 30,
        "top_spin": 0,
        "back_spin": 40,
        "curl": 60,
        "ball_guide": 2.4
      }
    },
    "Grizzly": {
      "9": {
        "power": 129,
        "accuracy": 100,
        "top_spin": 50,
        "back_spin": 70,
        "curl": 100,
        "ball_guide": 4.4
      },
      "8": {
        "power": 126,
        "accuracy": 100,
        "top_spin": 46,
        "back_spin": 64,
        "curl": 100,
        "ball_guide": 4.4
      },
      "7": {
        "power": 126,
        "accuracy": 100,
        "top_spin": 38,
        "back_spin": 45,
        "curl": 90,
        "ball_guide": 4.4
      },
      "6": {
        "power": 126,
        "accuracy": 96,
        "top_spin": 38,
        "back_spin": 45,
        "curl": 82,
        "ball_guide": 3.8
      },
      "5": {
        "power": 122,
        "accuracy": 96,
        "top_spin": 30,
        "back_spin": 40,
        "curl": 82,
        "ball_guide": 3.8
      },
      "4": {
        "power": 122,
        "accuracy": 79,
        "top_spin": 30,
        "back_spin": 40,
        "curl": 77,
        "ball_guide": 3.4
      },
      "3": {
        "power": 122,
        "accuracy": 79,
        "top_spin": 18,
        "back_spin": 36,
        "curl": 60,
        "ball_guide": 3.4
      },
      "1": {
        "power": 122,
        "accuracy": 73,
        "top_spin": 0,
        "back_spin": 20,
        "curl": 45,
        "ball_guide": 3.0
      },
      "2": {
        "power": 122,
        "accuracy": 73,
        "top_spin": 18,
        "back_spin": 20,
        "curl": 60,
        "ball_guide": 3.0
      }
    },
    "Goliath": {
      "9": {
        "power": 135,
        "accuracy": 55,
        "top_spin": 100,
        "back_spin": 70,
        "curl": 100,
        "ball_guide": 3.9
      },
      "8": {
        "power": 135,
        "accuracy": 52,
        "top_spin": 100,
        "back_spin": 66,
        "curl": 90,
        "ball_guide": 3.9
      },
      "7": {
        "power": 135,
        "accuracy": 52,
        "top_spin": 100,
        "back_spin": 60,
        "curl": 71,
        "ball_guide": 3.5
      },
      "6": {
        "power": 135,
        "accuracy": 34,
        "top_spin": 100,
        "back_spin": 47,
        "curl": 65,
        "ball_guide": 3.5
      },
      "5": {
        "power": 135,
        "accuracy": 28,
        "top_spin": 90,
        "back_spin": 47,
        "curl": 65,
        "ball_guide": 2.9
      },
      "4": {
        "power": 132,
        "accuracy": 28,
        "top_spin": 90,
        "back_spin": 30,
        "curl": 59,
        "ball_guide": 2.9
      },
      "3": {
        "power": 132,
        "accuracy": 16,
        "top_spin": 90,
        "back_spin": 30,
        "curl": 42,
        "ball_guide": 2.7
      },
      "2": {
        "power": 132,
        "accuracy": 0,
        "top_spin": 84,
        "back_spin": 30,
        "curl": 42,
        "ball_guide": 2.3
      },
      "1": {
        "power": 130,
        "accuracy": 0,
        "top_spin": 66,
        "back_spin": 30,
        "curl": 37,
        "ball_guide": 2.3
      }
    },
    "Backbone": {
      "10": {
        "power": 127,
        "accuracy": 92,
        "top_spin": 39,
        "back_spin": 67,
        "curl": 57,
        "ball_guide": 3.6
      },
      "9": {
        "power": 127,
        "accuracy": 82,
        "top_spin": 39,
        "back_spin": 67,
        "curl": 41,
        "ball_guide": 3.4
      },
      "8": {
        "power": 123,
        "accuracy": 76,
        "top_spin": 39,
        "back_spin": 56,
        "curl": 41,
        "ball_guide": 3.4
      },
      "7": {
        "power": 120,
        "accuracy": 76,
        "top_spin": 39,
        "back_spin": 51,
        "curl": 41,
        "ball_guide": 2.9
      },
      "6": {
        "power": 120,
        "accuracy": 66,
        "top_spin": 21,
        "back_spin": 51,
        "curl": 35,
        "ball_guide": 2.9
      },
      "5": {
        "power": 119,
        "accuracy": 66,
        "top_spin": 21,
        "back_spin": 35,
        "curl": 35,
        "ball_guide": 2.5
      },
      "4": {
        "power": 119,
        "accuracy": 50,
        "top_spin": 10,
        "back_spin": 35,
        "curl": 30,
        "ball_guide": 2.5
      },
      "3": {
        "power": 119,
        "accuracy": 40,
        "top_spin": 10,
        "back_spin": 30,
        "curl": 30,
        "ball_guide": 2.0
      },
      "2": {
        "power": 118,
        "accuracy": 40,
        "top_spin": 10,
        "back_spin": 30,
        "curl": 15,
        "ball_guide": 1.7
      },
      "1": {
        "power": 118,
        "accuracy": 30,
        "top_spin": 10,
        "back_spin": 15,
        "curl": 15,
        "ball_guide": 1.5
      }
    },
    "Saturn": {
      "10": {
        "power": 124,
        "accuracy": 56,
        "top_spin": 66,
        "back_spin": 92,
        "curl": 81,
        "ball_guide": 3.9
      },
      "9": {
        "power": 124,
        "accuracy": 56,
        "top_spin": 66,
        "back_spin": 82,
        "curl": 65,
        "ball_guide": 3.7
      },
      "8": {
        "power": 120,
        "accuracy": 51,
        "top_spin": 66,
        "back_spin": 82,
        "curl": 65,
        "ball_guide": 3.4
      },
      "7": {
        "power": 120,
        "accuracy": 51,
        "top_spin": 48,
        "back_spin": 71,
        "curl": 65,
        "ball_guide": 3.4
      },
      "6": {
        "power": 119,
        "accuracy": 51,
        "top_spin": 37,
        "back_spin": 71,
        "curl": 65,
        "ball_guide": 2.9
      },
      "5": {
        "power": 119,
        "accuracy": 35,
        "top_spin": 37,
        "back_spin": 61,
        "curl": 65,
        "ball_guide": 2.7
      },
      "4": {
        "power": 119,
        "accuracy": 35,
        "top_spin": 26,
        "back_spin": 45,
        "curl": 60,
        "ball_guide": 2.7
      },
      "3": {
        "power": 115,
        "accuracy": 35,
        "top_spin": 26,
        "back_spin": 35,
        "curl": 60,
        "ball_guide": 2.5
      },
      "2": {
        "power": 115,
        "accuracy": 20,
        "top_spin": 20,
        "back_spin": 35,
        "curl": 60,
        "ball_guide": 2.2
      },
      "1": {
        "power": 115,
        "accuracy": 20,
        "top_spin": 20,
        "back_spin": 30,
        "curl": 50,
        "ball_guide": 1.7
      }
    }
  },
  "Short_Irons": {
    "Falcon": {
      "8": {
        "power": 90,
        "accuracy": 95,
        "top_spin": 100,
        "back_spin": 80,
        "curl": 100,
        "ball_guide": 4.5
      },
      "7": {
        "power": 88,
        "accuracy": 80,
        "top_spin": 90,
        "back_spin": 78,
        "curl": 98,
        "ball_guide": 4.5
      },
      "6": {
        "power": 88,
        "accuracy": 80,
        "top_spin": 80,
        "back_spin": 78,
        "curl": 79,
        "ball_guide": 3.9
      },
      "5": {
        "power": 85,
        "accuracy": 64,
        "top_spin": 80,
        "back_spin": 72,
        "curl": 79,
        "ball_guide": 3.9
      },
      "4": {
        "power": 85,
        "accuracy": 64,
        "top_spin": 53,
        "back_spin": 60,
        "curl": 70,
        "ball_guide": 3.9
      },
      "3": {
        "power": 82,
        "accuracy": 59,
        "top_spin": 53,
        "back_spin": 60,
        "curl": 70,
        "ball_guide": 3.3
      },
      "2": {
        "power": 82,
        "accuracy": 50,
        "top_spin": 45,
        "back_spin": 60,
        "curl": 45,
        "ball_guide": 3.3
      },
      "1": {
        "power": 81,
        "accuracy": 50,
        "top_spin": 45,
        "back_spin": 45,
        "curl": 45,
        "ball_guide": 3.0
      }
    },
    "Kingfisher": {
      "8": {
        "power": 84,
        "accuracy": 100,
        "top_spin": 42,
        "back_spin": 90,
        "curl": 100,
        "ball_guide": 4.7
      },
      "7": {
        "power": 83,
        "accuracy": 94,
        "top_spin": 42,
        "back_spin": 67,
        "curl": 100,
        "ball_guide": 4.4
      },
      "6": {
        "power": 79,
        "accuracy": 88,
        "top_spin": 42,
        "back_spin": 67,
        "curl": 100,
        "ball_guide": 4.0
      },
      "5": {
        "power": 79,
        "accuracy": 88,
        "top_spin": 42,
        "back_spin": 61,
        "curl": 75,
        "ball_guide": 3.6
      },
      "4": {
        "power": 79,
        "accuracy": 88,
        "top_spin": 15,
        "back_spin": 61,
        "curl": 57,
        "ball_guide": 3.4
      },
      "3": {
        "power": 79,
        "accuracy": 83,
        "top_spin": 15,
        "back_spin": 50,
        "curl": 57,
        "ball_guide": 2.8
      },
      "2": {
        "power": 79,
        "accuracy": 69,
        "top_spin": 15,
        "back_spin": 50,
        "curl": 40,
        "ball_guide": 2.7
      },
      "1": {
        "power": 79,
        "accuracy": 65,
        "top_spin": 15,
        "back_spin": 50,
        "curl": 17,
        "ball_guide": 2.3
      }
    },
    "Thorn": {
      "9": {
        "power": 90,
        "accuracy": 57,
        "top_spin": 60,
        "back_spin": 100,
        "curl": 75,
        "ball_guide": 4.4
      },
      "8": {
        "power": 90,
        "accuracy": 57,
        "top_spin": 50,
        "back_spin": 100,
        "curl": 70,
        "ball_guide": 4.2
      },
      "7": {
        "power": 89,
        "accuracy": 57,
        "top_spin": 33,
        "back_spin": 100,
        "curl": 70,
        "ball_guide": 3.7
      },
      "6": {
        "power": 89,
        "accuracy": 52,
        "top_spin": 33,
        "back_spin": 100,
        "curl": 44,
        "ball_guide": 3.3
      },
      "5": {
        "power": 86,
        "accuracy": 52,
        "top_spin": 8,
        "back_spin": 100,
        "curl": 36,
        "ball_guide": 3.3
      },
      "4": {
        "power": 86,
        "accuracy": 43,
        "top_spin": 8,
        "back_spin": 85,
        "curl": 36,
        "ball_guide": 3.1
      },
      "3": {
        "power": 83,
        "accuracy": 43,
        "top_spin": 0,
        "back_spin": 85,
        "curl": 20,
        "ball_guide": 3.1
      },
      "2": {
        "power": 81,
        "accuracy": 43,
        "top_spin": 0,
        "back_spin": 80,
        "curl": 20,
        "ball_guide": 2.7
      },
      "1": {
        "power": 81,
        "accuracy": 30,
        "top_spin": 0,
        "back_spin": 75,
        "curl": 20,
        "ball_guide": 2.3
      }
    },
    "Hornet": {
      "9": {
        "power": 88,
        "accuracy": 100,
        "top_spin": 80,
        "back_spin": 52,
        "curl": 95,
        "ball_guide": 4.1
      },
      "8": {
        "power": 88,
        "accuracy": 96,
        "top_spin": 68,
        "back_spin": 52,
        "curl": 88,
        "ball_guide": 4.1
      },
      "7": {
        "power": 88,
        "accuracy": 96,
        "top_spin": 68,
        "back_spin": 36,
        "curl": 79,
        "ball_guide": 3.7
      },
      "6": {
        "power": 86,
        "accuracy": 96,
        "top_spin": 68,
        "back_spin": 30,
        "curl": 79,
        "ball_guide": 3.2
      },
      "5": {
        "power": 86,
        "accuracy": 91,
        "top_spin": 43,
        "back_spin": 30,
        "curl": 62,
        "ball_guide": 3.2
      },
      "4": {
        "power": 84,
        "accuracy": 91,
        "top_spin": 35,
        "back_spin": 30,
        "curl": 38,
        "ball_guide": 3.2
      },
      "3": {
        "power": 84,
        "accuracy": 91,
        "top_spin": 35,
        "back_spin": 20,
        "curl": 30,
        "ball_guide": 2.7
      },
      "2": {
        "power": 82,
        "accuracy": 78,
        "top_spin": 35,
        "back_spin": 20,
        "curl": 30,
        "ball_guide": 2.3
      },
      "1": {
        "power": 79,
        "accuracy": 78,
        "top_spin": 20,
        "back_spin": 20,
        "curl": 30,
        "ball_guide": 2.2
      }
    },
    "Claw": {
      "10": {
        "power": 87,
        "accuracy": 75,
        "top_spin": 73,
        "back_spin": 97,
        "curl": 100,
        "ball_guide": 3.2
      },
      "9": {
        "power": 86,
        "accuracy": 66,
        "top_spin": 51,
        "back_spin": 97,
        "curl": 100,
        "ball_guide": 3.2
      },
      "8": {
        "power": 86,
        "accuracy": 54,
        "top_spin": 51,
        "back_spin": 87,
        "curl": 100,
        "ball_guide": 3.1
      },
      "7": {
        "power": 82,
        "accuracy": 54,
        "top_spin": 36,
        "back_spin": 83,
        "curl": 100,
        "ball_guide": 3.1
      },
      "6": {
        "power": 82,
        "accuracy": 50,
        "top_spin": 14,
        "back_spin": 83,
        "curl": 100,
        "ball_guide": 2.7
      },
      "5": {
        "power": 80,
        "accuracy": 50,
        "top_spin": 14,
        "back_spin": 78,
        "curl": 100,
        "ball_guide": 2.3
      },
      "4": {
        "power": 77,
        "accuracy": 41,
        "top_spin": 14,
        "back_spin": 78,
        "curl": 94,
        "ball_guide": 2.3
      },
      "3": {
        "power": 77,
        "accuracy": 41,
        "top_spin": 0,
        "back_spin": 64,
        "curl": 94,
        "ball_guide": 2.1
      },
      "2": {
        "power": 76,
        "accuracy": 29,
        "top_spin": 0,
        "back_spin": 55,
        "curl": 94,
        "ball_guide": 2.1
      },
      "1": {
        "power": 76,
        "accuracy": 25,
        "top_spin": 0,
        "back_spin": 55,
        "curl": 80,
        "ball_guide": 1.7
      }
    },
    "Apache": {
      "9": {
        "power": 90,
        "accuracy": 55,
        "top_spin": 100,
        "back_spin": 55,
        "curl": 90,
        "ball_guide": 3.5
      },
      "8": {
        "power": 90,
        "accuracy": 32,
        "top_spin": 94,
        "back_spin": 36,
        "curl": 84,
        "ball_guide": 2.9
      },
      "7": {
        "power": 90,
        "accuracy": 32,
        "top_spin": 77,
        "back_spin": 36,
        "curl": 57,
        "ball_guide": 2.7
      },
      "6": {
        "power": 90,
        "accuracy": 27,
        "top_spin": 51,
        "back_spin": 25,
        "curl": 57,
        "ball_guide": 2.7
      },
      "5": {
        "power": 89,
        "accuracy": 27,
        "top_spin": 51,
        "back_spin": 25,
        "curl": 41,
        "ball_guide": 2.1
      },
      "4": {
        "power": 89,
        "accuracy": 17,
        "top_spin": 43,
        "back_spin": 10,
        "curl": 41,
        "ball_guide": 2.1
      },
      "3": {
        "power": 86,
        "accuracy": 17,
        "top_spin": 43,
        "back_spin": 10,
        "curl": 25,
        "ball_guide": 2.0
      },
      "2": {
        "power": 84,
        "accuracy": 4,
        "top_spin": 43,
        "back_spin": 0,
        "curl": 25,
        "ball_guide": 2.0
      },
      "1": {
        "power": 84,
        "accuracy": 0,
        "top_spin": 28,
        "back_spin": 0,
        "curl": 25,
        "ball_guide": 1.5
      }
    },
    "Runner": {
      "10": {
        "power": 82,
        "accuracy": 66,
        "top_spin": 97,
        "back_spin": 37,
        "curl": 90,
        "ball_guide": 3.7
      },
      "9": {
        "power": 82,
        "accuracy": 66,
        "top_spin": 97,
        "back_spin": 28,
        "curl": 83,
        "ball_guide": 3.2
      },
      "8": {
        "power": 82,
        "accuracy": 53,
        "top_spin": 97,
        "back_spin": 23,
        "curl": 68,
        "ball_guide": 3.2
      },
      "7": {
        "power": 81,
        "accuracy": 53,
        "top_spin": 97,
        "back_spin": 23,
        "curl": 46,
        "ball_guide": 2.9
      },
      "6": {
        "power": 80,
        "accuracy": 45,
        "top_spin": 97,
        "back_spin": 23,
        "curl": 46,
        "ball_guide": 2.4
      },
      "5": {
        "power": 80,
        "accuracy": 36,
        "top_spin": 97,
        "back_spin": 9,
        "curl": 38,
        "ball_guide": 2.4
      },
      "4": {
        "power": 78,
        "accuracy": 24,
        "top_spin": 97,
        "back_spin": 9,
        "curl": 38,
        "ball_guide": 2.2
      },
      "3": {
        "power": 75,
        "accuracy": 24,
        "top_spin": 97,
        "back_spin": 9,
        "curl": 31,
        "ball_guide": 1.9
      },
      "2": {
        "power": 75,
        "accuracy": 24,
        "top_spin": 90,
        "back_spin": 0,
        "curl": 31,
        "ball_guide": 1.5
      },
      "1": {
        "power": 75,
        "accuracy": 20,
        "top_spin": 90,
        "back_spin": 0,
        "curl": 10,
        "ball_guide": 1.2
      }
    }
  },
  "Wedges": {
    "Endbringer": {
      "8": {
        "power": 44,
        "accuracy": 100,
        "top_spin": 100,
        "back_spin": 65,
        "curl": 100,
        "ball_guide": 4.3
      },
      "7": {
        "power": 44,
        "accuracy": 100,
        "top_spin": 85,
        "back_spin": 54,
        "curl": 100,
        "ball_guide": 4.2
      },
      "6": {
        "power": 44,
        "accuracy": 95,
        "top_spin": 56,
        "back_spin": 54,
        "curl": 79,
        "ball_guide": 4.2
      },
      "5": {
        "power": 43,
        "accuracy": 95,
        "top_spin": 56,
        "back_spin": 36,
        "curl": 56,
        "ball_guide": 4.2
      },
      "4": {
        "power": 43,
        "accuracy": 79,
        "top_spin": 38,
        "back_spin": 36,
        "curl": 56,
        "ball_guide": 4.0
      },
      "3": {
        "power": 41,
        "accuracy": 79,
        "top_spin": 38,
        "back_spin": 25,
        "curl": 45,
        "ball_guide": 4.0
      },
      "2": {
        "power": 41,
        "accuracy": 70,
        "top_spin": 30,
        "back_spin": 25,
        "curl": 45,
        "ball_guide": 3.6
      },
      "1": {
        "power": 39,
        "accuracy": 70,
        "top_spin": 30,
        "back_spin": 20,
        "curl": 17,
        "ball_guide": 3.6
      }
    },
    "Rapier": {
      "9": {
        "power": 42,
        "accuracy": 95,
        "top_spin": 100,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 4.2
      },
      "8": {
        "power": 42,
        "accuracy": 87,
        "top_spin": 100,
        "back_spin": 100,
        "curl": 79,
        "ball_guide": 4.2
      },
      "7": {
        "power": 42,
        "accuracy": 87,
        "top_spin": 95,
        "back_spin": 91,
        "curl": 79,
        "ball_guide": 3.7
      },
      "6": {
        "power": 40,
        "accuracy": 72,
        "top_spin": 95,
        "back_spin": 91,
        "curl": 79,
        "ball_guide": 3.6
      },
      "5": {
        "power": 40,
        "accuracy": 63,
        "top_spin": 87,
        "back_spin": 75,
        "curl": 79,
        "ball_guide": 3.6
      },
      "4": {
        "power": 38,
        "accuracy": 58,
        "top_spin": 87,
        "back_spin": 75,
        "curl": 79,
        "ball_guide": 3.2
      },
      "3": {
        "power": 38,
        "accuracy": 58,
        "top_spin": 71,
        "back_spin": 70,
        "curl": 50,
        "ball_guide": 3.2
      },
      "2": {
        "power": 38,
        "accuracy": 54,
        "top_spin": 71,
        "back_spin": 60,
        "curl": 50,
        "ball_guide": 2.8
      },
      "1": {
        "power": 38,
        "accuracy": 45,
        "top_spin": 49,
        "back_spin": 60,
        "curl": 50,
        "ball_guide": 2.7
      }
    },
    "Firefly": {
      "8": {
        "power": 39,
        "accuracy": 90,
        "top_spin": 100,
        "back_spin": 75,
        "curl": 85,
        "ball_guide": 4.5
      },
      "7": {
        "power": 38,
        "accuracy": 70,
        "top_spin": 100,
        "back_spin": 61,
        "curl": 83,
        "ball_guide": 4.5
      },
      "6": {
        "power": 38,
        "accuracy": 53,
        "top_spin": 100,
        "back_spin": 55,
        "curl": 83,
        "ball_guide": 4.1
      },
      "5": {
        "power": 37,
        "accuracy": 53,
        "top_spin": 100,
        "back_spin": 37,
        "curl": 61,
        "ball_guide": 4.1
      },
      "4": {
        "power": 37,
        "accuracy": 48,
        "top_spin": 81,
        "back_spin": 25,
        "curl": 61,
        "ball_guide": 4.1
      },
      "3": {
        "power": 37,
        "accuracy": 48,
        "top_spin": 72,
        "back_spin": 25,
        "curl": 29,
        "ball_guide": 3.8
      },
      "2": {
        "power": 35,
        "accuracy": 39,
        "top_spin": 72,
        "back_spin": 25,
        "curl": 29,
        "ball_guide": 3.6
      },
      "1": {
        "power": 35,
        "accuracy": 39,
        "top_spin": 72,
        "back_spin": 15,
        "curl": 20,
        "ball_guide": 3.2
      }
    },
    "Boomerang": {
      "8": {
        "power": 45,
        "accuracy": 98,
        "top_spin": 60,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 4.2
      },
      "7": {
        "power": 45,
        "accuracy": 86,
        "top_spin": 57,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 3.9
      },
      "6": {
        "power": 44,
        "accuracy": 70,
        "top_spin": 57,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 3.6
      },
      "5": {
        "power": 42,
        "accuracy": 70,
        "top_spin": 47,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 3.0
      },
      "4": {
        "power": 42,
        "accuracy": 54,
        "top_spin": 47,
        "back_spin": 95,
        "curl": 83,
        "ball_guide": 3.0
      },
      "3": {
        "power": 41,
        "accuracy": 54,
        "top_spin": 30,
        "back_spin": 95,
        "curl": 83,
        "ball_guide": 2.5
      },
      "2": {
        "power": 41,
        "accuracy": 45,
        "top_spin": 30,
        "back_spin": 79,
        "curl": 83,
        "ball_guide": 2.4
      },
      "1": {
        "power": 39,
        "accuracy": 45,
        "top_spin": 30,
        "back_spin": 79,
        "curl": 64,
        "ball_guide": 2.2
      }
    },
    "Skewer": {
      "10": {
        "power": 42,
        "accuracy": 71,
        "top_spin": 62,
        "back_spin": 87,
        "curl": 88,
        "ball_guide": 3.8
      },
      "9": {
        "power": 42,
        "accuracy": 58,
        "top_spin": 62,
        "back_spin": 87,
        "curl": 79,
        "ball_guide": 3.5
      },
      "8": {
        "power": 42,
        "accuracy": 58,
        "top_spin": 39,
        "back_spin": 77,
        "curl": 79,
        "ball_guide": 3.4
      },
      "7": {
        "power": 40,
        "accuracy": 50,
        "top_spin": 39,
        "back_spin": 77,
        "curl": 70,
        "ball_guide": 3.4
      },
      "6": {
        "power": 39,
        "accuracy": 50,
        "top_spin": 39,
        "back_spin": 68,
        "curl": 70,
        "ball_guide": 3.0
      },
      "5": {
        "power": 39,
        "accuracy": 41,
        "top_spin": 32,
        "back_spin": 68,
        "curl": 43,
        "ball_guide": 3.0
      },
      "4": {
        "power": 39,
        "accuracy": 41,
        "top_spin": 32,
        "back_spin": 54,
        "curl": 43,
        "ball_guide": 2.7
      },
      "3": {
        "power": 38,
        "accuracy": 29,
        "top_spin": 25,
        "back_spin": 54,
        "curl": 26,
        "ball_guide": 2.7
      },
      "2": {
        "power": 36,
        "accuracy": 29,
        "top_spin": 25,
        "back_spin": 49,
        "curl": 26,
        "ball_guide": 2.4
      },
      "1": {
        "power": 36,
        "accuracy": 25,
        "top_spin": 25,
        "back_spin": 40,
        "curl": 26,
        "ball_guide": 2.0
      }
    },
    "Down In One": {
      "9": {
        "power": 45,
        "accuracy": 100,
        "top_spin": 100,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 1.5
      },
      "8": {
        "power": 44,
        "accuracy": 100,
        "top_spin": 100,
        "back_spin": 64,
        "curl": 94,
        "ball_guide": 1.5
      },
      "7": {
        "power": 44,
        "accuracy": 100,
        "top_spin": 89,
        "back_spin": 47,
        "curl": 84,
        "ball_guide": 1.5
      },
      "6": {
        "power": 44,
        "accuracy": 100,
        "top_spin": 63,
        "back_spin": 36,
        "curl": 84,
        "ball_guide": 1.3
      },
      "5": {
        "power": 44,
        "accuracy": 100,
        "top_spin": 55,
        "back_spin": 20,
        "curl": 64,
        "ball_guide": 1.3
      },
      "4": {
        "power": 44,
        "accuracy": 89,
        "top_spin": 39,
        "back_spin": 15,
        "curl": 64,
        "ball_guide": 1.3
      },
      "3": {
        "power": 44,
        "accuracy": 89,
        "top_spin": 15,
        "back_spin": 15,
        "curl": 54,
        "ball_guide": 1.0
      },
      "2": {
        "power": 43,
        "accuracy": 80,
        "top_spin": 15,
        "back_spin": 0,
        "curl": 54,
        "ball_guide": 1.0
      },
      "1": {
        "power": 41,
        "accuracy": 80,
        "top_spin": 0,
        "back_spin": 0,
        "curl": 45,
        "ball_guide": 1.0
      }
    },
    "Dart": {
      "10": {
        "power": 41,
        "accuracy": 64,
        "top_spin": 22,
        "back_spin": 47,
        "curl": 72,
        "ball_guide": 3.3
      },
      "9": {
        "power": 41,
        "accuracy": 60,
        "top_spin": 22,
        "back_spin": 32,
        "curl": 72,
        "ball_guide": 3.0
      },
      "8": {
        "power": 41,
        "accuracy": 47,
        "top_spin": 15,
        "back_spin": 32,
        "curl": 54,
        "ball_guide": 3.0
      },
      "7": {
        "power": 39,
        "accuracy": 43,
        "top_spin": 15,
        "back_spin": 32,
        "curl": 54,
        "ball_guide": 2.8
      },
      "6": {
        "power": 39,
        "accuracy": 43,
        "top_spin": 7,
        "back_spin": 23,
        "curl": 28,
        "ball_guide": 2.8
      },
      "5": {
        "power": 39,
        "accuracy": 30,
        "top_spin": 7,
        "back_spin": 23,
        "curl": 19,
        "ball_guide": 2.5
      },
      "4": {
        "power": 37,
        "accuracy": 30,
        "top_spin": 0,
        "back_spin": 9,
        "curl": 19,
        "ball_guide": 2.5
      },
      "3": {
        "power": 37,
        "accuracy": 22,
        "top_spin": 0,
        "back_spin": 9,
        "curl": 10,
        "ball_guide": 2.1
      },
      "2": {
        "power": 35,
        "accuracy": 22,
        "top_spin": 0,
        "back_spin": 0,
        "curl": 10,
        "ball_guide": 1.9
      },
      "1": {
        "power": 35,
        "accuracy": 10,
        "top_spin": 0,
        "back_spin": 0,
        "curl": 10,
        "ball_guide": 1.7
      }
    },
    "Golden_Wedge": {
      "1": {
        "power": 39,
        "accuracy": 30,
        "top_spin": 20,
        "back_spin": 20,
        "curl": 20,
        "ball_guide": 1.7
      }
    }
  },
  "Rough_Irons": {
    "Amazon": {
      "8": {
        "power": 135,
        "accuracy": 100,
        "top_spin": 100,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 3.0
      },
      "7": {
        "power": 135,
        "accuracy": 92,
        "top_spin": 100,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 2.5
      },
      "6": {
        "power": 135,
        "accuracy": 74,
        "top_spin": 100,
        "back_spin": 100,
        "curl": 80,
        "ball_guide": 2.2
      },
      "5": {
        "power": 135,
        "accuracy": 65,
        "top_spin": 100,
        "back_spin": 86,
        "curl": 80,
        "ball_guide": 1.8
      },
      "4": {
        "power": 135,
        "accuracy": 40,
        "top_spin": 92,
        "back_spin": 79,
        "curl": 80,
        "ball_guide": 1.8
      },
      "3": {
        "power": 135,
        "accuracy": 40,
        "top_spin": 86,
        "back_spin": 79,
        "curl": 64,
        "ball_guide": 1.2
      },
      "2": {
        "power": 131,
        "accuracy": 25,
        "top_spin": 86,
        "back_spin": 60,
        "curl": 64,
        "ball_guide": 1.2
      },
      "1": {
        "power": 121,
        "accuracy": 25,
        "top_spin": 75,
        "back_spin": 60,
        "curl": 64,
        "ball_guide": 1.0
      }
    },
    "Off Roader": {
      "8": {
        "power": 133,
        "accuracy": 98,
        "top_spin": 85,
        "back_spin": 90,
        "curl": 65,
        "ball_guide": 4.6
      },
      "7": {
        "power": 131,
        "accuracy": 96,
        "top_spin": 68,
        "back_spin": 87,
        "curl": 54,
        "ball_guide": 4.5
      },
      "6": {
        "power": 131,
        "accuracy": 96,
        "top_spin": 47,
        "back_spin": 72,
        "curl": 54,
        "ball_guide": 4.3
      },
      "5": {
        "power": 127,
        "accuracy": 79,
        "top_spin": 47,
        "back_spin": 72,
        "curl": 54,
        "ball_guide": 3.6
      },
      "4": {
        "power": 115,
        "accuracy": 79,
        "top_spin": 47,
        "back_spin": 58,
        "curl": 54,
        "ball_guide": 3.4
      },
      "3": {
        "power": 111,
        "accuracy": 63,
        "top_spin": 47,
        "back_spin": 58,
        "curl": 30,
        "ball_guide": 3.4
      },
      "2": {
        "power": 111,
        "accuracy": 40,
        "top_spin": 47,
        "back_spin": 45,
        "curl": 30,
        "ball_guide": 3.2
      },
      "1": {
        "power": 108,
        "accuracy": 40,
        "top_spin": 30,
        "back_spin": 45,
        "curl": 30,
        "ball_guide": 2.9
      }
    },
    "Nirvana": {
      "9": {
        "power": 135,
        "accuracy": 100,
        "top_spin": 60,
        "back_spin": 70,
        "curl": 98,
        "ball_guide": 4.5
      },
      "8": {
        "power": 135,
        "accuracy": 100,
        "top_spin": 59,
        "back_spin": 65,
        "curl": 87,
        "ball_guide": 4.5
      },
      "7": {
        "power": 129,
        "accuracy": 100,
        "top_spin": 59,
        "back_spin": 58,
        "curl": 62,
        "ball_guide": 4.5
      },
      "6": {
        "power": 129,
        "accuracy": 97,
        "top_spin": 59,
        "back_spin": 44,
        "curl": 62,
        "ball_guide": 3.9
      },
      "5": {
        "power": 123,
        "accuracy": 97,
        "top_spin": 42,
        "back_spin": 44,
        "curl": 55,
        "ball_guide": 3.9
      },
      "4": {
        "power": 123,
        "accuracy": 74,
        "top_spin": 42,
        "back_spin": 38,
        "curl": 55,
        "ball_guide": 3.5
      },
      "3": {
        "power": 112,
        "accuracy": 74,
        "top_spin": 36,
        "back_spin": 38,
        "curl": 40,
        "ball_guide": 3.5
      },
      "2": {
        "power": 112,
        "accuracy": 60,
        "top_spin": 36,
        "back_spin": 20,
        "curl": 40,
        "ball_guide": 3.3
      },
      "1": {
        "power": 112,
        "accuracy": 60,
        "top_spin": 20,
        "back_spin": 20,
        "curl": 40,
        "ball_guide": 2.9
      }
    },
    "Razor": {
      "9": {
        "power": 131,
        "accuracy": 100,
        "top_spin": 55,
        "back_spin": 85,
        "curl": 70,
        "ball_guide": 4.2
      },
      "8": {
        "power": 129,
        "accuracy": 100,
        "top_spin": 53,
        "back_spin": 73,
        "curl": 60,
        "ball_guide": 4.2
      },
      "7": {
        "power": 121,
        "accuracy": 100,
        "top_spin": 34,
        "back_spin": 66,
        "curl": 60,
        "ball_guide": 4.2
      },
      "6": {
        "power": 111,
        "accuracy": 100,
        "top_spin": 28,
        "back_spin": 66,
        "curl": 44,
        "ball_guide": 4.2
      },
      "5": {
        "power": 107,
        "accuracy": 100,
        "top_spin": 28,
        "back_spin": 46,
        "curl": 44,
        "ball_guide": 3.8
      },
      "4": {
        "power": 107,
        "accuracy": 100,
        "top_spin": 11,
        "back_spin": 40,
        "curl": 29,
        "ball_guide": 3.8
      },
      "3": {
        "power": 104,
        "accuracy": 100,
        "top_spin": 11,
        "back_spin": 28,
        "curl": 7,
        "ball_guide": 3.8
      },
      "2": {
        "power": 104,
        "accuracy": 100,
        "top_spin": 0,
        "back_spin": 28,
        "curl": 0,
        "ball_guide": 3.3
      },
      "1": {
        "power": 97,
        "accuracy": 100,
        "top_spin": 0,
        "back_spin": 10,
        "curl": 0,
        "ball_guide": 3.1
      }
    },
    "Junglist": {
      "8": {
        "power": 124,
        "accuracy": 80,
        "top_spin": 100,
        "back_spin": 95,
        "curl": 100,
        "ball_guide": 3.8
      },
      "7": {
        "power": 123,
        "accuracy": 71,
        "top_spin": 79,
        "back_spin": 72,
        "curl": 100,
        "ball_guide": 3.7
      },
      "6": {
        "power": 123,
        "accuracy": 44,
        "top_spin": 79,
        "back_spin": 57,
        "curl": 100,
        "ball_guide": 3.4
      },
      "5": {
        "power": 111,
        "accuracy": 35,
        "top_spin": 79,
        "back_spin": 57,
        "curl": 100,
        "ball_guide": 3.0
      },
      "4": {
        "power": 111,
        "accuracy": 35,
        "top_spin": 60,
        "back_spin": 50,
        "curl": 90,
        "ball_guide": 3.0
      },
      "3": {
        "power": 107,
        "accuracy": 35,
        "top_spin": 60,
        "back_spin": 36,
        "curl": 90,
        "ball_guide": 2.4
      },
      "2": {
        "power": 107,
        "accuracy": 20,
        "top_spin": 60,
        "back_spin": 30,
        "curl": 67,
        "ball_guide": 2.4
      },
      "1": {
        "power": 97,
        "accuracy": 20,
        "top_spin": 60,
        "back_spin": 30,
        "curl": 60,
        "ball_guide": 2.0
      }
    },
    "Roughcutter": {
      "9": {
        "power": 112,
        "accuracy": 100,
        "top_spin": 65,
        "back_spin": 30,
        "curl": 70,
        "ball_guide": 3.6
      },
      "8": {
        "power": 103,
        "accuracy": 100,
        "top_spin": 47,
        "back_spin": 20,
        "curl": 59,
        "ball_guide": 3.6
      },
      "7": {
        "power": 92,
        "accuracy": 100,
        "top_spin": 34,
        "back_spin": 20,
        "curl": 59,
        "ball_guide": 3.4
      },
      "6": {
        "power": 92,
        "accuracy": 100,
        "top_spin": 34,
        "back_spin": 6,
        "curl": 51,
        "ball_guide": 2.8
      },
      "5": {
        "power": 88,
        "accuracy": 100,
        "top_spin": 16,
        "back_spin": 6,
        "curl": 51,
        "ball_guide": 2.4
      },
      "4": {
        "power": 88,
        "accuracy": 84,
        "top_spin": 16,
        "back_spin": 0,
        "curl": 36,
        "ball_guide": 2.4
      },
      "3": {
        "power": 78,
        "accuracy": 84,
        "top_spin": 11,
        "back_spin": 0,
        "curl": 36,
        "ball_guide": 2.0
      },
      "2": {
        "power": 78,
        "accuracy": 70,
        "top_spin": 11,
        "back_spin": 0,
        "curl": 15,
        "ball_guide": 1.9
      },
      "1": {
        "power": 75,
        "accuracy": 70,
        "top_spin": 0,
        "back_spin": 0,
        "curl": 15,
        "ball_guide": 1.3
      }
    },
    "Machete": {
      "10": {
        "power": 101,
        "accuracy": 94,
        "top_spin": 42,
        "back_spin": 100,
        "curl": 71,
        "ball_guide": 2.9
      },
      "9": {
        "power": 101,
        "accuracy": 94,
        "top_spin": 36,
        "back_spin": 100,
        "curl": 57,
        "ball_guide": 2.4
      },
      "8": {
        "power": 98,
        "accuracy": 80,
        "top_spin": 36,
        "back_spin": 84,
        "curl": 57,
        "ball_guide": 2.4
      },
      "7": {
        "power": 98,
        "accuracy": 80,
        "top_spin": 21,
        "back_spin": 84,
        "curl": 43,
        "ball_guide": 2.2
      },
      "6": {
        "power": 91,
        "accuracy": 60,
        "top_spin": 21,
        "back_spin": 78,
        "curl": 43,
        "ball_guide": 2.2
      },
      "5": {
        "power": 91,
        "accuracy": 60,
        "top_spin": 10,
        "back_spin": 72,
        "curl": 23,
        "ball_guide": 2.2
      },
      "4": {
        "power": 85,
        "accuracy": 53,
        "top_spin": 10,
        "back_spin": 72,
        "curl": 23,
        "ball_guide": 1.7
      },
      "3": {
        "power": 85,
        "accuracy": 40,
        "top_spin": 10,
        "back_spin": 56,
        "curl": 23,
        "ball_guide": 1.5
      },
      "2": {
        "power": 82,
        "accuracy": 20,
        "top_spin": 10,
        "back_spin": 56,
        "curl": 10,
        "ball_guide": 1.5
      },
      "1": {
        "power": 82,
        "accuracy": 20,
        "top_spin": 0,
        "back_spin": 50,
        "curl": 10,
        "ball_guide": 1.0
      }
    }
  },
  "Sand_Wedges": {
    "Spitfire": {
      "8": {
        "power": 120,
        "accuracy": 100,
        "top_spin": 100,
        "back_spin": 65,
        "curl": 100,
        "ball_guide": 4.5
      },
      "7": {
        "power": 120,
        "accuracy": 100,
        "top_spin": 100,
        "back_spin": 57,
        "curl": 100,
        "ball_guide": 4.4
      },
      "6": {
        "power": 120,
        "accuracy": 100,
        "top_spin": 94,
        "back_spin": 42,
        "curl": 100,
        "ball_guide": 3.7
      },
      "5": {
        "power": 120,
        "accuracy": 90,
        "top_spin": 94,
        "back_spin": 20,
        "curl": 91,
        "ball_guide": 3.7
      },
      "4": {
        "power": 120,
        "accuracy": 65,
        "top_spin": 88,
        "back_spin": 20,
        "curl": 91,
        "ball_guide": 3.3
      },
      "3": {
        "power": 120,
        "accuracy": 65,
        "top_spin": 88,
        "back_spin": 6,
        "curl": 66,
        "ball_guide": 3.1
      },
      "2": {
        "power": 120,
        "accuracy": 50,
        "top_spin": 70,
        "back_spin": 6,
        "curl": 66,
        "ball_guide": 2.9
      },
      "1": {
        "power": 120,
        "accuracy": 50,
        "top_spin": 70,
        "back_spin": 0,
        "curl": 50,
        "ball_guide": 2.3
      }
    },
    "Houdini": {
      "9": {
        "power": 112,
        "accuracy": 90,
        "top_spin": 70,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 4.7
      },
      "8": {
        "power": 98,
        "accuracy": 79,
        "top_spin": 63,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 4.6
      },
      "7": {
        "power": 98,
        "accuracy": 62,
        "top_spin": 45,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 4.4
      },
      "6": {
        "power": 91,
        "accuracy": 62,
        "top_spin": 39,
        "back_spin": 100,
        "curl": 100,
        "ball_guide": 3.8
      },
      "5": {
        "power": 91,
        "accuracy": 47,
        "top_spin": 33,
        "back_spin": 100,
        "curl": 78,
        "ball_guide": 3.8
      },
      "4": {
        "power": 91,
        "accuracy": 24,
        "top_spin": 27,
        "back_spin": 100,
        "curl": 78,
        "ball_guide": 3.4
      },
      "3": {
        "power": 80,
        "accuracy": 17,
        "top_spin": 27,
        "back_spin": 100,
        "curl": 62,
        "ball_guide": 3.4
      },
      "2": {
        "power": 80,
        "accuracy": 10,
        "top_spin": 16,
        "back_spin": 100,
        "curl": 62,
        "ball_guide": 2.8
      },
      "1": {
        "power": 80,
        "accuracy": 10,
        "top_spin": 0,
        "back_spin": 100,
        "curl": 47,
        "ball_guide": 2.7
      }
    },
    "Sahara": {
      "8": {
        "power": 120,
        "accuracy": 75,
        "top_spin": 100,
        "back_spin": 82,
        "curl": 100,
        "ball_guide": 4.5
      },
      "7": {
        "power": 120,
        "accuracy": 57,
        "top_spin": 100,
        "back_spin": 77,
        "curl": 100,
        "ball_guide": 4.2
      },
      "6": {
        "power": 115,
        "accuracy": 57,
        "top_spin": 100,
        "back_spin": 77,
        "curl": 92,
        "ball_guide": 3.5
      },
      "5": {
        "power": 115,
        "accuracy": 31,
        "top_spin": 100,
        "back_spin": 64,
        "curl": 92,
        "ball_guide": 3.3
      },
      "4": {
        "power": 107,
        "accuracy": 31,
        "top_spin": 81,
        "back_spin": 64,
        "curl": 92,
        "ball_guide": 3.1
      },
      "3": {
        "power": 107,
        "accuracy": 15,
        "top_spin": 81,
        "back_spin": 42,
        "curl": 92,
        "ball_guide": 2.9
      },
      "2": {
        "power": 96,
        "accuracy": 15,
        "top_spin": 81,
        "back_spin": 42,
        "curl": 83,
        "ball_guide": 2.5
      },
      "1": {
        "power": 96,
        "accuracy": 15,
        "top_spin": 70,
        "back_spin": 42,
        "curl": 60,
        "ball_guide": 2.3
      }
    },
    "Malibu": {
      "9": {
        "power": 109,
        "accuracy": 100,
        "top_spin": 30,
        "back_spin": 60,
        "curl": 80,
        "ball_guide": 4.5
      },
      "8": {
        "power": 109,
        "accuracy": 100,
        "top_spin": 28,
        "back_spin": 52,
        "curl": 76,
        "ball_guide": 4.5
      },
      "7": {
        "power": 109,
        "accuracy": 96,
        "top_spin": 28,
        "back_spin": 52,
        "curl": 50,
        "ball_guide": 4.0
      },
      "6": {
        "power": 101,
        "accuracy": 96,
        "top_spin": 28,
        "back_spin": 31,
        "curl": 41,
        "ball_guide": 4.0
      },
      "5": {
        "power": 101,
        "accuracy": 88,
        "top_spin": 28,
        "back_spin": 18,
        "curl": 41,
        "ball_guide": 3.5
      },
      "4": {
        "power": 94,
        "accuracy": 88,
        "top_spin": 11,
        "back_spin": 12,
        "curl": 41,
        "ball_guide": 3.5
      },
      "3": {
        "power": 94,
        "accuracy": 81,
        "top_spin": 11,
        "back_spin": 12,
        "curl": 18,
        "ball_guide": 3.1
      },
      "2": {
        "power": 84,
        "accuracy": 81,
        "top_spin": 11,
        "back_spin": 0,
        "curl": 10,
        "ball_guide": 3.1
      },
      "1": {
        "power": 84,
        "accuracy": 60,
        "top_spin": 0,
        "back_spin": 0,
        "curl": 10,
        "ball_guide": 2.9
      }
    },
    "Castaway": {
      "8": {
        "power": 116,
        "accuracy": 68,
        "top_spin": 75,
        "back_spin": 100,
        "curl": 93,
        "ball_guide": 4.0
      },
      "7": {
        "power": 108,
        "accuracy": 66,
        "top_spin": 52,
        "back_spin": 100,
        "curl": 88,
        "ball_guide": 3.6
      },
      "6": {
        "power": 103,
        "accuracy": 47,
        "top_spin": 52,
        "back_spin": 78,
        "curl": 88,
        "ball_guide": 3.6
      },
      "5": {
        "power": 103,
        "accuracy": 47,
        "top_spin": 39,
        "back_spin": 78,
        "curl": 78,
        "ball_guide": 3.0
      },
      "4": {
        "power": 95,
        "accuracy": 47,
        "top_spin": 39,
        "back_spin": 78,
        "curl": 51,
        "ball_guide": 2.8
      },
      "3": {
        "power": 95,
        "accuracy": 39,
        "top_spin": 21,
        "back_spin": 65,
        "curl": 51,
        "ball_guide": 2.8
      },
      "2": {
        "power": 84,
        "accuracy": 39,
        "top_spin": 21,
        "back_spin": 65,
        "curl": 35,
        "ball_guide": 2.6
      },
      "1": {
        "power": 84,
        "accuracy": 25,
        "top_spin": 15,
        "back_spin": 65,
        "curl": 35,
        "ball_guide": 2.0
      }
    },
    "Sand Lizard": {
      "10": {
        "power": 100,
        "accuracy": 97,
        "top_spin": 82,
        "back_spin": 64,
        "curl": 65,
        "ball_guide": 3.4
      },
      "9": {
        "power": 100,
        "accuracy": 97,
        "top_spin": 77,
        "back_spin": 64,
        "curl": 51,
        "ball_guide": 2.9
      },
      "8": {
        "power": 100,
        "accuracy": 97,
        "top_spin": 66,
        "back_spin": 47,
        "curl": 51,
        "ball_guide": 2.7
      },
      "7": {
        "power": 91,
        "accuracy": 97,
        "top_spin": 66,
        "back_spin": 41,
        "curl": 36,
        "ball_guide": 2.7
      },
      "6": {
        "power": 91,
        "accuracy": 97,
        "top_spin": 51,
        "back_spin": 29,
        "curl": 36,
        "ball_guide": 2.5
      },
      "5": {
        "power": 80,
        "accuracy": 97,
        "top_spin": 51,
        "back_spin": 24,
        "curl": 22,
        "ball_guide": 2.2
      },
      "4": {
        "power": 74,
        "accuracy": 90,
        "top_spin": 51,
        "back_spin": 24,
        "curl": 14,
        "ball_guide": 2.2
      },
      "3": {
        "power": 74,
        "accuracy": 90,
        "top_spin": 40,
        "back_spin": 18,
        "curl": 14,
        "ball_guide": 1.7
      },
      "2": {
        "power": 68,
        "accuracy": 70,
        "top_spin": 35,
        "back_spin": 18,
        "curl": 14,
        "ball_guide": 1.7
      },
      "1": {
        "power": 68,
        "accuracy": 70,
        "top_spin": 20,
        "back_spin": 18,
        "curl": 0,
        "ball_guide": 1.5
      }
    },
    "Desert Storm": {
      "10": {
        "power": 96,
        "accuracy": 54,
        "top_spin": 100,
        "back_spin": 51,
        "curl": 71,
        "ball_guide": 2.7
      },
      "9": {
        "power": 90,
        "accuracy": 54,
        "top_spin": 100,
        "back_spin": 51,
        "curl": 64,
        "ball_guide": 2.2
      },
      "8": {
        "power": 90,
        "accuracy": 40,
        "top_spin": 86,
        "back_spin": 51,
        "curl": 64,
        "ball_guide": 2.0
      },
      "7": {
        "power": 80,
        "accuracy": 40,
        "top_spin": 81,
        "back_spin": 51,
        "curl": 49,
        "ball_guide": 2.0
      },
      "6": {
        "power": 80,
        "accuracy": 33,
        "top_spin": 81,
        "back_spin": 34,
        "curl": 49,
        "ball_guide": 1.7
      },
      "5": {
        "power": 80,
        "accuracy": 33,
        "top_spin": 76,
        "back_spin": 22,
        "curl": 27,
        "ball_guide": 1.7
      },
      "4": {
        "power": 80,
        "accuracy": 20,
        "top_spin": 76,
        "back_spin": 17,
        "curl": 27,
        "ball_guide": 1.2
      },
      "3": {
        "power": 73,
        "accuracy": 20,
        "top_spin": 60,
        "back_spin": 17,
        "curl": 20,
        "ball_guide": 1.2
      },
      "2": {
        "power": 73,
        "accuracy": 0,
        "top_spin": 60,
        "back_spin": 6,
        "curl": 20,
        "ball_guide": 1.0
      },
      "1": {
        "power": 64,
        "accuracy": 0,
        "top_spin": 50,
        "back_spin": 0,
        "curl": 20,
        "ball_guide": 1.0
      }
    }
  }
};  

const epics = new Set(["Big_Topper","Thors_Hammer","Apocalypse","Horizon","Hammerhead","Cataclysm","Grim_Reaper","B52","Tsunami","Kingfisher","Falcon","Firefly","Boomerang","Endbringer","Junglist","Off_Roader","Amazon","Castaway","Sahara","Spitfire"]);

const rares = new Set(["Extra_Mile","Rock","Big_Dawg","Guardian","Goliath","Grizzly","Apache","Thorn","Hornet","Down_In_One","Rapier","Roughcutter","Razor","Nirvana","Malibu","Houdini"]);





/* ----------------------------
   UI elements & helpers
   ---------------------------- */
const windInputCV = document.getElementById('windInput');
const ballPowerCV = document.getElementById("ballPower");
const distanceSliderCV = document.getElementById('clubDistance');
const distanceInputCV = document.getElementById('clubDistanceVal');
const elevationCV = document.getElementById('elevation');
const ebsWindInputCV = document.getElementById("ebsWindInput");
const ebsBallPowerCV = document.getElementById("ebsBallPower");
const ebsElevationCV = document.getElementById("ebsElevation");
const minIntWindInputCV = document.getElementById('minIntWindInput');
const minIntBallPowerCV = document.getElementById("minIntBallPower");
const minIntElevationCV = document.getElementById('minIntElevation');



const ringsMain = document.getElementById('ringsMain');
const r_max = document.getElementById('r_max');
const r_mid = document.getElementById('r_mid');
const r_min = document.getElementById('r_min');
const r_25 = document.getElementById('r_25');
const r_75 = document.getElementById('r_75');
const minInt_r_max_Port = document.getElementById('minInt_r_max_Port');
const minInt_r_mid_Port = document.getElementById('minInt_r_mid_Port');
const minInt_r_min_Port = document.getElementById('minInt_r_min_Port');
const minInt_r_25_Port = document.getElementById('minInt_r_25_Port');
const minInt_r_75_Port = document.getElementById('minInt_r_75_Port');
const minInt_r_max_Land = document.getElementById('minInt_r_max_Land');
const minInt_r_mid_Land = document.getElementById('minInt_r_mid_Land');
const minInt_r_min_Land = document.getElementById('minInt_r_min_Land');
const minInt_r_25_Land = document.getElementById('minInt_r_25_Land');
const minInt_r_75_Land = document.getElementById('minInt_r_75_Land');
const tournButtons = [];
for (let i = 1; i <= 3; i++) {
    tournButtons.push(document.getElementById(`btn_tourn${i}`));
}


let clientWidth = document.documentElement.clientWidth;
let clientHeight = document.documentElement.clientHeight;


let endbringerMode = false;
let  minIntMode=false;
let clubsShowing = true;
let clubsShowingB4EBMode;



/* ----------------------------
   State
   ---------------------------- */
let state = {selected:{},activeCategory:null};
const shortcutBar=document.getElementById('shortcutBar');
const bagsPanel=document.getElementById('golfBagsPanel');
const toolsPanel=document.getElementById('toolsBtnsPanel');
const clubStatsPanel=document.getElementById('clubStatsPanel');
const saPanel=document.getElementById('saPanel');
const ringsPanel=document.getElementById('ringsPanel');
const activeClubLabel=document.getElementById('active_club');



/* ----------------------------
   Build UI: club grid + bags + datalist
   ---------------------------- */
const clubGrid = document.getElementById('clubGrid');
for (const [cat, clubs] of Object.entries(clubCats)) {
  const catContainer = document.createElement('div');
  catContainer.className = 'category-container';
  const title = document.createElement('h4');
  title.textContent = cat.replace(/_/g,' ');
  title.className = 'cat-H4s';
  catContainer.appendChild(title);
	
  const panel = document.createElement('div');
  panel.className = 'category';
  panel.dataset.cat = cat;
  
  const clubsCol = document.createElement('div');
  clubsCol.className = 'club-list';
  clubCats[cat].forEach(club => {
    const btn = document.createElement('div');
    btn.className = 'club-radio';
    btn.textContent = club.replace(/_/g,' ');
    btn.dataset.club = club;
    btn.dataset.cat = cat;
    btn.addEventListener('click', () => {
	  selectClub(cat,club);   
    if (!loadingGolfBag){
      updateSaveButtons();
      updateClubInfoTable();
    }
    });
    clubsCol.appendChild(btn);
  });
  panel.appendChild(clubsCol);

  // levels for the category (shared row under clubs)
  const LevelRow = document.createElement('div');
  LevelRow.className = 'levels';
  for (let i=1;i<=10;i++){
    const b = document.createElement('button');
    b.className = 'level-radio';
    b.textContent = i;
    b.dataset.level = i;
    b.dataset.cat = cat;
    b.addEventListener('click', () => {
      if (b.classList.contains('disabled')) return;
      selectLevel(cat,i);
      if (!loadingGolfBag){
        updateSaveButtons()
        updateClubInfoTable();
      }
    });
    LevelRow.appendChild(b);
  }
  panel.appendChild(LevelRow);
	//  if (['Drivers', 'Woods', 'Long_Irons', 'Short_Irons'].includes(cat))
	//     clubGridF4.appendChild(panel);
	//   else
	//     clubGridL3.appendChild(panel);
	catContainer.appendChild(panel);
	clubGrid.appendChild(catContainer);
}



//-----------------------------------------
//Clubs and Levels selection/implementation
//-----------------------------------------
function selectClub(cat,club){
  state.selected[cat]=state.selected[cat]||{};
  state.selected[cat].club=club;

  if (!loadingGolfBag)
      state.activeCategory = cat;
  
  // deselect other club tiles in this category only
  document.querySelectorAll(`.club-radio[data-cat="${cat}"]`).forEach(b=>b.classList.remove('selected'));
  document.querySelector(`.club-radio[data-cat="${cat}"][data-club="${club}"]`).classList.add('selected');
  

  if (activeBagNumber){
    const thisObj = lastActiveSavedBag[cat];
		const thisClub = thisObj.club;
		if (club !== thisClub){
		  document.getElementById(`btn_bag${activeBagNumber}`).classList.remove('selected');
		  activeBagNumber = null;
		}
  }


  refreshLevelButtons(cat);
  updateShortcut(cat);
  
  if (!loadingGolfBag){
    const sel=state.selected[cat];
    if(sel.level){
      triggerCalcIfReady(cat);
      setActiveShortCutButton(cat);
    }
  }
}

function selectLevel(cat,level){
  state.selected[cat]=state.selected[cat]||{};
  state.selected[cat].level=level;

  if (!loadingGolfBag)
    state.activeCategory = cat;
  
  document.querySelectorAll(`.level-radio[data-cat="${cat}"]`).forEach(b=>b.classList.remove('selected'));
  document.querySelector(`.level-radio[data-cat="${cat}"][data-level="${level}"]`).classList.add('selected');
  
  if (activeBagNumber){
    const thisObj = lastActiveSavedBag[cat];
		const thisLevel = thisObj.level;
		if (level !== thisLevel){
		  document.getElementById(`btn_bag${activeBagNumber}`).classList.remove('selected');
		  activeBagNumber = null;
		}
  }

  updateShortcut(cat);
  
  if (!loadingGolfBag){
    const sel=state.selected[cat];
    if(sel.club){
      triggerCalcIfReady(cat);
      setActiveShortCutButton(cat);
    }
  }
}
function updateShortcut(cat){
  const btn=document.querySelector(`.shortcut-btn[data-cat="${cat}"]`);
  const minIntbtn=document.querySelector(`.min-sc-btn[data-cat="${cat}"]`);
  const sel=state.selected[cat];
  if(sel && sel.club && sel.level){
    btn.classList.add('enabled');
    minIntbtn.classList.add('enabled');
    btn.textContent=`${sel.club.replace(/_/g,' ')} (Level ${sel.level})`;
    minIntbtn.textContent=`${clubShortNames[sel.club]}`;
  }else{
    btn.classList.remove('active');
    btn.textContent=cat.replace(/_/g,' ');
    btn.classList.remove('enabled');
    minIntbtn.classList.remove('active');
    minIntbtn.textContent=minIntLabels[cat];
    minIntbtn.classList.remove('enabled');
  }
}
function refreshLevelButtons(cat){
  const sel = state.selected[cat] && state.selected[cat].club ? state.selected[cat].club : null;
  document.querySelectorAll(`.level-radio[data-cat="${cat}"]`).forEach(b=>{ b.classList.remove('disabled'); });
  if (!sel) return;
  if (epics.has(sel)){
    document.querySelectorAll(`.level-radio[data-cat="${cat}"]`).forEach(b=>{ if (+b.dataset.level >= 9) b.classList.add('disabled'); });
    if (state.selected[cat].level && state.selected[cat].level > 8){
      delete state.selected[cat].level;
      document.querySelectorAll(`.level-radio[data-cat="${cat}"]`).forEach(x=>x.classList.remove('selected'));
	  updateClubInfoTable();
	  updateShortcut(cat);
    }
  } else if (rares.has(sel)){
    document.querySelectorAll(`.level-radio[data-cat="${cat}"]`).forEach(b=>{ if (+b.dataset.level >= 10) b.classList.add('disabled'); });
    if (state.selected[cat].level && state.selected[cat].level > 9){
      delete state.selected[cat].level;
      document.querySelectorAll(`.level-radio[data-cat="${cat}"]`).forEach(x=>x.classList.remove('selected'));
	  updateClubInfoTable();
	  updateShortcut(cat);
    }
  }
}
function setActiveShortCutButton(cat){
  document.querySelectorAll('.shortcut-btn').forEach(x=>x.classList.remove('active'));
  document.querySelectorAll('.min-sc-btn').forEach(x=>x.classList.remove('active'));
  const btn=document.querySelector(`.shortcut-btn[data-cat="${cat}"]`);
  const minIntbtn=document.querySelector(`.min-sc-btn[data-cat="${cat}"]`);
  if(btn)btn.classList.add('active');
  if(minIntbtn)minIntbtn.classList.add('active');
  state.activeCategory=cat;
}


//------------------------------------------------------
// Golf Bags Panel (Firestore version — 1 doc per bag)
//------------------------------------------------------

const bagCount = 5;
const saveButtons = [];
const loadButtons = [];
const minIntloadButtons = [];
const lastActiveSavedBag = {};
let activeBagNumber = null;
let loadingGolfBag = false;

// Create save/load arrays
for (let i = 1; i <= bagCount; i++) {
    loadButtons.push(document.getElementById(`btn_bag${i}`));
    minIntloadButtons.push(document.getElementById(`minIntBtn_bag${i}`));
    saveButtons.push(document.getElementById(`btn_bag${i}_save`));
}

// Golf Bag Info Modal
const gbinfoBtn = document.getElementById("gb-info-btn");
const gbinfoModal = document.getElementById("gb-info-modal");
const gbinfoClose = document.getElementById("gb-info-close");

gbinfoBtn.addEventListener("click", () => {
    gbinfoModal.style.display = "flex";
});

gbinfoClose.addEventListener("click", () => {
    gbinfoModal.style.display = "none";
});

gbinfoModal.addEventListener("click", (e) => {
    // Click outside the box to close
    if (e.target === gbinfoModal) {
        gbinfoModal.style.display = "none";
    }
});

// Toast panel
const bagSavedInfoPanel = document.getElementById("bag-toast");
bagSavedInfoPanel.addEventListener("click", () => {
    bagSavedInfoPanel.classList.remove("show");
});

async function checkWhichBagsExist() {
    const user = auth.currentUser;
    if (!user) {
      for (let i = 1; i <= bagCount; i++) loadButtons[i - 1].disabled = true;
      for (let i = 1; i <= 3; i++) tournButtons[i - 1].disabled = true;
      return;
    }
    const uid = user.uid; 
    for (let i = 1; i <= bagCount; i++) {
        const ref = doc(db, "users", uid, "bags", `bag${i}`);
        const snap = await getDoc(ref);

        if (snap.exists()) {
            loadButtons[i - 1].disabled = false;
            minIntloadButtons[i - 1].disabled = false;
        } else {
            loadButtons[i - 1].disabled = true;
            minIntloadButtons[i - 1].disabled = true;
        }
    }
}
function updateSaveButtons() {
    const user = auth.currentUser;
    if (!user) {
        saveButtons.forEach(btn => btn.disabled = true);
        return;
    }

    const cats = Object.keys(state.selected);
    const allFilled = cats.length === 7 && cats.every(cat => {
        const s = state.selected[cat];
        return s && s.club && s.level;
    });

    saveButtons.forEach(btn => btn.disabled = !allFilled);
}

//document.addEventListener("click", updateSaveButtons);
document.addEventListener("change", updateSaveButtons);

async function saveBagToFirestore(bagIndex) {
    const user = auth.currentUser;
    if (!user) return;

    const uid = user.uid;
    const ref = doc(db, "users", uid, "bags", `bag${bagIndex}`);

    const bagDoc = {};
    for (const [cat, info] of Object.entries(state.selected)) {
        if (info.club && info.level) {
            bagDoc[cat] = { club: info.club, level: info.level };
            lastActiveSavedBag[cat] = { club: info.club, level: info.level };
        }
    }

    await setDoc(ref, bagDoc, { merge: true });

    // Toast summary
    const summary = Object.entries(bagDoc)
        .map(([cat, { club, level }]) =>
            `${cat.replace(/_?s$/i, "")}: ${club} (Lvl ${level})`)
        .join("<br>");

    showBagToast(`Bag ${bagIndex} saved:<br>${summary}<br><br>(Click anywhere to close)`, 8000);

    // Mark this as the active bag
    activeBagNumber = bagIndex;
    document.querySelectorAll(".smaller-btn").forEach(b => b.classList.remove("selected"));
    document.getElementById("btn_bag" + bagIndex).classList.add("selected");

    checkWhichBagsExist();

    //save new bag as last bag used
    saveLastBagIndex(uid, bagIndex)

    const driversScBtn = document.getElementById(`Drivers-shortcut-btn`);
    if (driversScBtn) driversScBtn.click();

    if (gbHideClubs) {
      clubGrid.style.display = 'none';
  	  toggleClubsLink.textContent = 'Show Clubs ▼';
 	    clubsShowing = false;
    }
}

function showBagToast(message, duration = 5000) {
  const toast = document.getElementById('bag-toast');
  if (!toast) return;

  toast.innerHTML = message.replace(/\n/g, '<br>');
  toast.classList.add('show');

  setTimeout(() => {
    toast.classList.remove('show');
  }, duration);
}

async function loadBagFromFirestore(bagIndex) {
    const user = auth.currentUser;
    if (!user) return;

    loadingGolfBag = true;

    const uid = user.uid;
    const ref = doc(db, "users", uid, "bags", `bag${bagIndex}`);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
        window.scroll(0,0)
        showToast(`No saved clubs found for Bag ${bagIndex}.`, 4000);
        loadingGolfBag = false;
        return;
    }

    const bagData = snap.data();
      
    for (const [cat, { club, level }] of Object.entries(bagData)) {
        state.selected[cat] = { club, level };
        lastActiveSavedBag[cat] = { club, level };

        const clubBtn = document.querySelector(`[data-cat="${cat}"][data-club="${club}"]`);
        const levelBtn = document.querySelector(`[data-cat="${cat}"][data-level="${level}"]`);

        if (clubBtn) clubBtn.click();
        if (levelBtn) levelBtn.click();
    }

    // Set active UI
    activeBagNumber = bagIndex;
    document.querySelectorAll(".smaller-btn").forEach(b => b.classList.remove("selected"));
    document.getElementById("btn_bag" + bagIndex).classList.add("selected");
    document.querySelectorAll(".minInt-Btn_bag").forEach(b => b.classList.remove("selected"));
    document.getElementById("minIntBtn_bag" + bagIndex).classList.add("selected");

    saveLastBagIndex(uid, bagIndex)
    saveButtons.forEach(btn => btn.disabled = false);
    
    loadingGolfBag = false;

    const driversScBtn = document.getElementById(`Drivers-shortcut-btn`);
    if (driversScBtn) driversScBtn.click();
    const minIntdriversScBtn = document.getElementById(`Drivers-minInt-shortcut-btn`);
    if (minIntdriversScBtn) minIntdriversScBtn.click();
    //triggerCalcIfReady(state.activeCategory || Object.keys(bagData)[0]);
    //updateClubInfoTable();

    if (gbHideClubs) {
      clubGrid.style.display = 'none';
  	  toggleClubsLink.textContent = 'Show Clubs ▼';
 	    clubsShowing = false;
    }
}

//Event Listeners for Load and Save bag buttons
for (let i = 1; i <= bagCount; i++) {
    const loadBtn = loadButtons[i - 1];
    const minIntloadBtn = minIntloadButtons[i - 1];
    const saveBtn = saveButtons[i - 1];

    loadBtn.addEventListener("click", () => loadBagFromFirestore(i));
    minIntloadBtn.addEventListener("click", () => loadBagFromFirestore(i));
    saveBtn.addEventListener("click", () => saveBagToFirestore(i));

}

//Auto Hide Clubs Checkbox
const gbAutoHideClubs = document.getElementById("gbAutoHideClubs");
const gbAutoHideClubsLabel = document.getElementById("gbAutoHideClubsLabel");
let gbHideClubs = false

gbAutoHideClubs.addEventListener("change", async (event) => {
    const user = auth.currentUser;
    if (!user) return;
  
    // Check if the checkbox is now checked
    if (event.target.checked) {
        gbHideClubs = true;
        if (activeBagNumber){
          clubGrid.style.display = 'none';
	        toggleClubsLink.textContent = 'Show Clubs ▼';
 	        clubsShowing = false;
        }
        try {
         await setDoc(doc(db, "users", user.uid, "settings", "golfBagsHideClubs"), {
            enabled:true
         }, { merge: true });
        } catch (err) {
            console.error("Failed to save golfBagsHideClubs:", err);
        }
    } else {
        gbHideClubs = false;
        if (activeBagNumber){
          clubGrid.style.display = 'flex';
          toggleClubsLink.textContent = 'Hide Clubs ▲';
  	      clubsShowing = true;
        }
        try {
         await setDoc(doc(db, "users", user.uid, "settings", "golfBagsHideClubs"), {
            enabled:false
         }, { merge: true });
        } catch (err) {
            console.error("Failed to save golfBagsHideClubs:", err);
        }
    }
}
)




//-----------------------------------------
//Club Info Panel
//-----------------------------------------
function updateClubInfoTable(){
// if (endbringerMode) 
	// alert("db3 starting infotable"); 

  const info_grid = document.getElementById('club_info_table');
  if (!info_grid) return;
  
  if (state.activeCategory) {
    const s = state.selected[state.activeCategory];
    if (s && s.club && s.level) {
		const clubName = s.club.replace(/_/g,' ');
		activeClubLabel.textContent = `${clubName} (Level ${s.level})`;
		// Try to find the data
		const stats = clubStats?.[state.activeCategory]?.[clubName]?.[s.level];
		if (!stats) {
		  document.getElementById('active_club_info_hdr').textContent = 'Club Info';
		  document.getElementById('info-power').textContent = '______';
		  document.getElementById('info-accuracy').textContent = '___';
		  document.getElementById('info-topspin').textContent = '___';
		  document.getElementById('info-backspin').textContent = '__';
		  document.getElementById('info-curl').textContent = '________';
		  document.getElementById('info-ballguide').textContent = '__';
		  return;
		}
		
		   
		 // Update each stat row and Club Info Hdr
		  document.getElementById('active_club_info_hdr').textContent = `${clubName} (Lv. ${s.level})`;;
		  
		  // alert(stats.power.toString().length) 
		  
		  let sp = 5
		  const pLength = stats.power.toString().length
		  if (pLength === 1)
		    sp = "__" + stats.power
		  if (pLength === 2)
		    sp = '_' + stats.power
		  if (pLength === 3)
		    sp = stats.power
		  document.getElementById('info-power').textContent = '______' + sp ?? '______';
		  
		  let sa = 5
		  const aLength = stats.accuracy.toString().length
		  if (aLength === 1)
		     sa = '__' + stats.accuracy
		  if (aLength === 2)
		     sa = '_' + stats.accuracy
		  if (aLength === 3)
		     sa = stats.accuracy
		  document.getElementById('info-accuracy').textContent = '___' + sa ?? '___';
		  
		  let st = 5
		  const tLength = stats.top_spin.toString().length
		  if (tLength === 1)
		     st = '__' + stats.top_spin
		  if (tLength === 2)
		     st = '_' + stats.top_spin
		  if (tLength === 3)
		     st = stats.top_spin
		  document.getElementById('info-topspin').textContent = '___' + st ?? '___';
		  
		  let sb = 5
		  const bLength = stats.back_spin.toString().length
		  if (bLength === 1)
		     sb = '__' + stats.back_spin
		  if (bLength === 2)
		     sb = '_' + stats.back_spin
		  if (bLength === 3)
		     sb = stats.back_spin
		  document.getElementById('info-backspin').textContent = '__' + sb ?? '__';
			
		  let sc = 5
		  const cLength = stats.curl.toString().length
		  if (cLength === 1)
			 sc = '__' + stats.curl
    	  if (cLength === 2)
			 sc = '_' + stats.curl
    	  if (cLength === 3)
			 sc = stats.curl
		  document.getElementById('info-curl').textContent = '________' + sc ?? '________';
		  
		  let sg = 5
		  const gLength = stats.ball_guide.toString().length
		  if (gLength === 1)
			 sg = '__' + stats.ball_guide
    	  if (gLength === 2)
			 sg = '_' + stats.ball_guide
    	  if (gLength === 3)
			 sg = stats.ball_guide
		  document.getElementById('info-ballguide').textContent = '__' + sg ?? '__';
      
      const user = auth.currentUser;
      if (user){
        if (!loadingGolfBag)
          saveLastClub(user.uid, state.activeCategory, clubName, s.level);
      }
	  return;
    }
  }
  
  document.getElementById('active_club_info_hdr').textContent = 'Club Info';
  document.getElementById('info-power').textContent = '______';
  document.getElementById('info-accuracy').textContent = '___';
  document.getElementById('info-topspin').textContent = '___';
  document.getElementById('info-backspin').textContent = '__';
  document.getElementById('info-curl').textContent = '________';
  document.getElementById('info-ballguide').textContent = '__';
  return;
}


//-----------------------------------------
//Ring Calculation/Displaying functions
//-----------------------------------------
/* run calc if both club and level are present */
function triggerCalcIfReady(category){
  const sel = state.selected[category];
  if (!sel || !sel.club || !sel.level) return;

  const catData = windData[category];
  const club = sel.club
  const level = sel.level

  
  if (endbringerMode){
    const ebsClubText = document.getElementById("ebsCurrWedgeClubText");
    ebsClubText.textContent = `${club} (Level ${level})`;
    const wind = parseFloat(ebsWindInputCV.value);
    const elevation = parseFloat(ebsElevationCV.value);
    const ballPower = parseInt(ebsBallPowerCV.value);
    const wind_per_ring = catData[sel.club][sel.level];

    for (let pct = 140; pct >= 5; pct -= 5) {
      const result = calculateRings_JS({ 
		    wind: wind,
		    elevation: elevation, 
		    ballPower: ballPower, 
		    clubDistance: pct, 
		    category: category, 
		    wind_per_ring: wind_per_ring 
		  });
		  const ebsRings = document.getElementById("ebs" + pct);
		  // ebsRings.textContent = tcrAsNumber; 
		  ebsRings.textContent = `${result.true_club_rings}`;
	  }
		return;
	};
  

  if (minIntMode){
    const wind = parseFloat(minIntWindInputCV.value);
    const elevation = parseFloat(minIntElevationCV.value);
    const ballPower = parseInt(minIntBallPowerCV.value);
	  const clubDistance = 100;
    if (catData && catData[sel.club] && catData[sel.club][sel.level]) {
      const wind_per_ring = catData[sel.club][sel.level];
       const res = calculateRings_JS({ wind, elevation, ballPower, clubDistance, category, wind_per_ring });
       setRingsDisplay(res.true_club_rings, res.max_rings, res.mid_rings, res.min_rings, res.rings25p, res.rings75p,sel.club,sel.level);
	     return;
    }
    else
        setRingsDisplay('--','--','--','--','--','--','--','--');
    return
  }
    
  const wind = parseFloat(windInputCV.value) || 0;
  const elevation = parseFloat(elevationCV.value) || 0;
  const ballPower = parseInt(ballPowerCV.value)
  const clubDistance = parseFloat(distanceSliderCV.value) || 100;
  if (catData && catData[sel.club] && catData[sel.club][sel.level]) {
    const wind_per_ring = catData[sel.club][sel.level];
    
    const res = calculateRings_JS({ wind, elevation, ballPower, clubDistance, category, wind_per_ring });
    setRingsDisplay(res.true_club_rings, res.max_rings, res.mid_rings, res.min_rings, res.rings25p, res.rings75p,sel.club,sel.level);
    setTextOtherRingCalcs(category, 'Max: ' + res.max_rings + '<br>Mid: ' + res.mid_rings + '<br>Min: ' + res.min_rings);
  }
  else
  {
    setRingsDisplay('--','--','--','--','--','--','--','--');
    setTextOtherRingCalcs(category, 'Max: 0<br>Mid: 0<br>Min: 0');
  }

  // boogerbutt
  Object.keys(clubCats).forEach(catOther=>{
    if (catOther !== category) {
      const btn = document.getElementById(catOther + '-shortcut-btn');
      const btnText = btn.textContent;
      if (!btnText.includes('(') ){
        setTextOtherRingCalcs(catOther, 'Max: 0<br>Mid: 0<br>Min: 0');
      }
      else {
        const parts = btnText.split('(');
        const clubOther = parts[0].trim(); // "Big Dawg"
        const levelOther = parts[1].replace('Level', '').replace(')', '').trim(); // "10"
        const resOther = calculateOtherRings(wind, elevation, ballPower, clubDistance, catOther, clubOther, levelOther);
        setTextOtherRingCalcs(catOther, 'Max: ' + resOther.max_rings + '<br>Mid: ' + resOther.mid_rings + '<br>Min: ' + resOther.min_rings);
      };
    };
  });

  return;
};


function clamp(v,min,max){ return Math.max(min,Math.min(max,v)); }

/* Calculation logic translated from AHK */
function calculateRings_JS({ wind, elevation, ballPower, clubDistance, category, wind_per_ring }) {
  let adj;
  if (ballPower === 0){
    ballPower = 0.1;
  }
  if (ballPower < 6) adj = 1 - (0.0119 * (6 - ballPower));
  else if (ballPower === 6) adj = 1;
       else adj = 1 + (0.0119 * (ballPower - 6));

  const arr = wind_per_ring.split('|').map(parseFloat); // arr[0]=max, arr[1]=mid, arr[2]=min
  const multiplier = (1 + elevation/100) * adj;

  const max_rings = round(((wind/arr[0]) * multiplier),1);
  const mid_rings = round(((wind/arr[1]) * multiplier),1);
  
  let min_rings;
  if ((category === "Wedges") || (category === "Rough_Irons") || (category === "Sand_Wedges")) 
	min_rings = 0.0;
  else	
    min_rings = round(((wind/arr[2]) * multiplier),1);
	
  // used to have 25p = (min+mid)/2 
  const rings25p = round(min_rings + ((max_rings - min_rings) * 0.25),1);
  const rings75p = round(min_rings + ((max_rings - min_rings) * 0.75),1);
    
  // const max_min_diff = max_rings - min_rings; 
  // const true_club_rings = round(min_rings + (max_min_diff * (clubDistance/100)), 1); 
  const true_club_rings = round(min_rings + ((max_rings - min_rings) * (clubDistance/100)), 1);
  // const true_club_rings = min_rings + ((max_rings - min_rings) * (clubDistance/100)); 
  return { true_club_rings, max_rings, mid_rings, min_rings, rings25p, rings75p };
}

function calculateOtherRings(wind, elevation, ballPower, clubDistance, category, club, level) {
  const catData = windData[category];
  let max_rings;
  let mid_rings;
  let min_rings;

   if (catData && catData[club] && catData[club][level]) {
    const this_wind_per_ring = catData[club][level];
    const arr = this_wind_per_ring.split('|').map(parseFloat); // arr[0]=max, arr[1]=mid, arr[2]=min
    const maxEl = arr[0];
    const midEl = arr[1];
    const minEl = arr[2];

    let adj;
    if (ballPower === 0){
      ballPower = 0.1;
    }
    if (ballPower < 6) adj = 1 - (0.0119 * (6 - ballPower));
    else if (ballPower === 6) adj = 1;
        else adj = 1 + (0.0119 * (ballPower - 6));

    const multiplier = (1 + elevation/100) * adj;

    max_rings = round(((wind/maxEl) * multiplier),1);
    mid_rings = round(((wind/midEl) * multiplier),1);
    
    if ((category === "Wedges") || (category === "Rough_Irons") || (category === "Sand_Wedges")) 
      min_rings = 0.0;
    else	
      min_rings = round(((wind/minEl) * multiplier),1);
  }
  else {
    max_rings = 0;
    mid_rings = 0;
    min_rings = 0;
  };
    
  return { max_rings, mid_rings, min_rings };
}


function round(n,d){ const f = Math.pow(10,d); return Math.round(n*f)/f; }

function setRingsDisplay(main,max,mid,min,p25,p75,club,level){
  
  let varry;
  if (isNaN(main))
     ringsMain.textContent = main;
  else{
    varry = parseFloat(main);
    const fixed_main = varry.toFixed(1);
    ringsMain.textContent = fixed_main;
  }
  
  if (isNaN(max)){
    r_max.textContent = max;
    minInt_r_max_Port.textContent = max;
    minInt_r_max_Land.textContent = max;
  }
  else{
    varry = parseFloat(max);
    const fixed_max = varry.toFixed(1);
    r_max.textContent = fixed_max;
    minInt_r_max_Port.textContent = fixed_max;
    minInt_r_max_Land.textContent = fixed_max;
  };
  
  if (isNaN(mid)) {
     r_mid.textContent = mid;
    minInt_r_mid_Port.textContent = mid;
    minInt_r_mid_Land.textContent = mid;
  }
  else{
    varry = parseFloat(mid);
    const fixed_mid = varry.toFixed(1);
    r_mid.textContent = fixed_mid;
    minInt_r_mid_Port.textContent = fixed_mid;
    minInt_r_mid_Land.textContent = fixed_mid;
  };

  if (isNaN(min)) {
     r_min.textContent = min;
     minInt_r_min_Port.textContent = min;
     minInt_r_min_Land.textContent = min;
  }
  else{
    varry = parseFloat(min);
    const fixed_min = varry.toFixed(1);
    r_min.textContent = fixed_min;
    minInt_r_min_Port.textContent = fixed_min;
    minInt_r_min_Land.textContent = fixed_min;
  };

  if (isNaN(p25)) {
     r_25.textContent = p25;
     minInt_r_25_Port.textContent = p25;
     minInt_r_25_Land.textContent = p25;
  }
  else{
    varry = parseFloat(p25);
    const fixed_p25 = varry.toFixed(1);
    r_25.textContent = fixed_p25;
    minInt_r_25_Land.textContent = fixed_p25;
    minInt_r_25_Port.textContent = fixed_p25;
  };

  if (isNaN(p75)) {
     r_75.textContent = p75;
     minInt_r_75_Port.textContent = p75;
     minInt_r_75_Land.textContent = p75;
  }
  else{
    varry = parseFloat(p75);
    const fixed_p75 = varry.toFixed(1);
    r_75.textContent = fixed_p75;
    minInt_r_75_Port.textContent = fixed_p75;
    minInt_r_75_Land.textContent = fixed_p75;
  };
  
  if (activeClubLabel) {
    activeClubLabel.textContent=club?`${club.replace(/_/g,' ')} (Level ${level})`:"No selection";
  } else {
        console.error("Error: Element with ID 'active_club' not found in the DOM.");
  }
}

function setTextOtherRingCalcs(cat, string) {
  const text=document.getElementById(cat + '-shortcut-txt');
  text.innerHTML = string;
  return;
};




// ----------------------------
// 			WIRE EVENTS
// ----------------------------

ballPowerCV.addEventListener("change", async () => {
    const user = auth.currentUser;
    if (!user) return;

    if (ballPowerCorrection === 1){
      ballPowerCorrection = 0;
      return
    }

    const bp = parseInt(ballPowerCV.value);

    try {
        await setDoc(doc(db, "users", user.uid, "settings", "shot"), {
            ballPower: bp
        }, { merge: true });
    } catch (err) {
        console.error("Failed to save ball power:", err);
    }
});

ebsBallPowerCV.addEventListener("change", async () => {
    ballPowerCV.value = ebsBallPowerCV.value

    const user = auth.currentUser;
    if (!user) return;

    const bp = parseInt(ebsBallPowerCV.value);
    try {
        await setDoc(doc(db, "users", user.uid, "settings", "shot"), {
            ballPower: bp
        }, { merge: true });
    } catch (err) {
        console.error("Failed to save ball power:", err);
    }
});

minIntBallPowerCV.addEventListener("change", async () => {
    ballPowerCV.value = minIntBallPowerCV.value

    const user = auth.currentUser;
    if (!user) return;

    if (minIntballPowerCorrection === 1){
      minIntballPowerCorrection = 0;
      return
    }
    

    const bp = parseInt(minIntBallPowerCV.value);
    try {
        await setDoc(doc(db, "users", user.uid, "settings", "shot"), {
            ballPower: bp
        }, { merge: true });
    } catch (err) {
        console.error("Failed to save ball power:", err);
    }

    setBallPower(bp);
});


distanceSliderCV.addEventListener('input', (e)=> {
  distanceInputCV.value = e.target.value;
  if (distanceSliderCV.value !== 0)
	 triggerCalcIfReady(state.activeCategory);
  else{
	const minRings = r_min.textContent;
     ringsMain.textContent = minRings;
  }
  // recalc all ready categories
  
});

distanceInputCV.addEventListener('input', (e)=> {
  if (e.target.value <= 0){
	  distanceInputCV.value = 0;
	  distanceSliderCV.value = 0;
	  const minRings = r_min.textContent;
      ringsMain.textContent = minRings;
	  return;
  };
  if (e.target.value > 100){
	  distanceInputCV.value = 100;
	  distanceSliderCV.value = 100;
	  triggerCalcIfReady(state.activeCategory);
	  return;
  };
  
  distanceSliderCV.value = e.target.value;
  triggerCalcIfReady(state.activeCategory);
});

distanceInputCV.addEventListener('focus', (e)=> {
     // Select all the text in the input
     distanceInputCV.select();
});

// wind input rule: while user is still typing (input), convert integers to tenths (7 -> 0.7)
// goal is for user to never have to type a decimal
windInputCV.addEventListener('input', () => {
  const cat = state.activeCategory;
  const v = windInputCV.value;
  if (v === '') return;
  const vLength = v.length;
  
  if (vLength === 1) {
	triggerCalcIfReady(cat);
	return;
  };
  
  if (!v.includes('.')) {
    const n = parseFloat(v);
    if (isNaN(n)) return 
    windInputCV.value = (n/10).toFixed(1);    
  } else {
    // has decimal: use string length logic to determine where decimal should be 
    const n = v;
	const nAsString = n.toString()
    if (isNaN(n)) return
    const nLength = nAsString.length;
	if (nLength === 3)
	    if (n < 10)
          windInputCV.value = (n*10).toFixed(1);
		else
		    windInputCV.value = n.toFixed(1);
        
	if (nLength === 4)
	    if (n < 10)
          windInputCV.value = (n*10).toFixed(1);
		else
		    windInputCV.value = n.toFixed(1);
        
	if (nLength === 5){
		const m = (n % 10) * 10
		windInputCV.value = m.toFixed(1);
	  }
  }
  // recalc
  if (cat && state.selected[cat] && state.selected[cat].club && state.selected[cat].level) {
    triggerCalcIfReady(cat);
  }  
  minIntWindInputCV.value = windInputCV.value
});


/* ebs version of wind input rule*/
ebsWindInputCV.addEventListener('input', () => {
  const cat = state.activeCategory;
  const v = ebsWindInputCV.value;
  if (v === '') return;
  
  const vLength = v.length;
  
  if (vLength === 1) {
	triggerCalcIfReady(cat);
	return;
  };
  
  if (!v.includes('.')) {
    const n = parseFloat(v);
    if (isNaN(n)) return 
    ebsWindInputCV.value = (n/10).toFixed(1);    
  } else {
    // has decimal: use string length logic to determine where decimal should be 
    const n = v;
	const nAsString = n.toString()
    if (isNaN(n)) return
    const nLength = nAsString.length;
	if (nLength === 3)
	    if (n < 10)
          ebsWindInputCV.value = (n*10).toFixed(1);
		else
		    ebsWindInputCV.value = n.toFixed(1);
        
	if (nLength === 4)
	    if (n < 10)
          ebsWindInputCV.value = (n*10).toFixed(1);
		else
		    ebsWindInputCV.value = n.toFixed(1);
        
	if (nLength === 5){
		const m = (n % 10) * 10
		ebsWindInputCV.value = m.toFixed(1);
	  }
  }
  // recalc
  if (cat && state.selected[cat] && state.selected[cat].club && state.selected[cat].level) {
    triggerCalcIfReady(cat);
  }  
});


/* minInt version of wind input rule*/
minIntWindInputCV.addEventListener('input', () => {
  const cat = state.activeCategory;
  const v = minIntWindInputCV.value;
  if (v === '') return;
  
  const vLength = v.length;
  
  if (vLength === 1) {
	triggerCalcIfReady(cat);
	return;
  };
  
  if (!v.includes('.')) {
    const n = parseFloat(v);
    if (isNaN(n)) return 
    minIntWindInputCV.value = (n/10).toFixed(1);    
  } else {
    // has decimal: use string length logic to determine where decimal should be 
    const n = v;
	const nAsString = n.toString()
    if (isNaN(n)) return
    const nLength = nAsString.length;
	if (nLength === 3)
	    if (n < 10)
          minIntWindInputCV.value = (n*10).toFixed(1);
		else
		    minIntWindInputCV.value = n.toFixed(1);
        
	if (nLength === 4)
	    if (n < 10)
          minIntWindInputCV.value = (n*10).toFixed(1);
		else
		    minIntWindInputCV.value = n.toFixed(1);
        
	if (nLength === 5){
		const m = (n % 10) * 10
		minIntWindInputCV.value = m.toFixed(1);
	  }
  }
  // recalc
  if (cat && state.selected[cat] && state.selected[cat].club && state.selected[cat].level) {
    triggerCalcIfReady(cat);
  };
  windInputCV.value = minIntWindInputCV.value;
});



windInputCV.addEventListener('focus', () => {
     // Select all the text in the input
     windInputCV.select();
});

ebsWindInputCV.addEventListener('focus', () => {
     // Select all the text in the input
     ebsWindInputCV.select();
});

minIntWindInputCV.addEventListener('focus', () => {
     // Select all the text in the input
     minIntWindInputCV.select();
});



/*  run calc when ball power or elevation changes */
[ballPowerCV, elevationCV].forEach(el => el.addEventListener('input', ()=> {
  const cat = state.activeCategory
  if (cat)
    triggerCalcIfReady(cat); 
  minIntBallPowerCV.value = ballPowerCV.value;
  minIntElevationCV.value = elevationCV.value;
}));

[ebsBallPowerCV, ebsElevationCV].forEach(el => el.addEventListener('input', ()=> {
  const cat = state.activeCategory
  if (cat === "Wedges")
    triggerCalcIfReady(cat); 
}));

[minIntBallPowerCV, minIntElevationCV].forEach(el => el.addEventListener('input', ()=> {
  const cat = state.activeCategory
  if (cat)
    triggerCalcIfReady(cat); 
  
  ballPowerCV.value = minIntBallPowerCV.value;
  elevationCV.value = minIntElevationCV.value;

}));



/* toggle hide/show clubs (toggle button remains visible) */
const toggleClubsLink = document.getElementById('toggleClubs');
// const clubsWrap = document.querySelector('.clubs-wrap'); 
toggleClubsLink.addEventListener('click', ()=>{
  if (toggleClubsLink.textContent === 'Hide Clubs ▲') {
    clubGrid.style.display = 'none';
	  toggleClubsLink.textContent = 'Show Clubs ▼';
 	  clubsShowing = false;
  } else {
    clubGrid.style.display = 'flex';
    toggleClubsLink.textContent = 'Hide Clubs ▲';
  	clubsShowing = true;
  }
});


//-----------------------------------------------------------------------------------------
	// Event Listeners to show all elevation options when user interacts with the input field 
//-----------------------------------------------------------------------------------------
const elevBtnMinus5 = document.getElementById("btn_elev-5")
elevBtnMinus5.addEventListener('click', ()=>{
  const cat = state.activeCategory;
  elevationCV.value = elevationCV.value - 5;
  elevationCV.dispatchEvent(new Event('input', { bubbles: true }));
  elevationDefaultValue = elevationCV.value;
  triggerCalcIfReady(cat);
});

const elevBtnPlus5 = document.getElementById("btn_elev+5")
elevBtnPlus5.addEventListener('click', ()=>{
  const cat = state.activeCategory;
  elevationCV.value = (+elevationCV.value) + 5;
  elevationCV.dispatchEvent(new Event('input', { bubbles: true }));
  elevationDefaultValue = elevationCV.value;
  triggerCalcIfReady(cat);
});

let elevationDefaultValue = elevationCV.value;
  // Save the default value to a placeholder on focus
  elevationCV.addEventListener('focus', () => {
    elevationCV.placeholder = elevationDefaultValue;
    elevationCV.value = ''; // Clear the value to show all options
  });
  

  // Restore the default value if the user navigates away without selecting
  elevationCV.addEventListener('blur', () => {
    if (elevationCV.value === '') {
      elevationCV.value = elevationDefaultValue;
    }
  });

  // Update the default value when the user selects a new option
  elevationCV.addEventListener('change', () => {
    elevationDefaultValue = elevationCV.value;
  });


 //EBS Version of above
 const ebsElevBtnMinus5 = document.getElementById("ebsBtn_elev-5")
ebsElevBtnMinus5.addEventListener('click', ()=>{
  const cat = state.activeCategory;
  ebsElevationCV.value = ebsElevationCV.value - 5;
  ebsElevationCV.dispatchEvent(new Event('input', { bubbles: true }));
  triggerCalcIfReady(cat);
});

const ebsElevBtnPlus5 = document.getElementById("ebsBtn_elev+5")
ebsElevBtnPlus5.addEventListener('click', ()=>{
  const cat = state.activeCategory;
  ebsElevationCV.value = (+ebsElevationCV.value) + 5;
  ebsElevationCV.dispatchEvent(new Event('input', { bubbles: true }));
  triggerCalcIfReady(cat);
});


/*
let ebsElevationDefaultValue = ebsElevationCV.value;
  // Save the default value to a placeholder on focus
  ebsElevationCV.addEventListener('focus', () => {
    ebsElevationCV.placeholder = ebsElevationDefaultValue;
    ebsElevationCV.value = ''; // Clear the value to show all options
  });
  

  // Restore the default value if the user navigates away without selecting
  ebsElevationCV.addEventListener('blur', () => {
    if (ebsElevationCV.value === '') {
      ebsElevationCV.value = ebsElevationDefaultValue;
    }
  });

  // Update the default value when the user selects a new option
  ebsElevationCV.addEventListener('change', () => {
    ebsElevationDefaultValue = ebsElevationCV.value;
  });

 */




/* ==========================================================*/
/* ---- Shortcut Buttons ---- */
/* ==========================================================*/

Object.keys(clubCats).forEach(cat=>{
  const col=document.createElement('div');
  col.className='shortcut-col';

  const btn=document.createElement('div');
  btn.id=cat + '-shortcut-btn';
  btn.className='shortcut-btn';
  const noUscore = cat.replace(/_/g,' ');
  btn.textContent = noUscore.replace(/_?s$/i, '');
  btn.dataset.cat=cat;
  btn.addEventListener('click',()=>{
    if(!btn.classList.contains('enabled'))return;
    setActiveShortCutButton(cat);
    triggerCalcIfReady(cat);
    updateClubInfoTable();
	  windInputCV.focus();
	  windInputCV.select();
  });
// boogerbutt  
  const txt=document.createElement('div');
  txt.id=cat + '-shortcut-txt';
  txt.className='shortcut-txt';
  const txtString="Max: 0<br>Mid: 0<br>Min: 0";
  txt.innerHTML=txtString;
  col.appendChild(btn);
  col.appendChild(txt);
  shortcutBar.appendChild(col);
});


const scinfoBtn = document.getElementById("sc-info-btn");
const scinfoModal = document.getElementById("sc-info-modal");
const scinfoClose = document.getElementById("sc-info-close");

scinfoBtn.addEventListener("click", () => {
    scinfoModal.style.display = "flex";
});

scinfoClose.addEventListener("click", () => {
    scinfoModal.style.display = "none";
});

scinfoModal.addEventListener("click", (e) => {
    // Click outside the box to close
    if (e.target === scinfoModal) {
        scinfoModal.style.display = "none";
    }
});


/* ==========================================================*/
/* ---- Min Interface Shortcut Buttons ---- */
/* ==========================================================*/

// Container to attach the buttons
const minRow = document.getElementById("minIntSCBtnsRow");

// Build buttons dynamically
Object.entries(minIntLabels).forEach(([cat, label]) => {
  const btn = document.createElement("button");
  btn.className = "min-sc-btn";
  btn.dataset.cat = cat;  
  btn.textContent = label;
  btn.id=cat + '-minInt-shortcut-btn';

  // Click behavior (mirrors main shortcut buttons)
  btn.addEventListener("click", () => {
    if(!btn.classList.contains('enabled'))return;
    state.activeCategory=cat;
    // Remove active from all mini-int buttons
    document.querySelectorAll(".min-sc-btn").forEach(b => 
      b.classList.remove("active")
    );
    // Mark this one active
    btn.classList.add("active");
    triggerCalcIfReady(cat);
	  minIntWindInputCV.focus();
	  minIntWindInputCV.select();
  });

  minRow.appendChild(btn);
});



/* ==========================================================
   TOOLS FUNCTIONALITY
   ========================================================== */
const infoBtn = document.getElementById("tools-info-btn");
const infoModal = document.getElementById("tools-info-modal");
const infoClose = document.getElementById("tools-info-close");

infoBtn.addEventListener("click", () => {
    infoModal.style.display = "flex";
});

infoClose.addEventListener("click", () => {
    infoModal.style.display = "none";
});

infoModal.addEventListener("click", (e) => {
    // Click outside the box to close
    if (e.target === infoModal) {
        infoModal.style.display = "none";
    }
});




/* ---------- 1. Endbringer School ---------- */
  const ebsStartBtn = document.getElementById('btn_endbringer');
  // Add event listener to the button
  ebsStartBtn.addEventListener('click', () => {
    const category = "Wedges";
    if (!state.selected[category] || !state.selected[category].club || !state.selected[category].level){
      window.scrollTo(0,0);
      showToast("You must select a Wedge club and level before starting Endbringer School mode.", 5000);
      return;
    }

    ebsStartBtn.classList.add('selected')
    const ebspanel = document.getElementById("ebs-panel-root");    
	  endbringerMode = true;

    shortcutBar.classList.add('hidden')
    bagsPanel.classList.add('hidden')
    toolsPanel.classList.add('hidden')
    clubStatsPanel.classList.add('hidden')
    saPanel.classList.add('hidden')
    ringsPanel.classList.add('hidden')
	  
    clubsShowingB4EBMode = clubsShowing
    if (clubsShowing)
     toggleClubsLink.click();
	  
    ebsWindInputCV.value = windInputCV.value;
    ebsBallPowerCV.value = ballPowerCV.value;
    ebsElevationCV.value = 20; // default elevation for Endbringer School
    // ebsElevationDefaultValue = 20;

    ebspanel.classList.remove('hidden');

    enableEndbringerSchool();
	  
    // focus wind input and select text
    ebsWindInputCV.focus();
    ebsWindInputCV.select();
  }); 


  const ebsCloseBtn = document.getElementById("ebsCloseBtn");
  // Add event listener to the button
  ebsCloseBtn.addEventListener('click', () => {
	const ebspanel = document.getElementById("ebs-panel-root");    
	endbringerMode = false;
	ebsStartBtn.classList.remove('selected')

	  if (clubsShowingB4EBMode){
	     if (!clubsShowing)
		      toggleClubsLink.click();
	  }
	  else{
	    if (clubsShowing)
		    toggleClubsLink.click();
	  }
    
    windInputCV.value = ebsWindInputCV.value
    // Create and dispatch a new 'change' event
    windInputCV.dispatchEvent(new Event('change')); // Fix applied here
    if (ballPowerCV.value !== ebsBallPowerCV.value) {
      ballPowerCV.value = ebsBallPowerCV.value
      // Create and dispatch a new 'change' event
      ballPowerCV.dispatchEvent(new Event('change')); // Fix applied here
    }
    triggerCalcIfReady("Wedges");

    shortcutBar.classList.remove('hidden')
    bagsPanel.classList.remove('hidden')
    toolsPanel.classList.remove('hidden')
    clubStatsPanel.classList.remove('hidden')
    saPanel.classList.remove('hidden')
    ringsPanel.classList.remove('hidden')

    ebspanel.classList.add('hidden');
    endbringerMode = false;
  });

function enableEndbringerSchool() {
  const category = "Wedges";
  state.activeCategory = category;
    
  const club = state.selected[category].club;
  const level = state.selected[category].level;

  state.selected[category] = { club, level };
  
  const ebsClubText = document.getElementById("ebsCurrWedgeClubText");
  ebsClubText.textContent = `${club} (Level ${level})`;

  //Update the info in the Club info table
  updateClubInfoTable();

  setActiveShortCutButton(category);
  
  //Updates values on table as long as endbringerMode is enabled (true)
  triggerCalcIfReady(category);

  return
}



/* -----------------------------
   FIRESTORE: Tournament Notes
------------------------------*/

const tournNotesBtn1 = document.getElementById("btn_tourn1");
const tournNotesBtn2 = document.getElementById("btn_tourn2");
const tournNotesBtn3 = document.getElementById("btn_tourn3");

tournNotesBtn1.addEventListener('click', () => openTournamentNotes(1));
tournNotesBtn2.addEventListener('click', () => openTournamentNotes(2));
tournNotesBtn3.addEventListener('click', () => openTournamentNotes(3));


// Reference: users/{uid}/tournamentNotes/tournament{id}
function getTournDocRef(uid, id) {
    return doc(db, "users", uid, "tournamentNotes", `tournament${id}`);
}

// Load all tournament data
async function loadTournamentData(uid, id) {
    try {
        const ref = getTournDocRef(uid, id);
        const snap = await getDoc(ref);
        return snap.exists() ? snap.data() : {};
    } catch (err) {
        console.error("Error loading tournament data:", err);
        return {};
    }
}

// Save a single field (hole note or name)
async function saveTournamentField(uid, id, field, value) {
    try {
        const ref = getTournDocRef(uid, id);
        await setDoc(ref, { [field]: value }, { merge: true });
    } catch (err) {
        console.error("Error saving tournament field:", err);
    }
}

// Clear 9 notes for the selected tab
async function clearTournamentNotes(uid, id, tab) {
    const updates = {};
    for (let i = 1; i <= 9; i++) {
        const holeNum = tab === "front" ? i : i + 9;
        updates[`hole${holeNum}Notes`] = "";
    }
    try {
        const ref = getTournDocRef(uid, id);
        await setDoc(ref, updates, { merge: true });
    } catch (err) {
        console.error("Error clearing tournament notes:", err);
    }
}

async function openTournamentNotes(id) {
    if (!auth.currentUser) {
        window.scroll(0,0)
        showToast("Please sign in to use Tournament Notes.", 4000);
        return;
    }

    const uid = auth.currentUser.uid;

    // remove any open modal
    const existing = document.getElementById("tournament_modal");
    if (existing) existing.remove();

    const tournamentData = await loadTournamentData(uid, id);

    const modal = document.createElement("div");
    modal.id = "tournament_modal";
    modal.style.position = "fixed";
    modal.style.top = "0";
    modal.style.left = "0";
    modal.style.width = "100vw";
    modal.style.height = "100vh";
    modal.style.background = "rgba(0,0,0,0.5)";
    modal.style.display = "flex";
    modal.style.alignItems = "center";
    modal.style.justifyContent = "center";
    modal.style.zIndex = "1000";

    const card = document.createElement("div");
    card.style.background = "#fff";
    card.style.padding = "16px";
    card.style.borderRadius = "10px";
    card.style.width = "600px";
    card.style.maxHeight = "80vh";
    card.style.overflow = "auto";

    card.innerHTML = `
        <h3>Tournament ${id} Notes</h3>
        <label>Tournament Name:
            <input id="tourn_name" style="width:100%" value="${tournamentData.tournamentName || ""}">
        </label>
        <div style="margin-top:8px;">
            <button id="tab_front">Front 9</button>
            <button id="tab_back">Back 9</button>
            <button id="btn_clear">Clear Notes</button>
            <button id="btn_close" style="float:right">Close</button>
        </div>
        <div id="notes_container"></div>
    `;

    modal.appendChild(card);
    document.body.appendChild(modal);

    let activeTab = "front";
    renderNotes(id, activeTab, tournamentData);

    // Handlers
    document.getElementById("tab_front").onclick = () => {
        activeTab = "front";
        renderNotes(id, activeTab, tournamentData);
    };

    document.getElementById("tab_back").onclick = () => {
        activeTab = "back";
        renderNotes(id, activeTab, tournamentData);
    };

    document.getElementById("btn_close").onclick = () => modal.remove();

    document.getElementById("btn_clear").onclick = async () => {
        await clearTournamentNotes(uid, id, activeTab);
        const newData = await loadTournamentData(uid, id);
        renderNotes(id, activeTab, newData);
        window.scroll(0,0)
        showToast("Notes cleared.", 2000);
    };

    document.getElementById("tourn_name").addEventListener("input", async (e) => {
        await saveTournamentField(uid, id, "tournamentName", e.target.value);
    });
}

function renderNotes(id, tab, tournamentData) {
    const uid = auth.currentUser.uid;
    const container = document.getElementById("notes_container");

    container.innerHTML = "";

    for (let i = 1; i <= 9; i++) {
        const holeNum = tab === "front" ? i : i + 9;

        const label = document.createElement("p");
        label.style.fontSize = "10px";
        label.style.fontWeight = "bold";
        label.style.margin = "2px 0 0 0";
        label.textContent = `Hole ${holeNum}`;

        const ta = document.createElement("textarea");
        ta.style.width = "100%";
        ta.style.height = "40px";
        ta.style.marginBottom = "6px";

        const fieldName = `hole${holeNum}Notes`;
        ta.value = tournamentData[fieldName] || "";

        // Save immediately on input
        ta.addEventListener("input", async (e) => {
            await saveTournamentField(uid, id, fieldName, e.target.value);
        });

        container.appendChild(label);
        container.appendChild(ta);
    }
}


/* ---------- 3. CPC Mode / Reset Clubs ---------- */
const resetButton = document.getElementById("btn_reset")
resetButton.addEventListener('click', resetClubs);
function resetClubs() {
  state.selected = {};
  state.activeCategory = null;
  document.querySelectorAll(".club-radio").forEach(r => r.classList.remove("selected"));
  document.querySelectorAll(".level-radio").forEach(b => b.classList.remove("selected"));
  document.querySelectorAll(".level-radio").forEach(b => b.classList.remove("disabled"));
  document.querySelectorAll(".shortcut-btn").forEach(a => a.classList.remove("active"));
  const DriversSCB = document.getElementById("Drivers-shortcut-btn")
  DriversSCB.textContent = "Driver";
  const WoodsSCB = document.getElementById("Woods-shortcut-btn")
  WoodsSCB.textContent = "Wood";
  const Long_IronsSCB = document.getElementById("Long_Irons-shortcut-btn")
  Long_IronsSCB.textContent = "Long Iron";
  const Short_IronsSCB = document.getElementById("Short_Irons-shortcut-btn")
  Short_IronsSCB.textContent = "Short Iron";
  const WedgesSCB = document.getElementById("Wedges-shortcut-btn")
  WedgesSCB.textContent = "Wedge";
  const Rough_IronsSCB = document.getElementById("Rough_Irons-shortcut-btn")
  Rough_IronsSCB.textContent = "Rough Iron";
  const Sand_WedgesSCB = document.getElementById("Sand_Wedges-shortcut-btn")
  Sand_WedgesSCB.textContent = "Sand Wedge";
  document.querySelectorAll(".shortcut-btn").forEach(a => a.classList.remove("enabled"));
  setRingsDisplay("--", "--", "--", "--", "--", "--");
  activeClubLabel.textContent = "No selection";
  endbringerMode = false;
  const ebspanel = document.getElementById("ebs-panel-root");    
  if (ebspanel)
	ebspanel.classList.add('hidden');
  updateClubInfoTable();
  if (activeBagNumber){
	  document.getElementById(`btn_bag${activeBagNumber}`).classList.remove('selected');
	  activeBagNumber = null;
  }
  saveButtons.forEach(btn => btn.disabled = true);
  clubGrid.style.display = 'flex';
  toggleClubsLink.textContent = 'Hide Clubs ▲';
  clubsShowing = true;

  windInputCV.value = 0;
  ballPowerCV.value = 0;
  distanceInputCV.value = 100;
  distanceSliderCV.value = 100;
  elevationCV.value = 10;

  Object.keys(clubCats).forEach(catOther=>{
    setTextOtherRingCalcs(catOther, 'Max: 0<br>Mid: 0<br>Min: 0');
  });
}



/* ---------- 4. Minimal Interface ---------- */
const minIntModeBtn = document.getElementById("btn_min_interface")
minIntModeBtn.addEventListener('click', startMinInt);
function startMinInt() {

  shortcutBar.classList.add('hidden');
  bagsPanel.classList.add('hidden');
  toolsPanel.classList.add('hidden');
  clubStatsPanel.classList.add('hidden');
  saPanel.classList.add('hidden');
  ringsPanel.classList.add('hidden');
  const header = document.getElementById('wbHeader');
  const clubsWrap = document.getElementById('clubsWrap');
  header.classList.add('hidden');
  clubsWrap.classList.add('hidden');
  
  const minIntPanelCont = document.getElementById("minIntPanelCont");
  minIntPanelCont.classList.remove("hidden");
  minIntMode=true;
}

const minIntExitBtn = document.getElementById("minIntExitBtn")
minIntExitBtn.addEventListener('click', exitMinInt);
function exitMinInt() {

  updateClubInfoTable();
  setActiveShortCutButton(state.activeCategory);
  
  shortcutBar.classList.remove('hidden')
  bagsPanel.classList.remove('hidden')
  toolsPanel.classList.remove('hidden')
  clubStatsPanel.classList.remove('hidden')
  saPanel.classList.remove('hidden')
  ringsPanel.classList.remove('hidden')
  const header = document.getElementById('wbHeader');
  const clubsWrap = document.getElementById('clubsWrap');
  header.classList.remove('hidden');
  clubsWrap.classList.remove('hidden');
  

  const minIntPanelCont = document.getElementById("minIntPanelCont")
  minIntPanelCont.classList.add("hidden")
  minIntMode=false;
}



export {
  resetClubs
};






/* -----------------------------
   PRISM BALL COMPARER
------------------------------
//*/

// 1. Change 'const' to 'let' and start empty
let prismBallData = [];

// 2. Paste your published Google Sheet CSV URL here
const GOOGLE_SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT2oatpwKzLQyRskE4No1A51PJSFwn4UR8k5W_W9ByJh_XrydM6cx2Egs-NLTnT4ZYOj0nBpwCZFCOr/pub?gid=0&single=true&output=csv"

const prismBallAttributes = [
  ['Power', 'power'],
  ['Side Spin', 'sideSpin'],
  ['Wind Resistance', 'windResistance'],
  ['Top Spin Boost', 'topSpinBoost'],
  ['Back Spin Boost', 'backSpinBoost'],
  ['Precision Boost', 'precisionBoost'],
  ['OP Needle Speed', 'opNeedle'],
  ['Ball Generation', 'generation']
];
const prismBallPanel = document.getElementById('prismBallPanel');
const prismBallButton = document.getElementById('btn_prism_ball_tool');
const prismBallClose = document.getElementById('prismBallClose');
const prismBallCounts = new Map();

// 3. Create the asynchronous Google Sheet data loader
// 3. Create the asynchronous Google Sheet data loader
async function fetchPrismBallData() {
  try {
    // We pass the URL string directly into Papa.parse
    Papa.parse(GOOGLE_SHEET_CSV_URL, {
      download: true,       // CRITICAL: Tells PapaParse to fetch the URL over the internet
      header: true,         // Uses Row 1 as keys
      dynamicTyping: true,  // Automatically converts strings to numbers
      skipEmptyLines: true, // Ignores blank trailing rows
      complete: function(results) {
        // Ignore blank or malformed rows before sorting and building suggestions.
        prismBallData = (Array.isArray(results.data) ? results.data : [])
          .filter(ball => ball && typeof ball.name === 'string' && ball.name.trim().length > 0);

        // Double check our console to make sure data arrived
        console.log("Raw parsed data payload:", results);

        // Safely sort them alphabetically by name
        prismBallData.sort((a, b) => {
          if (!a || !a.name) return 1;
          if (!b || !b.name) return -1;
          return String(a.name).localeCompare(String(b.name));
        });

        // Calculate duplicate names for the tool's labels
        prismBallCounts.clear();
        for (const ball of prismBallData) {
          if (ball && ball.name) {
            prismBallCounts.set(ball.name, (prismBallCounts.get(ball.name) || 0) + 1);
          }
        }

        console.log("Prism Ball Data loaded successfully. Total balls:", prismBallData.length);
      },
      error: function(err) {
        console.error("PapaParse encountered an error while downloading:", err);
      }
    });
  } catch (error) {
    console.error("Network error trying to contact the CSV URL:", error);
  }
}

// 4. Run the data loader immediately on page load
fetchPrismBallData();

function formatPrismBallValue(value) {
  return value === null || value === undefined || value === '' ? '—' : String(value);
}

function getPrismBallOptionLabel(ball) {
  if (prismBallCounts.get(ball.name) < 2) return ball.name;
  return `${ball.name} (Power ${formatPrismBallValue(ball.power)}, Side Spin ${formatPrismBallValue(ball.sideSpin)}, Wind Resistance ${formatPrismBallValue(ball.windResistance)})`;
}

for (const slot of [1, 2, 3]) {
  const combo = document.getElementById('prismBallCombo' + slot);
  const input = document.getElementById('prismBallSearch' + slot);
  const toggleButton = document.getElementById('prismBallToggle' + slot);
  const suggestionList = document.getElementById('prismBallSuggestions' + slot);
  const statsBody = document.getElementById('prismBallStats' + slot);
  let activeOptionIndex = -1;
  let showingAllOptions = false;
  let visibleMatches = [];

  const imageRow = document.createElement('tr');
  const imageCell = document.createElement('td');
  imageCell.colSpan = 2;
  imageCell.className = 'prism-ball-image-cell';

  const ballImage = document.createElement('img');
  ballImage.className = 'prism-ball-image';
  ballImage.alt = '';
  ballImage.hidden = true;
  ballImage.src = 'https://www.wind-buddy.com/balls/no_ball_selected.png';
  ballImage.addEventListener('error', () => {
    ballImage.hidden = true;
    ballImage.src = 'https://www.wind-buddy.com/balls/no_ball_selected.png';
  });

  imageCell.appendChild(ballImage);
  imageRow.appendChild(imageCell);
  statsBody.appendChild(imageRow);


  for (const [label, key] of prismBallAttributes) {
    const row = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    const value = document.createElement('td');
    value.dataset.attribute = key;
    value.textContent = '';
    row.append(heading, value);
    statsBody.appendChild(row);
  }

  function closeSuggestions() {
    suggestionList.hidden = true;
    showingAllOptions = false;
    input.setAttribute('aria-expanded', 'false');
    toggleButton.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    activeOptionIndex = -1;
  }

  function clearStats() {
    ballImage.hidden = true;
    ballImage.src = 'https://www.wind-buddy.com/balls/no_ball_selected.png';
    ballImage.alt = '';
    for (const [, key] of prismBallAttributes) {
      statsBody.querySelector('[data-attribute="' + key + '"]').textContent = '';
    }
  }

  function chooseBall(ball) {
    input.value = getPrismBallOptionLabel(ball);
    if (ball.imageFile) {
      ballImage.src = String(ball.imageFile).trim().replaceAll('\\', '/');
      ballImage.alt = ball.name || '';
      ballImage.hidden = false;
      // console.log("ball.name:", ball.name, "ball.imageFile:", ball.imageFile, "ballImage.src:", ballImage.src);
    } else {
      ballImage.hidden = true;
      ballImage.src = 'https://www.wind-buddy.com/balls/no_ball_selected.png';
      ballImage.alt = '';
    }
    for (const [, key] of prismBallAttributes) {
      statsBody.querySelector('[data-attribute="' + key + '"]').textContent = formatPrismBallValue(ball[key]);
    }
    closeSuggestions();
  }

  function updateActiveOption() {
    const options = suggestionList.querySelectorAll('[data-ball-index]');
    options.forEach((option, index) => {
      const active = index === activeOptionIndex;
      option.classList.toggle('active', active);
      option.setAttribute('aria-selected', String(active));
    });
    const activeOption = options[activeOptionIndex];
    if (activeOption) {
      input.setAttribute('aria-activedescendant', activeOption.id);
      activeOption.scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function renderSuggestions(showAll = false) {
    suggestionList.replaceChildren();
    visibleMatches = [];
    activeOptionIndex = -1;
    const query = input.value.trim().toLocaleLowerCase();
    const matchQuery = showAll ? '' : query;
    if (!matchQuery && !showAll) {
      closeSuggestions();
      return;
    }

    visibleMatches = prismBallData
      .map((ball, index) => ({ ball, index }))
      .filter(({ ball }) => {
        if (!ball || typeof ball.name !== 'string') return false;
        return !matchQuery || ball.name.toLocaleLowerCase().includes(matchQuery);
      });

    if (visibleMatches.length === 0) {
      const emptyMessage = document.createElement('li');
      emptyMessage.className = 'prism-no-matches';
      emptyMessage.setAttribute('role', 'option');
      emptyMessage.setAttribute('aria-selected', 'false');
      emptyMessage.textContent = 'No matching balls';
      suggestionList.appendChild(emptyMessage);
    } else {
        visibleMatches.forEach(({ ball, index }, optionIndex) => {
        const option = document.createElement('li');
        option.id = 'prismBallOption' + slot + '-' + optionIndex;
        option.className = 'prism-suggestion';
        option.dataset.ballIndex = String(index);
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');

        // 1. Create the image element (only if the ball has an image path)
        if (ball.imageFile) {
          const img = document.createElement('img');
          img.src = String(ball.imageFile).trim().replaceAll('\\', '/');
          img.alt = '';
          img.className = 'prism-suggestion-icon';
          img.loading = 'lazy';
          img.addEventListener('error', () => {
            img.hidden = true;
          });
          option.appendChild(img);
        }

        // 2. Create a span for the text label
        const label = document.createElement('span');
        label.textContent = getPrismBallOptionLabel(ball);
        option.appendChild(label);

        suggestionList.appendChild(option);
      });
    }
    showingAllOptions = showAll || !matchQuery;
    suggestionList.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    toggleButton.setAttribute('aria-expanded', 'true');
  }
  

  input.addEventListener('input', () => {
    clearStats();
    renderSuggestions();
  });

  input.addEventListener('focus', () => {
    if (input.value.trim()) renderSuggestions();
  });

  toggleButton.addEventListener('click', () => {
    if (!suggestionList.hidden && showingAllOptions) {
      closeSuggestions();
      return;
    }
    input.focus();
    renderSuggestions(true);
  });

  input.addEventListener('keydown', event => {
    const options = suggestionList.querySelectorAll('[data-ball-index]');
    if (event.key === 'ArrowDown' && suggestionList.hidden) {
      event.preventDefault();
      renderSuggestions(input.value.trim().length === 0);
      const firstOptions = suggestionList.querySelectorAll('[data-ball-index]');
      if (firstOptions.length) {
        activeOptionIndex = 0;
        updateActiveOption();
      }
    } else if (event.key === 'ArrowDown' && !suggestionList.hidden && options.length) {
      event.preventDefault();
      activeOptionIndex = Math.min(activeOptionIndex + 1, options.length - 1);
      updateActiveOption();
    } else if (event.key === 'ArrowUp' && !suggestionList.hidden && options.length) {
      event.preventDefault();
      activeOptionIndex = Math.max(activeOptionIndex - 1, 0);
      updateActiveOption();
    } else if (event.key === 'Enter' && !suggestionList.hidden && options.length) {
      event.preventDefault();
      const optionIndex = activeOptionIndex < 0 ? 0 : activeOptionIndex;
      chooseBall(prismBallData[Number(options[optionIndex].dataset.ballIndex)]);
    } else if (event.key === 'Escape' && !suggestionList.hidden) {
      event.stopPropagation();
      closeSuggestions();
    }
  });

  suggestionList.addEventListener('click', event => {
    const option = event.target.closest('[data-ball-index]');
    if (!option) return;
    chooseBall(prismBallData[Number(option.dataset.ballIndex)]);
  });

  document.addEventListener('click', event => {
    if (!combo.contains(event.target)) closeSuggestions();
  });
}


function closePrismBallComparer() {
  prismBallPanel.classList.add('hidden');
  prismBallButton.classList.remove('selected');
}

prismBallButton.addEventListener('click', () => {
  prismBallPanel.classList.remove('hidden');
  prismBallButton.classList.add('selected');
  document.getElementById('prismBallSearch1').focus();
});
prismBallClose.addEventListener('click', closePrismBallComparer);
prismBallPanel.addEventListener('click', event => {
  if (event.target === prismBallPanel) closePrismBallComparer();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !prismBallPanel.classList.contains('hidden')) closePrismBallComparer();
});