const firebaseConfig = {
  apiKey: "AIzaSyBR6h_7bbFtlJf-B5BAcx582_T-Y6c5Koc",
  databaseURL: "https://chat-52bcd-default-rtdb.firebaseio.com",
  projectId: "chat-52bcd"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// USER
let username = localStorage.getItem("username");
let uid = localStorage.getItem("uid") || Math.random().toString(36).slice(2);
localStorage.setItem("uid", uid);

const overlay = document.getElementById("usernameOverlay");
if (!username) overlay.style.display = "flex";

saveUsername.onclick = () => {
  const name = usernameInput.value.trim();
  if (!name) return;
  username = name;
  localStorage.setItem("username", name);
  overlay.style.display = "none";
  setOnline();
};

// ONLINE USERS
function setOnline() {
  const ref = db.ref("online/" + uid);
  ref.set(username);
  ref.onDisconnect().remove();

  db.ref("online").on("value", s => {
    const c = Object.keys(s.val() || {}).length;
    onlineCount.textContent = c + " online";
  });
}
if (username) setOnline();

// CHAT
let currentRef = db.ref("global");
let currentChat = "global";
listen(currentRef);

// SEND
sendBtn.onclick = send;
msgInput.oninput = typing;
msgInput.addEventListener("keypress", e => e.key === "Enter" && send());

function send() {
  const text = msgInput.value.trim();
  if (!text) return;

  currentRef.push({
    text,
    user: username,
    uid,
    reactions: { "❤️": 0, "😂": 0, "👍": 0 }
  });

  msgInput.value = "";
  db.ref("typing/" + uid).remove();
}

// TYPING
function typing() {
  db.ref("typing/" + uid).set(username);
  setTimeout(() => db.ref("typing/" + uid).remove(), 1200);
}

db.ref("typing").on("value", s => {
  const names = Object.values(s.val() || {}).filter(n => n !== username);
  typing.innerText = names.length ? names.join(", ") + " typing..." : "";
});

// LISTEN
function listen(ref) {
  messages.innerHTML = "";
  ref.off();

  ref.on("child_added", snap => {
    const d = snap.val();
    const div = document.createElement("div");
    div.className = "msg";
    div.id = snap.key;

    div.innerHTML = `
      <div class="user">${d.user}</div>
      <div>${d.text}</div>
      <div class="reactions">
        <span>❤️ ${d.reactions?.["❤️"]||0}</span>
        <span>😂 ${d.reactions?.["😂"]||0}</span>
        <span>👍 ${d.reactions?.["👍"]||0}</span>
      </div>
      ${d.uid === uid ? `<div class="del">Delete</div>` : ""}
    `;

    div.querySelector(".user").onclick = () => openPrivate(d.uid, d.user);

    div.querySelectorAll(".reactions span").forEach(span => {
      span.onclick = () => {
        const emoji = span.textContent[0];
        ref.child(snap.key).child("reactions").child(emoji)
          .transaction(n => (n || 0) + 1);
      };
    });

    if (d.uid === uid)
      div.querySelector(".del").onclick = () => ref.child(snap.key).remove();

    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
  });

  ref.on("child_removed", snap => {
    const el = document.getElementById(snap.key);
    if (el) el.remove();
  });
}

// PRIVATE CHAT
function openPrivate(otherUid, otherName) {
  if (otherUid === uid) return;

  const id = [uid, otherUid].sort().join("_");
  currentRef = db.ref("private/" + id);
  currentChat = "private";

  chatTitle.textContent = "🔒 " + otherName;
  backBtn.style.display = "inline";

  listen(currentRef);
}

backBtn.onclick = () => {
  currentRef = db.ref("global");
  currentChat = "global";
  chatTitle.textContent = "🌍 Global Chat";
  backBtn.style.display = "none";
  listen(currentRef);
};

// SEARCH USER
searchUser.oninput = () => {
  const q = searchUser.value.toLowerCase();
  searchResults.innerHTML = "";
  if (!q) return;

  db.ref("online").once("value", snap => {
    const users = snap.val() || {};
    Object.entries(users).forEach(([id, name]) => {
      if (id !== uid && name.toLowerCase().includes(q)) {
        const div = document.createElement("div");
        div.className = "user-result";
        div.textContent = name;
        div.onclick = () => {
          openPrivate(id, name);
          searchResults.innerHTML = "";
          searchUser.value = "";
        };
        searchResults.appendChild(div);
      }
    });
  });
};